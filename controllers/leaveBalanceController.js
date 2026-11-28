const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const LeaveBalance = require('../models/LeaveBalance');
const { isValidObjectId } = require('../utils/validators');

// ============================================================
// OWNER: Sohan
// CONTROLLER: Leave Balance
// ============================================================

/**
 * @desc    Get leave balance (personal or targeted employee for Admin/HR)
 * @route   GET /api/leave-balance
 * @access  Private (Employee views own; HR/Admin may pass ?employeeId=...)
 *
 * Rules:
 *   - By default, returns req.user.id's balance.
 *   - HR and Admin may pass ?employeeId=<ObjectId> (validated).
 *   - Employees passing another employee's ID receive 403.
 */
const getLeaveBalance = asyncHandler(async (req, res, next) => {
  let targetEmployeeId = req.user.id;

  if (req.query.employeeId !== undefined) {
    if (req.user.role === 'admin' || req.user.role === 'hr') {
      if (!isValidObjectId(req.query.employeeId)) {
        throw new AppError(`Invalid employeeId: ${req.query.employeeId}`, 400);
      }
      targetEmployeeId = req.query.employeeId;
    } else {
      // Regular employees cannot inspect other employee balances
      if (req.query.employeeId !== req.user.id) {
        throw new AppError(
          'You do not have permission to view other employee balances',
          403
        );
      }
    }
  }

  const balance = await LeaveBalance.findOne({ employee_id: targetEmployeeId });
  if (!balance) {
    throw new AppError('Leave balance record not found', 404);
  }

  return res.status(200).json({
    success: true,
    data: {
      balance,
    },
  });
});

module.exports = {
  getLeaveBalance,
};
