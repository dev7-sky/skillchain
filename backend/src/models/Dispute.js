const mongoose = require("mongoose");

const disputeSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    contractJobId: { type: Number, required: true },
    raisedBy: { type: String, required: true, lowercase: true },
    reason: { type: String, default: "" },
    jurors: [{ type: String, lowercase: true }],
    status: { type: String, enum: ["raised", "resolved"], default: "raised" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Dispute", disputeSchema);
