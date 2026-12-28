const router = require('express').Router();
const asyncHandler = require('../helpers/asyncHandler');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/constants');
const dashboardController = require('../controllers/dashboardController');

// Mushrif center overview
router.get(
  '/mushrif',
  authorize(ROLES.MUSHRIF),
  asyncHandler(dashboardController.mushrifDashboard),
);

// Student progress overview (student sees own, mushrif/teacher see any)
router.get(
  '/student/:studentId',
  authorize(ROLES.MUSHRIF, ROLES.TEACHER, ROLES.STUDENT),
  asyncHandler(dashboardController.studentOverview),
);

// Teacher activity logs (Mushrif only)
router.get(
  '/teacher-logs',
  authorize(ROLES.MUSHRIF),
  asyncHandler(dashboardController.teacherLogs),
);

module.exports = router;
