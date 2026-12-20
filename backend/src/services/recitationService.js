const pool = require('../config/db');
const AppError = require('../helpers/AppError');

// ── Add recitation entry ────────────────────────────────────────
async function addEntry({ session_id, student_id, entry_type, surah_number, from_ayah, to_ayah, recorded_by, notes }) {
  // 1. Verify session exists and is active
  const { rows: sessionRows } = await pool.query(
    `SELECT s.id, s.status, s.halaqa_id FROM sessions s
     WHERE s.id = $1 AND s.deleted_at IS NULL`,
    [session_id],
  );
  if (sessionRows.length === 0) throw new AppError('الجلسة غير موجودة', 404);
  if (sessionRows[0].status !== 'active') {
    throw new AppError('لا يمكن إضافة سجلات التلاوة إلا في جلسة جارية', 400);
  }

  // 2. Verify student is enrolled in the session's halaqa
  const { rows: enrollRows } = await pool.query(
    `SELECT 1 FROM halaqa_students
     WHERE halaqa_id = $1 AND student_id = $2 AND left_at IS NULL`,
    [sessionRows[0].halaqa_id, student_id],
  );
  if (enrollRows.length === 0) {
    throw new AppError('الطالب غير مسجّل في حلقة هذه الجلسة', 400);
  }

  // 3. Verify student is marked present
  const { rows: attRows } = await pool.query(
    `SELECT status FROM student_attendance
     WHERE session_id = $1 AND student_id = $2`,
    [session_id, student_id],
  );
  if (attRows.length === 0 || attRows[0].status !== 'present') {
    throw new AppError('لا يمكن إضافة سجلات التلاوة إلا للطلاب المسجَّلين حاضرين', 400);
  }

  // 4. Insert the entry
  const { rows } = await pool.query(
    `INSERT INTO recitation_entries
       (session_id, student_id, student_role, entry_type, surah_number, from_ayah, to_ayah, recorded_by, notes)
     VALUES ($1, $2, 'student', $3, $4, $5, $6, $7, $8)
     RETURNING id, session_id, student_id, entry_type, surah_number, from_ayah, to_ayah,
               recorded_by, notes, created_at`,
    [session_id, student_id, entry_type, surah_number, from_ayah, to_ayah, recorded_by, notes || null],
  );
  return rows[0];
}

// ── List entries for a session ──────────────────────────────────
async function listBySession(sessionId, { page = 1, limit = 50 } = {}) {
  const offset = (page - 1) * limit;

  const dataQuery = `
    SELECT re.id, re.student_id, re.entry_type,
           re.surah_number, re.from_ayah, re.to_ayah,
           re.recorded_by, re.notes, re.created_at,
           u.full_name AS student_name, u.username AS student_username,
           s.name_ar AS surah_name_ar, s.name_en AS surah_name_en
    FROM recitation_entries re
    JOIN users u ON u.id = re.student_id
    LEFT JOIN surahs s ON s.number = re.surah_number
    WHERE re.session_id = $1 AND re.deleted_at IS NULL
    ORDER BY re.created_at DESC
    LIMIT $2 OFFSET $3`;

  const countQuery = `
    SELECT count(*)::int AS total
    FROM recitation_entries
    WHERE session_id = $1 AND deleted_at IS NULL`;

  const [countResult, dataResult] = await Promise.all([
    pool.query(countQuery, [sessionId]),
    pool.query(dataQuery, [sessionId, limit, offset]),
  ]);

  return {
    entries: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

// ── List entries for a student (history) ────────────────────────
async function listByStudent(studentId, { entry_type, surah_number, page = 1, limit = 50 } = {}) {
  const conditions = ['re.student_id = $1', 're.deleted_at IS NULL'];
  const params = [studentId];
  let idx = 2;

  if (entry_type)    { conditions.push(`re.entry_type = $${idx++}`);    params.push(entry_type); }
  if (surah_number)  { conditions.push(`re.surah_number = $${idx++}`);  params.push(surah_number); }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;
  const filterParams = [...params];

  const dataQuery = `
    SELECT re.id, re.session_id, re.entry_type,
           re.surah_number, re.from_ayah, re.to_ayah,
           re.notes, re.created_at,
           s.name_ar AS surah_name_ar, s.name_en AS surah_name_en,
           sess.started_at AS session_date,
           h.name AS halaqa_name
    FROM recitation_entries re
    LEFT JOIN surahs s ON s.number = re.surah_number
    JOIN sessions sess ON sess.id = re.session_id
    JOIN halaqat h ON h.id = sess.halaqa_id
    WHERE ${where}
    ORDER BY re.created_at DESC
    LIMIT $${idx++} OFFSET $${idx++}`;

  const dataParams = [...params, limit, offset];

  const [countResult, dataResult] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM recitation_entries re WHERE ${where}`, filterParams),
    pool.query(dataQuery, dataParams),
  ]);

  // Compute summary
  const summaryQuery = `
    SELECT
      entry_type,
      count(*)::int AS entry_count,
      coalesce(sum(to_ayah - from_ayah + 1), 0)::int AS total_ayat
    FROM recitation_entries re
    WHERE re.student_id = $1 AND re.deleted_at IS NULL
    GROUP BY entry_type`;

  const summaryResult = await pool.query(summaryQuery, [studentId]);

  const summary = { hifz: { entries: 0, ayat: 0 }, murajaa: { entries: 0, ayat: 0 } };
  for (const row of summaryResult.rows) {
    summary[row.entry_type] = { entries: row.entry_count, ayat: row.total_ayat };
  }

  return {
    entries: dataResult.rows,
    summary,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

async function getEntryById(entryId) {
  const { rows } = await pool.query(
    `SELECT re.id, re.session_id, re.student_id, re.recorded_by,
            s.teacher_id, s.halaqa_id, s.status
     FROM recitation_entries re
     JOIN sessions s ON s.id = re.session_id
     WHERE re.id = $1 AND re.deleted_at IS NULL`,
    [entryId],
  );
  if (rows.length === 0) throw new AppError('سجل التلاوة غير موجود', 404);
  return rows[0];
}

// ── Soft-delete an entry ────────────────────────────────────────
async function deleteEntry(entryId, userId) {
  const { rows } = await pool.query(
    `UPDATE recitation_entries
     SET deleted_at = now(), updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING id, session_id, student_id`,
    [entryId],
  );
  if (rows.length === 0) throw new AppError('سجل التلاوة غير موجود', 404);
  return rows[0];
}

async function listFiltered({ halaqa_id, entry_type, teacherHalaqaIds, page = 1, limit = 50 } = {}) {
  const conditions = ['re.deleted_at IS NULL'];
  const params = [];
  let idx = 1;

  if (halaqa_id) {
    conditions.push(`sess.halaqa_id = $${idx++}`);
    params.push(halaqa_id);
  }
  if (entry_type) {
    conditions.push(`re.entry_type = $${idx++}`);
    params.push(entry_type);
  }
  if (teacherHalaqaIds) {
    if (teacherHalaqaIds.length === 0) {
      return { entries: [], total: 0, page, limit };
    }
    conditions.push(`sess.halaqa_id = ANY($${idx++}::uuid[])`);
    params.push(teacherHalaqaIds);
  }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;
  const filterParams = [...params];

  const dataQuery = `
    SELECT re.id, re.session_id, re.student_id, re.entry_type,
           re.surah_number, re.from_ayah, re.to_ayah,
           re.recorded_by, re.notes, re.created_at,
           u.full_name AS student_name, u.username AS student_username,
           sess.started_at AS session_date,
           h.name AS halaqa_name,
           s.name_ar AS surah_name_ar, s.name_en AS surah_name_en
    FROM recitation_entries re
    JOIN users u ON u.id = re.student_id
    JOIN sessions sess ON sess.id = re.session_id
    JOIN halaqat h ON h.id = sess.halaqa_id
    LEFT JOIN surahs s ON s.number = re.surah_number
    WHERE ${where}
    ORDER BY re.created_at DESC
    LIMIT $${idx++} OFFSET $${idx++}`;

  const [countResult, dataResult] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS total
       FROM recitation_entries re
       JOIN sessions sess ON sess.id = re.session_id
       WHERE ${where}`,
      filterParams,
    ),
    pool.query(dataQuery, [...params, limit, offset]),
  ]);

  return {
    entries: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

module.exports = { addEntry, listBySession, listByStudent, getEntryById, deleteEntry, listFiltered };
