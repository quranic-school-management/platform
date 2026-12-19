const attendanceService = require('../services/attendanceService');
const sessionService = require('../services/sessionService');
const { requireFields, requireUUID, requireEnum } = require('../helpers/validators');
const {
  assertOwnsSession,
  assertCanAccessSession,
  assertCanAccessStudent,
  assertCanAccessHalaqa,
} = require('../helpers/accessControl');

const STUDENT_STATUSES = ['present', 'absent', 'not_recorded'];
const TEACHER_STATUSES = ['present', 'absent', 'not_recorded'];

async function loadSession(sessionId) {
  requireUUID(sessionId, 'sessionId');
  return sessionService.getSessionById(sessionId);
}

// ── Student attendance ──────────────────────────────────────────
async function markStudent(req, res) {
  const session = await loadSession(req.params.sessionId);
  assertOwnsSession(req.user, session);

  const { student_id, status } = requireFields(req.body, ['student_id', 'status']);
  requireUUID(student_id, 'student_id');
  requireEnum(status, STUDENT_STATUSES, 'status');

  const result = await attendanceService.markStudentAttendance(
    req.params.sessionId, student_id, status, req.user.id,
  );
  res.json({ data: result });
}

async function bulkMark(req, res) {
  const session = await loadSession(req.params.sessionId);
  assertOwnsSession(req.user, session);

  const { entries } = requireFields(req.body, ['entries']);
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new (require('../helpers/AppError'))('entries must be a non-empty array', 400);
  }
  for (const e of entries) {
    requireUUID(e.student_id, 'student_id');
    requireEnum(e.status, STUDENT_STATUSES, 'status');
  }

  const result = await attendanceService.bulkMarkAttendance(
    req.params.sessionId, entries, req.user.id,
  );
  res.json({ data: result });
}

async function listForSession(req, res) {
  const session = await loadSession(req.params.sessionId);
  await assertCanAccessSession(req.user, session);

  const rows = await attendanceService.listSessionAttendance(req.params.sessionId);
  res.json({ data: rows });
}

async function studentHistory(req, res) {
  requireUUID(req.params.studentId, 'studentId');
  await assertCanAccessStudent(req.user, req.params.studentId);

  const { page, limit } = req.query;
  const result = await attendanceService.getStudentAttendanceHistory(req.params.studentId, {
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data: result });
}

// ── Teacher attendance ──────────────────────────────────────────
async function listTeacher(req, res) {
  const { teacher_id, from_date, to_date, page, limit } = req.query;
  const result = await attendanceService.listTeacherAttendance({
    teacher_id,
    from_date,
    to_date,
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data: result });
}

async function setTeacher(req, res) {
  requireUUID(req.params.teacherId, 'teacherId');
  const { attendance_date, status } = requireFields(req.body, ['attendance_date', 'status']);
  requireEnum(status, TEACHER_STATUSES, 'status');
  const note = req.body.note || null;

  const result = await attendanceService.setTeacherAttendance(
    req.params.teacherId,
    { attendance_date, status, note },
    req.user.id,
  );
  res.json({ data: result });
}

async function listCenter(req, res) {
  const { halaqa_id, page, limit } = req.query;
  if (halaqa_id) {
    requireUUID(halaqa_id, 'halaqa_id');
    await assertCanAccessHalaqa(req.user, halaqa_id);
  }
  const result = await attendanceService.listCenterStudentAttendance({
    halaqa_id,
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data: result });
}

module.exports = {
  markStudent,
  bulkMark,
  listForSession,
  studentHistory,
  listTeacher,
  setTeacher,
  listCenter,
};
