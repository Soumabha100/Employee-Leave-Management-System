const express = require('express');
const router = express.Router();
const leaveBalanceController = require('../controllers/leaveBalanceController');
const { protect } = require('../middleware/auth');

// ============================================================
// OWNER: Sohan
// ROUTER: Leave Balance (/api/leave-balance)
// ============================================================

// All leave balance queries require authentication
router.use(protect);

router.get('/', leaveBalanceController.getLeaveBalance);

module.exports = router;
