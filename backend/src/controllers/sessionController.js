const sessionService = require('../services/sessionService');
const { requireFields, requireUUID } = require('../helpers/validators');
const { ROLES } = require('../config/constants');
const {
  assertCanAccessHalaqa,
  assertCanAccessSession,
  assertOwnsSession,
} = require('../helpers/accessControl');

async function start(req, res) {
  const { halaqa_id } = requireFields(req.body, ['halaqa_id']);
  requireUUID(halaqa_id, 'halaqa_id');

  const session = await sessionService.startSession(halaqa_id, req.user.id);
  res.status(201).json({ data: session });
}

async function complete(req, res) {
  requireUUID(req.params.id, 'id');

  const session = await sessionService.getSessionById(req.params.id);
  assertOwnsSession(req.user, session);

  const result = await sessionService.completeSession(req.params.id, req.user.id);
  res.json({ data: result });
}

async function abandon(req, res) {
  requireUUID(req.params.id, 'id');
  const result = await sessionService.abandonSession(req.params.id, req.user.id);
  res.json({ data: result });
}

async function getById(req, res) {
  requireUUID(req.params.id, 'id');
  const session = await sessionService.getSessionById(req.params.id);
  await assertCanAccessSession(req.user, session);
  res.json({ data: session });
}

async function list(req, res) {
  const { halaqa_id, teacher_id, status, page, limit } = req.query;

  const filters = {
    halaqa_id,
    status,
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  };

  if (req.user.role === ROLES.TEACHER) {
    if (halaqa_id) {
      requireUUID(halaqa_id, 'halaqa_id');
      await assertCanAccessHalaqa(req.user, halaqa_id);
    }
    filters.teacher_id = req.user.id;
  } else {
    filters.teacher_id = teacher_id;
  }

  const result = await sessionService.listSessions(filters);
  res.json({ data: result });
}

async function getActive(req, res) {
  requireUUID(req.params.halaqaId, 'halaqaId');
  await assertCanAccessHalaqa(req.user, req.params.halaqaId);
  const session = await sessionService.getActiveSession(req.params.halaqaId);
  res.json({ data: session });
}

async function updateNotes(req, res) {
  requireUUID(req.params.id, 'id');
  const { notes } = req.body;

  const session = await sessionService.getSessionById(req.params.id);
  assertOwnsSession(req.user, session);

  const result = await sessionService.updateSessionNotes(req.params.id, notes || null);
  res.json({ data: result });
}

module.exports = { start, complete, abandon, getById, list, getActive, updateNotes };
