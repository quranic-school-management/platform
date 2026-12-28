const dashboardService = require('../services/dashboardService');
const { requireUUID } = require('../helpers/validators');
const { assertCanAccessStudent } = require('../helpers/accessControl');

async function mushrifDashboard(req, res) {
  const data = await dashboardService.mushrifDashboard();
  res.json({ data });
}

async function studentOverview(req, res) {
  requireUUID(req.params.studentId, 'studentId');
  await assertCanAccessStudent(req.user, req.params.studentId);

  const data = await dashboardService.studentOverview(req.params.studentId);
  res.json({ data });
}

async function teacherLogsHandler(req, res) {
  const { teacher_id, from_date, to_date, page, limit } = req.query;
  const data = await dashboardService.teacherLogs({
    teacher_id,
    from_date,
    to_date,
    page: parseInt(page, 10) || 1,
    limit: Math.min(parseInt(limit, 10) || 50, 100),
  });
  res.json({ data });
}

module.exports = { mushrifDashboard, studentOverview, teacherLogs: teacherLogsHandler };
