const express = require("express");
const Job = require("../models/Job");
const Application = require("../models/Application");
const Dispute = require("../models/Dispute");

const router = express.Router();

router.post("/job", async (req, res) => {
  try {
    const { title, description, budget, clientAddress } = req.body;
    if (!title || !description || !budget || !clientAddress) {
      return res.status(400).json({ message: "title, description, budget, clientAddress are required" });
    }

    const job = await Job.create({
      title,
      description,
      budget,
      clientAddress: clientAddress.toLowerCase()
    });

    res.status(201).json(job);
  } catch (error) {
    res.status(500).json({ message: "Failed to create job", error: error.message });
  }
});

router.get("/jobs", async (_req, res) => {
  try {
    const jobs = await Job.find().sort({ createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch jobs", error: error.message });
  }
});

router.post("/apply", async (req, res) => {
  try {
    const { jobId, freelancerAddress, proposal } = req.body;
    if (!jobId || !freelancerAddress) {
      return res.status(400).json({ message: "jobId and freelancerAddress are required" });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    const existing = await Application.findOne({
      jobId,
      freelancerAddress: freelancerAddress.toLowerCase()
    });

    if (existing) {
      return res.status(400).json({ message: "You already applied to this job" });
    }

    const application = await Application.create({
      jobId,
      freelancerAddress: freelancerAddress.toLowerCase(),
      proposal: proposal || ""
    });

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ message: "Failed to apply", error: error.message });
  }
});

router.post("/selectFreelancer", async (req, res) => {
  try {
    const { jobId, freelancerAddress, contractJobId } = req.body;
    if (!jobId || !freelancerAddress) {
      return res.status(400).json({ message: "jobId and freelancerAddress are required" });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    job.selectedFreelancer = freelancerAddress.toLowerCase();
    job.status = "selected";
    if (contractJobId !== undefined && contractJobId !== null && contractJobId !== "") {
      job.contractJobId = Number(contractJobId);
    }

    await job.save();

    res.json(job);
  } catch (error) {
    res.status(500).json({ message: "Failed to select freelancer", error: error.message });
  }
});

router.post("/dispute", async (req, res) => {
  try {
    const { jobId, contractJobId, raisedBy, reason, jurors } = req.body;
    if (!jobId || contractJobId === undefined || !raisedBy) {
      return res.status(400).json({ message: "jobId, contractJobId, raisedBy are required" });
    }

    const existing = await Dispute.findOne({ jobId, contractJobId: Number(contractJobId) });
    if (existing) {
      return res.status(400).json({ message: "Dispute already recorded" });
    }

    const dispute = await Dispute.create({
      jobId,
      contractJobId: Number(contractJobId),
      raisedBy: raisedBy.toLowerCase(),
      reason: reason || "",
      jurors: Array.isArray(jurors) ? jurors.map((a) => a.toLowerCase()) : []
    });

    await Job.findByIdAndUpdate(jobId, { status: "disputed" });

    res.status(201).json(dispute);
  } catch (error) {
    res.status(500).json({ message: "Failed to create dispute", error: error.message });
  }
});

router.get("/applications/:jobId", async (req, res) => {
  try {
    const applications = await Application.find({ jobId: req.params.jobId }).sort({ createdAt: -1 });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch applications", error: error.message });
  }
});

router.patch("/jobs/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["funded", "submitted", "approved", "completed", "refunded", "disputed"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const updated = await Job.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ message: "Job not found" });
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: "Failed to update status", error: error.message });
  }
});

module.exports = router;
