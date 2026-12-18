const pool = require('../config/db');
const AppError = require('../helpers/AppError');

// ── Mark / update student attendance ────────────────────────────
async function markStudentAttendance(sessionId, studentId, status, markedBy) {
  // Verify session is active
  const { rows: sessionRows } = await pool.query(
    `SELECT id, status FROM sessions WHERE id = $1 AND deleted_at IS NULL`,
    [sessionId],
  );
  if (sessionRows.length === 0) throw new AppError('Session not found', 404);
  if (sessionRows[0].status !== 'active') {
    throw new AppError('Attendance can only be modified in an active session', 400);
  }

  // Update or fail (row was auto-created when session started)
  const { rows } = await pool.query(
    `UPDATE student_attendance
     SET status = $1, marked_at = now(), marked_by = $2, updated_at = now()
     WHERE session_id = $3 AND student_id = $4
     RETURNING id, session_id, student_id, status, marked_at, marked_by`,
    [status, markedBy, sessionId, studentId],
  );

  if (rows.length === 0) {
    throw new AppError('Student attendance record not found. Is this student enrolled?', 404);
  }
  return rows[0];
}

// ── Bulk mark student attendance ────────────────────────────────
async function bulkMarkAttendance(sessionId, entries, markedBy) {
  // Verify session is active
  const { rows: sessionRows } = await pool.query(
    `SELECT id, status FROM sessions WHERE id = $1 AND deleted_at IS NULL`,
    [sessionId],
  );
  if (sessionRows.length === 0) throw new AppError('Session not found', 404);
  if (sessionRows[0].status !== 'active') {
    throw new AppError('Attendance can only be modified in an active session', 400);
  }

  const results = [];
  const errors = [];

  for (const { student_id, status } of entries) {
    try {
      const { rows } = await pool.query(
        `UPDATE student_attendance
         SET status = $1, marked_at = now(), marked_by = $2, updated_at = now()
         WHERE session_id = $3 AND student_id = $4
         RETURNING id, session_id, student_id, status, marked_at`,
        [status, markedBy, sessionId, student_id],
      );
      if (rows.length === 0) {
        errors.push({ student_id, error: 'Student attendance record not found' });
      } else {
        results.push(rows[0]);
      }
    } catch (err) {
      errors.push({ student_id, error: err.message });
    }
  }

  return { updated: results, errors };
}

// ── List attendance for a session ───────────────────────────────
async function listSessionAttendance(sessionId) {
  const { rows: sessionRows } = await pool.query(
    'SELECT id FROM sessions WHERE id = $1 AND deleted_at IS NULL',
    [sessionId],
  );
  if (sessionRows.length === 0) throw new AppError('Session not found', 404);

  const { rows } = await pool.query(
    `SELECT sa.id, sa.student_id, sa.status, sa.marked_at, sa.marked_by,
            u.username, u.full_name
     FROM student_attendance sa
     JOIN users u ON u.id = sa.student_id
     WHERE sa.session_id = $1
     ORDER BY u.full_name`,
    [sessionId],
  );
  return rows;
}

// ── Get student attendance history ──────────────────────────────
async function getStudentAttendanceHistory(studentId, { page = 1, limit = 50 } = {}) {
  const offset = (page - 1) * limit;

  const dataQuery = `
    SELECT sa.id, sa.session_id, sa.status, sa.marked_at,
           s.started_at AS session_date,
           h.name AS halaqa_name
    FROM student_attendance sa
    JOIN sessions s ON s.id = sa.session_id
    JOIN halaqat h ON h.id = s.halaqa_id
    WHERE sa.student_id = $1 AND s.deleted_at IS NULL
    ORDER BY s.started_at DESC
    LIMIT $2 OFFSET $3`;

  const countQuery = `
    SELECT count(*)::int AS total
    FROM student_attendance sa
    JOIN sessions s ON s.id = sa.session_id
    WHERE sa.student_id = $1 AND s.deleted_at IS NULL`;

  const [countResult, dataResult] = await Promise.all([
    pool.query(countQuery, [studentId]),
    pool.query(dataQuery, [studentId, limit, offset]),
  ]);

  return {
    attendance: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

// ── Teacher attendance — list by date range ─────────────────────
async function listTeacherAttendance({ teacher_id, from_date, to_date, page = 1, limit = 50 } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (teacher_id) { conditions.push(`ta.teacher_id = $${idx++}`);           params.push(teacher_id); }
  if (from_date)  { conditions.push(`ta.attendance_date >= $${idx++}`);      params.push(from_date); }
  if (to_date)    { conditions.push(`ta.attendance_date <= $${idx++}`);      params.push(to_date); }

  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
  const offset = (page - 1) * limit;
  const filterParams = [...params];

  const dataQuery = `
    SELECT ta.id, ta.teacher_id, ta.attendance_date, ta.status,
           ta.session_id, ta.marked_by, ta.note,
           u.username, u.full_name
    FROM teacher_attendance ta
    JOIN users u ON u.id = ta.teacher_id
    ${where}
    ORDER BY ta.attendance_date DESC, u.full_name
    LIMIT $${idx++} OFFSET $${idx++}`;

  const dataParams = [...params, limit, offset];

  const [countResult, dataResult] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM teacher_attendance ta ${where}`, filterParams),
    pool.query(dataQuery, dataParams),
  ]);

  return {
    attendance: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

// ── Mushrif: manually set / correct teacher attendance ──────────
async function setTeacherAttendance(teacherId, { attendance_date, status, note }, markedBy) {
  // Verify teacher exists
  const { rows: userRows } = await pool.query(
    `SELECT id FROM users WHERE id = $1 AND role = 'teacher' AND deleted_at IS NULL`,
    [teacherId],
  );
  if (userRows.length === 0) throw new AppError('Teacher not found', 404);

  const { rows } = await pool.query(
    `INSERT INTO teacher_attendance (teacher_id, teacher_role, attendance_date, status, marked_by, note)
     VALUES ($1, 'teacher', $2, $3, $4, $5)
     ON CONFLICT (teacher_id, attendance_date)
     DO UPDATE SET status = $3, marked_by = $4, note = $5, updated_at = now()
     RETURNING id, teacher_id, attendance_date, status, marked_by, note`,
    [teacherId, attendance_date, status, markedBy, note || null],
  );
  return rows[0];
}

async function listCenterStudentAttendance({ halaqa_id, page = 1, limit = 50 } = {}) {
  const conditions = ['s.deleted_at IS NULL'];
  const params = [];
  let idx = 1;

  if (halaqa_id) {
    conditions.push(`s.halaqa_id = $${idx++}`);
    params.push(halaqa_id);
  }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;
  const filterParams = [...params];

  const dataQuery = `
    SELECT sa.id, sa.student_id, sa.status, sa.marked_at,
           s.started_at AS session_date, s.id AS session_id,
           h.name AS halaqa_name,
           u.username, u.full_name
    FROM student_attendance sa
    JOIN sessions s ON s.id = sa.session_id
    JOIN halaqat h ON h.id = s.halaqa_id
    JOIN users u ON u.id = sa.student_id
    WHERE ${where}
    ORDER BY s.started_at DESC, u.full_name
    LIMIT $${idx++} OFFSET $${idx++}`;

  const [countResult, dataResult] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS total
       FROM student_attendance sa
       JOIN sessions s ON s.id = sa.session_id
       WHERE ${where}`,
      filterParams,
    ),
    pool.query(dataQuery, [...params, limit, offset]),
  ]);

  return {
    attendance: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

module.exports = {
  markStudentAttendance,
  bulkMarkAttendance,
  listSessionAttendance,
  getStudentAttendanceHistory,
  listTeacherAttendance,
  setTeacherAttendance,
  listCenterStudentAttendance,
};
