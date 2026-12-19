const router = require('express').Router();
const asyncHandler = require('../helpers/asyncHandler');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/constants');
const attendanceController = require('../controllers/attendanceController');

// ── Student attendance (per session) ────────────────────────────
// Mark a single student's attendance
router.post(
  '/sessions/:sessionId/attendance',
  authorize(ROLES.TEACHER),
  asyncHandler(attendanceController.markStudent),
);

// Bulk mark attendance
router.post(
  '/sessions/:sessionId/attendance/bulk',
  authorize(ROLES.TEACHER),
  asyncHandler(attendanceController.bulkMark),
);

// List attendance for a session
router.get(
  '/sessions/:sessionId/attendance',
  authorize(ROLES.MUSHRIF, ROLES.TEACHER),
  asyncHandler(attendanceController.listForSession),
);

router.get(
  '/center',
  authorize(ROLES.MUSHRIF),
  asyncHandler(attendanceController.listCenter),
);

// Student attendance history
router.get(
  '/students/:studentId/attendance',
  authorize(ROLES.MUSHRIF, ROLES.TEACHER, ROLES.STUDENT),
  asyncHandler(attendanceController.studentHistory),
);

// ── Teacher attendance ──────────────────────────────────────────
// List teacher attendance (Mushrif only)
router.get(
  '/teacher-attendance',
  authorize(ROLES.MUSHRIF),
  asyncHandler(attendanceController.listTeacher),
);

// Set / correct teacher attendance (Mushrif only)
router.post(
  '/teacher-attendance/:teacherId',
  authorize(ROLES.MUSHRIF),
  asyncHandler(attendanceController.setTeacher),
);

module.exports = router;
