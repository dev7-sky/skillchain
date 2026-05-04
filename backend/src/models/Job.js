const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    budget: { type: Number, required: true },
    clientAddress: { type: String, required: true, lowercase: true },
    selectedFreelancer: { type: String, default: null },
    status: {
      type: String,
      enum: ["open", "selected", "funded", "submitted", "approved", "disputed", "completed", "refunded"],
      default: "open"
    },
    contractJobId: { type: Number, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Job", jobSchema);
