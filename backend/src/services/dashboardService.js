const pool = require('../config/db');

/** Distinct ayat covered by hifz ranges, grouped per surah so overlaps are not double-counted. */
function uniqueAyatCovered(ranges) {
  const bySurah = new Map();
  for (const r of ranges) {
    if (!bySurah.has(r.surah_number)) bySurah.set(r.surah_number, []);
    bySurah.get(r.surah_number).push([r.from_ayah, r.to_ayah]);
  }
  let total = 0;
  for (const list of bySurah.values()) {
    const sorted = [...list].sort((a, b) => a[0] - b[0]);
    let end = 0;
    for (const [from, to] of sorted) {
      const start = Math.max(from, end + 1);
      if (to >= start) total += to - start + 1;
      end = Math.max(end, to);
    }
  }
  return total;
}

// ── Mushrif dashboard ───────────────────────────────────────────
async function mushrifDashboard() {
  const queries = {
    // Active halaqat count
    activeHalaqat: pool.query(
      `SELECT count(*)::int AS count FROM halaqat WHERE deleted_at IS NULL`,
    ),
    // Total students (active)
    totalStudents: pool.query(
      `SELECT count(*)::int AS count FROM users WHERE role = 'student' AND is_active = true AND deleted_at IS NULL`,
    ),
    // Total teachers (active)
    totalTeachers: pool.query(
      `SELECT count(*)::int AS count FROM users WHERE role = 'teacher' AND is_active = true AND deleted_at IS NULL`,
    ),
    // Active sessions right now
    activeSessions: pool.query(
      `SELECT count(*)::int AS count FROM sessions WHERE status = 'active' AND deleted_at IS NULL`,
    ),
    // Today's student attendance summary
    todayStudentAttendance: pool.query(
      `SELECT
         sa.status,
         count(*)::int AS count
       FROM student_attendance sa
       JOIN sessions s ON s.id = sa.session_id
       WHERE s.started_at::date = current_date AND s.deleted_at IS NULL
       GROUP BY sa.status`,
    ),
    // Today's teacher attendance summary
    todayTeacherAttendance: pool.query(
      `SELECT
         status,
         count(*)::int AS count
       FROM teacher_attendance
       WHERE attendance_date = current_date
       GROUP BY status`,
    ),
    // Recent sessions (last 10)
    recentSessions: pool.query(
      `SELECT s.id, s.status, s.started_at, s.ended_at,
              h.name AS halaqa_name,
              u.full_name AS teacher_name
       FROM sessions s
       JOIN halaqat h ON h.id = s.halaqa_id
       JOIN users u ON u.id = s.teacher_id
       WHERE s.deleted_at IS NULL
       ORDER BY s.started_at DESC
       LIMIT 10`,
    ),
  };

  const results = {};
  const keys = Object.keys(queries);
  const resolved = await Promise.all(Object.values(queries));
  keys.forEach((key, i) => { results[key] = resolved[i].rows; });

  // Format the response
  const studentAtt = { present: 0, absent: 0, not_recorded: 0 };
  for (const row of results.todayStudentAttendance) {
    studentAtt[row.status] = row.count;
  }

  const teacherAtt = { present: 0, absent: 0, not_recorded: 0 };
  for (const row of results.todayTeacherAttendance) {
    teacherAtt[row.status] = row.count;
  }

  return {
    active_halaqat: results.activeHalaqat[0].count,
    total_students: results.totalStudents[0].count,
    total_teachers: results.totalTeachers[0].count,
    active_sessions: results.activeSessions[0].count,
    today_student_attendance: studentAtt,
    today_teacher_attendance: teacherAtt,
    recent_sessions: results.recentSessions,
  };
}

// ── Student progress overview ───────────────────────────────────
async function studentOverview(studentId) {
  const queries = {
    hifzSummary: pool.query(
      `SELECT count(*)::int AS entry_count
       FROM recitation_entries
       WHERE student_id = $1 AND entry_type = 'hifz' AND deleted_at IS NULL`,
      [studentId],
    ),
    hifzRanges: pool.query(
      `SELECT surah_number, from_ayah, to_ayah
       FROM recitation_entries
       WHERE student_id = $1 AND entry_type = 'hifz' AND deleted_at IS NULL`,
      [studentId],
    ),
    // Total murajaa ayat
    murajaaSummary: pool.query(
      `SELECT
         count(*)::int AS entry_count,
         coalesce(sum(to_ayah - from_ayah + 1), 0)::int AS total_ayat
       FROM recitation_entries
       WHERE student_id = $1 AND entry_type = 'murajaa' AND deleted_at IS NULL`,
      [studentId],
    ),
    // Attendance stats
    attendanceStats: pool.query(
      `SELECT
         sa.status,
         count(*)::int AS count
       FROM student_attendance sa
       JOIN sessions s ON s.id = sa.session_id
       WHERE sa.student_id = $1 AND s.deleted_at IS NULL
       GROUP BY sa.status`,
      [studentId],
    ),
    // Last recitation entry
    lastEntry: pool.query(
      `SELECT re.entry_type, re.surah_number, re.from_ayah, re.to_ayah, re.created_at,
              s.name_ar AS surah_name_ar, s.name_en AS surah_name_en
       FROM recitation_entries re
       LEFT JOIN surahs s ON s.number = re.surah_number
       WHERE re.student_id = $1 AND re.entry_type = 'hifz' AND re.deleted_at IS NULL
       ORDER BY re.created_at DESC LIMIT 1`,
      [studentId],
    ),
    // Distinct surahs worked on
    surahsCovered: pool.query(
      `SELECT DISTINCT re.surah_number, s.name_ar, s.name_en
       FROM recitation_entries re
       LEFT JOIN surahs s ON s.number = re.surah_number
       WHERE re.student_id = $1 AND re.entry_type = 'hifz' AND re.deleted_at IS NULL
       ORDER BY re.surah_number`,
      [studentId],
    ),
  };

  const results = {};
  const keys = Object.keys(queries);
  const resolved = await Promise.all(Object.values(queries));
  keys.forEach((key, i) => { results[key] = resolved[i].rows; });

  // Attendance percentage
  const att = { present: 0, absent: 0, not_recorded: 0, total: 0 };
  for (const row of results.attendanceStats) {
    att[row.status] = row.count;
    att.total += row.count;
  }
  att.percentage = att.total > 0 ? Math.round((att.present / att.total) * 100) : 0;

  return {
    hifz: {
      entries: results.hifzSummary[0]?.entry_count || 0,
      total_ayat: uniqueAyatCovered(results.hifzRanges),
    },
    murajaa: {
      entries: results.murajaaSummary[0]?.entry_count || 0,
      total_ayat: results.murajaaSummary[0]?.total_ayat || 0,
    },
    attendance: att,
    last_entry: results.lastEntry[0] || null,
    surahs_covered: results.surahsCovered,
  };
}

// ── Teacher logs (Mushrif view) ─────────────────────────────────
async function teacherLogs({ teacher_id, from_date, to_date, page = 1, limit = 50 } = {}) {
  const conditions = ['s.deleted_at IS NULL'];
  const params = [];
  let idx = 1;

  if (teacher_id) { conditions.push(`s.teacher_id = $${idx++}`); params.push(teacher_id); }
  if (from_date)  { conditions.push(`s.started_at >= $${idx++}`); params.push(from_date); }
  if (to_date)    { conditions.push(`s.started_at <= $${idx++}`); params.push(to_date); }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;
  const filterParams = [...params];

  const dataQuery = `
    SELECT s.id, s.halaqa_id, s.teacher_id, s.status,
           s.started_at, s.ended_at,
           h.name AS halaqa_name,
           u.full_name AS teacher_name,
           (SELECT count(*)::int FROM student_attendance sa
            WHERE sa.session_id = s.id AND sa.status = 'present') AS students_present,
           (SELECT count(*)::int FROM recitation_entries re
            WHERE re.session_id = s.id AND re.deleted_at IS NULL) AS recitation_count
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
    logs: dataResult.rows,
    total: countResult.rows[0].total,
    page,
    limit,
  };
}

module.exports = { mushrifDashboard, studentOverview, teacherLogs };
