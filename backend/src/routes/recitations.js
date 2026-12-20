const router = require('express').Router();
const asyncHandler = require('../helpers/asyncHandler');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/constants');
const recitationController = require('../controllers/recitationController');

router.get(
  '/',
  authorize(ROLES.MUSHRIF, ROLES.TEACHER),
  asyncHandler(recitationController.listFiltered),
);

// Add a recitation entry — teacher only
router.post('/', authorize(ROLES.TEACHER), asyncHandler(recitationController.create));

// List entries for a session
router.get(
  '/session/:sessionId',
  authorize(ROLES.MUSHRIF, ROLES.TEACHER),
  asyncHandler(recitationController.listBySession),
);

// List entries for a student (history + summary)
router.get(
  '/student/:studentId',
  authorize(ROLES.MUSHRIF, ROLES.TEACHER, ROLES.STUDENT),
  asyncHandler(recitationController.listByStudent),
);

// Soft-delete a recitation entry — teacher only
router.delete('/:id', authorize(ROLES.TEACHER), asyncHandler(recitationController.remove));

module.exports = router;
