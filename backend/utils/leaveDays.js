const Leave = require("../models/Leave");

const DAY_MS = 24 * 60 * 60 * 1000;
const SATURDAY = 6; // the business's weekly day off; never counted as leave

// Number of leave days for a request: every day from fromDate to toDate,
// both included, except Saturdays, halved for a Half Day request. Dates are
// "YYYY-MM-DD" strings, read as UTC so the server's timezone can't shift
// them. Returns null when a date is missing/invalid or toDate is before
// fromDate, and 0 when the range holds only Saturdays.
function countLeaveDays(fromDate, toDate, leaveType) {
  const from = Date.parse(`${fromDate}T00:00:00Z`);
  const to = Date.parse(`${toDate}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;

  let days = 0;
  for (let t = from; t <= to; t += DAY_MS) {
    if (new Date(t).getUTCDay() !== SATURDAY) days++;
  }
  return leaveType === "Half Day" ? days * 0.5 : days;
}

// The message to show when dates can't make a leave request, or null if they can.
function leaveDatesError(days) {
  if (days === null) return "Please choose valid dates. The To date can't be before the From date.";
  if (days === 0) return "Saturday is already a day off, so these dates need no leave.";
  return null;
}

// One-time repair, safe to run on every start: leaves used to be saved as
// 1 day (0.5 for Half Day) whatever their date range. Recounts PENDING
// requests only. Approved ones already took their days off the employee's
// leave balance, so changing them now would make the two disagree.
async function fixPendingLeaveDays() {
  try {
    const pending = await Leave.find({ status: "Pending" });
    let fixed = 0;

    for (const leave of pending) {
      const days = countLeaveDays(leave.fromDate, leave.toDate, leave.leaveType);
      if (days && days !== leave.leaveDays) {
        leave.leaveDays = days;
        await leave.save();
        fixed++;
      }
    }

    if (fixed) console.log(`Leave days recounted on ${fixed} pending request(s) ✅`);
  } catch (error) {
    console.log("Leave days repair failed:", error.message);
  }
}

module.exports = { countLeaveDays, leaveDatesError, fixPendingLeaveDays };
