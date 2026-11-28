const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const Leave = require('../models/Leave');
const LeaveBalance = require('../models/LeaveBalance');
const { LEAVE_STATUS } = require('../config/constants');
const { requireString } = require('../utils/validators');

// ============================================================
// OWNER: Sohan
// CONTROLLER: Leave Review & Approvals (HR / Admin)
// ============================================================

/**
 * @desc    Approve a pending leave request and deduct balance atomically
 * @route   PUT /api/leaves/:id/approve
 * @access  Private (Admin / HR)
 *
 * Execution Steps:
 *   1. Load the leave. Return 404 if it does not exist.
 *   2. Return 403 if the reviewer is the leave's own employee (self-approval prohibited).
 *   3. Claim atomically: findOneAndUpdate({ _id, status: 'pending' }, { status: 'approved', reviewedBy, reviewedAt }).
 *      If nothing matches, return 409 "Leave already processed".
 *   4. Deduct atomically: LeaveBalance.findOneAndUpdate({ employee_id, [leaveType]: { $gte: totalDays } }, { $inc: { [leaveType]: -totalDays } }).
 *      totalDays strictly comes from the saved leave, never client input.
 *   5. If step 4 matches nothing, rollback leave to 'pending' (clear reviewedBy & reviewedAt) and return 400 "Insufficient leave balance".
 *   6. Return 200 with the updated leave and the new balance.
 */
const approveLeave = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  // Step 1: Load the leave
  const leave = await Leave.findById(id);
  if (!leave) {
    throw new AppError('Leave request not found', 404);
  }

  // Step 2: Prohibit self-approval (even if reviewer is Admin/HR)
  if (leave.employee_id.toString() === req.user.id) {
    throw new AppError('Reviewers cannot approve their own leave requests', 403);
  }

  // Step 3: Claim atomically (protects against two concurrent approval clicks)
  const claimedLeave = await Leave.findOneAndUpdate(
    { _id: id, status: LEAVE_STATUS.PENDING },
    {
      status: LEAVE_STATUS.APPROVED,
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
    },
    { new: true, returnDocument: 'after' }
  );

  if (!claimedLeave) {
    throw new AppError('Leave request is not in pending status', 409);
  }

  // Step 4: Deduct balance atomically
  const updatedBalance = await LeaveBalance.findOneAndUpdate(
    {
      employee_id: claimedLeave.employee_id,
      [claimedLeave.leaveType]: { $gte: claimedLeave.totalDays },
    },
    {
      $inc: { [claimedLeave.leaveType]: -claimedLeave.totalDays },
    },
    { new: true, returnDocument: 'after' }
  );

  // Step 5: Rollback if insufficient balance at approval time
  if (!updatedBalance) {
    await Leave.findByIdAndUpdate(id, {
      status: LEAVE_STATUS.PENDING,
      reviewedBy: null,
      reviewedAt: null,
    });
    throw new AppError('Insufficient leave balance', 400);
  }

  // Step 6: Return success with approved leave and updated balance
  return res.status(200).json({
    success: true,
    message: 'Leave approved successfully',
    data: {
      leave: claimedLeave,
      balance: updatedBalance,
    },
  });
});

/**
 * @desc    Reject a pending leave request
 * @route   PUT /api/leaves/:id/reject
 * @access  Private (Admin / HR)
 *
 * Execution Steps:
 *   1. Load the leave. Return 404 if missing.
 *   2. Prohibit self-review (403).
 *   3. Optional rejectionReason in body (validated string, max 300).
 *   4. Atomically transition from 'pending' to 'rejected'. Return 409 if not pending.
 *   5. No balance change. Return 200 with rejected leave.
 */
const rejectLeave = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  // Step 1: Load the leave
  const leave = await Leave.findById(id);
  if (!leave) {
    throw new AppError('Leave request not found', 404);
  }

  // Step 2: Prohibit self-rejection
  if (leave.employee_id.toString() === req.user.id) {
    throw new AppError('Reviewers cannot reject their own leave requests', 403);
  }

  // Step 3: Validate optional rejectionReason
  let rejectionReason = null;
  if (req.body && req.body.rejectionReason !== undefined && req.body.rejectionReason !== null) {
    rejectionReason = requireString(req.body.rejectionReason, 'rejectionReason', {
      min: 1,
      max: 300,
    });
  }

  // Step 4: Atomically transition status from pending to rejected
  const rejectedLeave = await Leave.findOneAndUpdate(
    { _id: id, status: LEAVE_STATUS.PENDING },
    {
      status: LEAVE_STATUS.REJECTED,
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
      rejectionReason,
    },
    { new: true, returnDocument: 'after' }
  );

  if (!rejectedLeave) {
    throw new AppError('Leave request is not in pending status', 409);
  }

  return res.status(200).json({
    success: true,
    message: 'Leave rejected successfully',
    data: {
      leave: rejectedLeave,
    },
  });
});

module.exports = {
  approveLeave,
  rejectLeave,
};
