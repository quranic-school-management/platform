const pool = require('../config/db');
const AppError = require('../helpers/AppError');
const { isTeacherAssigned } = require('./enrollmentService');

// ── Start session ───────────────────────────────────────────────
async function startSession(halaqaId, teacherId) {
  // 1. Verify teacher is assigned to this halaqa
  const assigned = await isTeacherAssigned(halaqaId, teacherId);
  if (!assigned) {
    throw new AppError('You are not assigned to this halaqa', 403);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 2. Check no active session exists for this halaqa
    const { rows: active } = await client.query(
      `SELECT id FROM sessions
       WHERE halaqa_id = $1 AND status = 'active' AND deleted_at IS NULL`,
      [halaqaId],
    );
    if (active.length > 0) {
      throw new AppError('This halaqa already has an active session', 409);
    }

    // 3. Create session
    const { rows } = await client.query(
      `INSERT INTO sessions (halaqa_id, teacher_id, teacher_role, status)
       VALUES ($1, $2, 'teacher', 'active')
       RETURNING id, halaqa_id, teacher_id, status, started_at, created_at`,
      [halaqaId, teacherId],
    );
    const session = rows[0];

    // 4. Auto-create teacher attendance for today
    await client.query(
      `INSERT INTO teacher_attendance (teacher_id, teacher_role, attendance_date, status, session_id)
       VALUES ($1, 'teacher', current_date, 'present', $2)
       ON CONFLICT (teacher_id, attendance_date)
       DO UPDATE SET status = 'present', session_id = $2, updated_at = now()`,
      [teacherId, session.id],
    );

    // 5. Auto-create student attendance rows (not_recorded) for all enrolled students
    await client.query(
      `INSERT INTO student_attendance (session_id, student_id, student_role, status)
       SELECT $1, hs.student_id, 'student', 'not_recorded'
       FROM halaqa_students hs
       WHERE hs.halaqa_id = $2 AND hs.left_at IS NULL`,
      [session.id, halaqaId],
    );

    await client.query('COMMIT');
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ── Complete session ────────────────────────────────────────────
async function completeSession(sessionId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE sessions
       SET status = 'completed', ended_at = now(), closed_by = $2, updated_at = now()
       WHERE id = $1 AND status = 'active' AND deleted_at IS NULL
       RETURNING id, halaqa_id, teacher_id, status, started_at, ended_at, closed_by`,
      [sessionId, userId],
    );
    if (rows.length === 0) {
      throw new AppError('Active session not found', 404);
    }
    // Unmarked students are counted absent when the session ends.
    await client.query(
      `UPDATE student_attendance
       SET status = 'absent',
           marked_at = COALESCE(marked_at, now()),
           updated_at = now()
       WHERE session_id = $1 AND status = 'not_recorded'`,
      [sessionId],
    );
    await client.query('COMMIT');
    return rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ── Abandon (force-close) session — Mushrif only ────────────────
async function abandonSession(sessionId, mushrifId) {
  const { rows } = await pool.query(
    `UPDATE sessions
     SET status = 'abandoned', ended_at = now(), closed_by = $2, updated_at = now()
     WHERE id = $1 AND status = 'active' AND deleted_at IS NULL
     RETURNING id, halaqa_id, teacher_id, status, started_at, ended_at, closed_by`,
    [sessionId, mushrifId],
  );
  if (rows.length === 0) {
    throw new AppError('Active session not found', 404);
  }
  return rows[0];
}

// ── Get session by ID ───────────────────────────────────────────
async function getSessionById(sessionId) {
  const { rows } = await pool.query(
    `SELECT s.id, s.halaqa_id, s.teacher_id, s.status,
            s.started_at, s.ended_at, s.closed_by, s.notes,
            s.created_at, s.updated_at,
            h.name AS halaqa_name,
            u.full_name AS teacher_name
     FROM sessions s
     JOIN halaqat h ON h.id = s.halaqa_id
     JOIN users u ON u.id = s.teacher_id
     WHERE s.id = $1 AND s.deleted_at IS NULL`,
    [sessionId],
  );
  if (rows.length === 0) throw new AppError('Session not found', 404);
  return rows[0];
}

// ── List sessions ───────────────────────────────────────────────
async function listSessions({ halaqa_id, teacher_id, status, page = 1, limit = 50 } = {}) {
  const conditions = ['s.deleted_at IS NULL'];
  const params = [];
  let idx = 1;

  if (halaqa_id)  { conditions.push(`s.halaqa_id = $${idx++}`);  params.push(halaqa_id); }
  if (teacher_id) { conditions.push(`s.teacher_id = $${idx++}`); params.push(teacher_id); }
  if (status)     { conditions.push(`s.status = $${idx++}`);     params.push(status); }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;
  const filterParams = [...params];

  const dataQuery = `
    SELECT s.id, s.halaqa_id, s.teacher_id, s.status,
           s.started_at, s.ended_at, s.closed_by, s.notes,
           h.name AS halaqa_name,
           u.full_name AS teacher_name
    FROM sessions s
    JOIN halaqat h ON h.id = s.halaqa_id
    JOIN users u ON u.id = s.teacher_id
    WHERE ${where}
    ORDER BY s.started_at DESC
    LIMIT $${idx++} OFFSET $${idx++}`;

  const dataParams = [...params, limit, offset];

  const [countResult, dataResult] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM sessions s WHERE ${where}`, filterParams),
    pool.query(dataQuery, dataParams),
  ]);

  return {
    sessions: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

// ── Get active session for a halaqa ─────────────────────────────
async function getActiveSession(halaqaId) {
  const { rows } = await pool.query(
    `SELECT s.id, s.halaqa_id, s.teacher_id, s.status,
            s.started_at, s.notes,
            h.name AS halaqa_name,
            u.full_name AS teacher_name
     FROM sessions s
     JOIN halaqat h ON h.id = s.halaqa_id
     JOIN users u ON u.id = s.teacher_id
     WHERE s.halaqa_id = $1 AND s.status = 'active' AND s.deleted_at IS NULL`,
    [halaqaId],
  );
  return rows[0] || null;
}

// ── Update session notes ────────────────────────────────────────
async function updateSessionNotes(sessionId, notes) {
  const { rows } = await pool.query(
    `UPDATE sessions SET notes = $1, updated_at = now()
     WHERE id = $2 AND deleted_at IS NULL
     RETURNING id, notes, updated_at`,
    [notes, sessionId],
  );
  if (rows.length === 0) throw new AppError('Session not found', 404);
  return rows[0];
}

module.exports = {
  startSession,
  completeSession,
  abandonSession,
  getSessionById,
  listSessions,
  getActiveSession,
  updateSessionNotes,
};
