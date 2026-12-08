const express = require("express");
const router = express.Router();

const Leave = require("../models/Leave");
const User = require("../models/User");
const { protect, managerOrAdmin } = require("../middleware/auth");
const { countLeaveDays, leaveDatesError } = require("../utils/leaveDays");

router.use(protect);

// Apply Leave
router.post("/apply", async (req, res) => {
  try {
    const leaveDays = countLeaveDays(
      req.body.fromDate,
      req.body.toDate,
      req.body.leaveType
    );

    const datesError = leaveDatesError(leaveDays);
    if (datesError) {
      return res.status(400).json({ success: false, message: datesError });
    }

    const leave = new Leave({
      employeeName: req.body.employeeName,
      employeeEmail: req.body.employeeEmail,
      fromDate: req.body.fromDate,
      toDate: req.body.toDate,
      reason: req.body.reason,
      leaveType: req.body.leaveType,
      leaveDays,
    });

    await leave.save();

    res.json({
      success: true,
      message: "Leave Applied Successfully",
      leave,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Get All Leaves
router.get("/", async (req, res) => {
  try {
    const leaves = await Leave.find().sort({
      createdAt: -1,
    });

    res.json({
      success: true,
      leaves,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

const isManagerOrAdmin = (user) => user && (user.role === "admin" || user.role === "manager");
const isOwnLeave = (user, leave) =>
  !!user?.email && String(user.email).toLowerCase() === String(leave.employeeEmail).toLowerCase();

// Admins and managers can change any leave; an employee only their own
// request, and only while it is still Pending. Returns an error message, or
// null if allowed.
function changeNotAllowed(user, leave, action) {
  if (isManagerOrAdmin(user)) return null;
  if (!isOwnLeave(user, leave)) return `You can only ${action} your own leave requests.`;
  if (leave.status !== "Pending") {
    return `This leave is already ${leave.status.toLowerCase()}. Ask your manager to ${action} it.`;
  }
  return null;
}

// Edit Leave (dates, type, reason). The status stays as it is. For an
// approved leave, the employee's leave balance moves by the change in days.
router.put("/:id", async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);

    if (!leave) {
      return res.status(404).json({ success: false, message: "Leave not found" });
    }

    const notAllowed = changeNotAllowed(req.user, leave, "edit");
    if (notAllowed) {
      return res.status(403).json({ success: false, message: notAllowed });
    }

    const fromDate = req.body.fromDate || leave.fromDate;
    const toDate = req.body.toDate || leave.toDate;
    const leaveType = req.body.leaveType || leave.leaveType;
    const reason = (req.body.reason ?? leave.reason).trim();

    if (!["Full Day", "Half Day"].includes(leaveType)) {
      return res.status(400).json({ success: false, message: "Leave type must be Full Day or Half Day." });
    }
    if (!reason) {
      return res.status(400).json({ success: false, message: "Please enter a reason." });
    }

    const leaveDays = countLeaveDays(fromDate, toDate, leaveType);
    const datesError = leaveDatesError(leaveDays);
    if (datesError) {
      return res.status(400).json({ success: false, message: datesError });
    }

    if (leave.status === "Approved") {
      const change = leaveDays - Number(leave.leaveDays || 0);
      if (change !== 0) {
        await User.updateOne(
          { email: leave.employeeEmail },
          { $inc: { monthlyLeaveBalance: -change } }
        );
      }
    }

    Object.assign(leave, { fromDate, toDate, leaveType, reason, leaveDays });
    await leave.save();

    res.json({ success: true, message: "Leave Updated", leave });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Cancel Leave: removes the request. Cancelling an approved leave gives
// its days back to the employee's leave balance.
router.delete("/:id", async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);

    if (!leave) {
      return res.status(404).json({ success: false, message: "Leave not found" });
    }

    const notAllowed = changeNotAllowed(req.user, leave, "cancel");
    if (notAllowed) {
      return res.status(403).json({ success: false, message: notAllowed });
    }

    if (leave.status === "Approved") {
      await User.updateOne(
        { email: leave.employeeEmail },
        { $inc: { monthlyLeaveBalance: Number(leave.leaveDays || 0) } }
      );
    }

    await leave.deleteOne();

    res.json({ success: true, message: "Leave Cancelled" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Approve Leave
router.put("/approve/:id", managerOrAdmin, async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);

    if (!leave) {
      return res.status(404).json({
        success: false,
        message: "Leave not found",
      });
    }

    if (leave.status === "Approved") {
      return res.json({
        success: true,
        message: "Already approved",
      });
    }

    // Recount from the dates, so a request saved before the day count was
    // fixed still takes the right number of days off the balance.
    const days = countLeaveDays(leave.fromDate, leave.toDate, leave.leaveType);
    if (days) leave.leaveDays = days;

    const user = await User.findOne({
      email: leave.employeeEmail,
    });

    if (user) {
      user.monthlyLeaveBalance =
        Number(user.monthlyLeaveBalance || 0) -
        Number(leave.leaveDays || 0);

      await user.save();
    }

    leave.status = "Approved";
    await leave.save();

    res.json({
      success: true,
      message: "Leave Approved",
      leave,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Reject Leave
router.put("/reject/:id", managerOrAdmin, async (req, res) => {
  try {
    const leave = await Leave.findByIdAndUpdate(
      req.params.id,
      {
        status: "Rejected",
      },
      { new: true }
    );

    res.json({
      success: true,
      message: "Leave Rejected",
      leave,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;