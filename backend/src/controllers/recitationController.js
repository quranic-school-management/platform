const recitationService = require('../services/recitationService');
const sessionService = require('../services/sessionService');
const { requireFields, requireUUID, requireEnum } = require('../helpers/validators');
const AppError = require('../helpers/AppError');
const {
  assertOwnsSession,
  assertCanAccessSession,
  assertCanAccessStudent,
  assertCanAccessHalaqa,
} = require('../helpers/accessControl');
const { ROLES } = require('../config/constants');
const { listTeacherHalaqaIds } = require('../services/enrollmentService');

const ENTRY_TYPES = ['hifz', 'murajaa'];

async function create(req, res) {
  const { session_id, student_id, entry_type, surah_number, from_ayah, to_ayah } =
    requireFields(req.body, ['session_id', 'student_id', 'entry_type', 'surah_number', 'from_ayah', 'to_ayah']);

  requireUUID(session_id, 'session_id');
  requireUUID(student_id, 'student_id');
  requireEnum(entry_type, ENTRY_TYPES, 'entry_type');

  if (!Number.isInteger(surah_number) || surah_number < 1 || surah_number > 114) {
    throw new AppError('رقم السورة يجب أن يكون عددًا صحيحًا بين 1 و 114', 400);
  }
  if (!Number.isInteger(from_ayah) || from_ayah < 1) {
    throw new AppError('آية البداية يجب أن تكون عددًا صحيحًا موجبًا', 400);
  }
  if (!Number.isInteger(to_ayah) || to_ayah < from_ayah) {
    throw new AppError('آية النهاية يجب أن تكون أكبر من أو تساوي آية البداية', 400);
  }

  const session = await sessionService.getSessionById(session_id);
  assertOwnsSession(req.user, session);

  const notes = req.body.notes || null;

  const entry = await recitationService.addEntry({
    session_id,
    student_id,
    entry_type,
    surah_number,
    from_ayah,
    to_ayah,
    recorded_by: req.user.id,
    notes,
  });
  res.status(201).json({ data: entry });
}

async function listBySession(req, res) {
  requireUUID(req.params.sessionId, 'sessionId');
  const { page, limit } = req.query;

  const session = await sessionService.getSessionById(req.params.sessionId);
  await assertCanAccessSession(req.user, session);

  const result = await recitationService.listBySession(req.params.sessionId, {
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data: result });
}

async function listByStudent(req, res) {
  requireUUID(req.params.studentId, 'studentId');
  const { entry_type, surah_number, page, limit } = req.query;

  await assertCanAccessStudent(req.user, req.params.studentId);

  const result = await recitationService.listByStudent(req.params.studentId, {
    entry_type,
    surah_number: surah_number ? parseInt(surah_number, 10) : undefined,
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data: result });
}

async function remove(req, res) {
  requireUUID(req.params.id, 'id');
  const entry = await recitationService.getEntryById(req.params.id);
  assertOwnsSession(req.user, entry);

  const result = await recitationService.deleteEntry(req.params.id, req.user.id);
  res.json({ data: { message: 'تم حذف سجل التلاوة', ...result } });
}

async function listFiltered(req, res) {
  const { halaqa_id, entry_type, page, limit } = req.query;
  if (halaqa_id) {
    requireUUID(halaqa_id, 'halaqa_id');
    await assertCanAccessHalaqa(req.user, halaqa_id);
  }

  let teacherHalaqaIds;
  if (req.user.role === ROLES.TEACHER && !halaqa_id) {
    teacherHalaqaIds = await listTeacherHalaqaIds(req.user.id);
  }

  const result = await recitationService.listFiltered({
    halaqa_id,
    entry_type: entry_type || undefined,
    teacherHalaqaIds,
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data: result });
}

module.exports = { create, listBySession, listByStudent, remove, listFiltered };
