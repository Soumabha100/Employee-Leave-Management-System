const express = require('express');
const router = express.Router();
const leaveReviewController = require('../controllers/leaveReviewController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const { validateObjectId } = require('../utils/validators');

// ============================================================
// OWNER: Sohan
// ROUTER: Leave Reviews & Approvals (/api/leaves)
// ============================================================

// Protect all review endpoints & restrict to Admin and HR
router.use(protect);
router.use(authorize('admin', 'hr'));

router.put('/:id/approve', validateObjectId('id'), leaveReviewController.approveLeave);
router.put('/:id/reject', validateObjectId('id'), leaveReviewController.rejectLeave);

module.exports = router;
