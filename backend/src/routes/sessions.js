const router = require('express').Router();
const asyncHandler = require('../helpers/asyncHandler');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/constants');
const sessionController = require('../controllers/sessionController');

// Start a session — teacher only
router.post('/',             authorize(ROLES.TEACHER), asyncHandler(sessionController.start));

// List sessions — Mushrif sees all, teacher sees own
router.get('/',              authorize(ROLES.MUSHRIF, ROLES.TEACHER), asyncHandler(sessionController.list));

// Get active session for a halaqa
router.get('/active/:halaqaId', authorize(ROLES.MUSHRIF, ROLES.TEACHER), asyncHandler(sessionController.getActive));

// Get session by ID
router.get('/:id',           authorize(ROLES.MUSHRIF, ROLES.TEACHER), asyncHandler(sessionController.getById));

// Complete session — teacher only (ownership checked in controller)
router.post('/:id/complete', authorize(ROLES.TEACHER), asyncHandler(sessionController.complete));

// Abandon / force-close — Mushrif only
router.post('/:id/abandon',  authorize(ROLES.MUSHRIF), asyncHandler(sessionController.abandon));

// Update session notes
router.patch('/:id/notes',   authorize(ROLES.MUSHRIF, ROLES.TEACHER), asyncHandler(sessionController.updateNotes));

module.exports = router;
