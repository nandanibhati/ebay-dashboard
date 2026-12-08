const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },

  email: {
    type: String,
    required: true,
    unique: true,
  },

  password: {
    type: String,
    required: true,
  },

  role: {
    type: String,
    enum: ["admin", "employee", "manager"],
    default: "employee",
  },

  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "approved",
  },

  employeeId: {
    type: String,
    unique: true,
    sparse: true,
  },

  joiningDate: Date,

  monthlyHours: {
    type: Number,
    default: 0,
  },

  monthlyLeaveBalance: {
    type: Number,
    default: 2,
  },

  // Monthly salary in ₹, set on the Employees and Salary pages. It must be in
  // the schema: Mongoose silently drops fields that aren't, which is why
  // salary edits used to be lost.
  monthlySalary: {
    type: Number,
    default: 0,
  },

  // Older name for the salary. Nothing writes it any more; kept so existing
  // records that only have this field still show a salary.
  basicSalary: {
    type: Number,
    default: 0,
  },

  hourlyRate: {
    type: Number,
    default: 0,
  },

lastSalaryPaidMonth: {
  type: Number,
  default: 0,
},

lastSalaryPaidYear: {
  type: Number,
  default: 0,
},
}, { timestamps: true });

module.exports = mongoose.model(
  "User",
  userSchema
);