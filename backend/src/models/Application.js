const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    freelancerAddress: { type: String, required: true, lowercase: true },
    proposal: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Application", applicationSchema);
