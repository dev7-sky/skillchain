import { useEffect, useState } from "react";
import { applyToJob, fetchJobs } from "../lib/api";

function ApplyJobPage() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [proposal, setProposal] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const walletAddress = localStorage.getItem("walletAddress") || "";

  useEffect(() => {
    loadJobs();
  }, []);

  async function loadJobs() {
    try {
      const data = await fetchJobs();
      setJobs(data.filter((job) => job.status === "open" || job.status === "selected"));
    } catch {
      setJobs([]);
    }
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!walletAddress) {
      setError("Connect freelancer wallet first");
      return;
    }

    try {
      await applyToJob({ jobId, freelancerAddress: walletAddress, proposal });
      setMessage("Applied successfully");
      setProposal("");
    } catch (e2) {
      setError(e2.response?.data?.message || e2.message || "Apply failed");
    }
  };

  return (
    <section>
      <h2>Apply Job</h2>
      <form className="form" onSubmit={onSubmit}>
        <label>
          Select Job
          <select value={jobId} onChange={(e) => setJobId(e.target.value)} required>
            <option value="">Choose a job</option>
            {jobs.map((job) => (
              <option key={job._id} value={job._id}>
                {job.title} - {job.budget} ETH
              </option>
            ))}
          </select>
        </label>

        <label>
          Proposal
          <textarea value={proposal} onChange={(e) => setProposal(e.target.value)} placeholder="I can deliver this in 2 days" />
        </label>

        <button type="submit">Apply</button>
      </form>

      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </section>
  );
}

export default ApplyJobPage;
