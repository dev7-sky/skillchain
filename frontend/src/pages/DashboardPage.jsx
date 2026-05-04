import { useEffect, useMemo, useState } from "react";
import {
  createDispute,
  fetchApplications,
  fetchJobs,
  selectFreelancer,
  updateJobStatus
} from "../lib/api";
import {
  approveWork,
  createOnChainJob,
  depositFunds,
  getDisputeVotes,
  raiseDispute,
  releasePayment,
  submitWork,
  voteOnDispute
} from "../lib/web3";

function DashboardPage() {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [applications, setApplications] = useState([]);
  const [workProof, setWorkProof] = useState("Demo submission: https://github.com/example/work");
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [vote, setVote] = useState(1);

  const walletAddress = (localStorage.getItem("walletAddress") || "").toLowerCase();

  useEffect(() => {
    loadJobs();
  }, []);

  useEffect(() => {
    if (!selectedJobId) {
      setApplications([]);
      return;
    }

    loadApplications(selectedJobId);
  }, [selectedJobId]);

  const selectedJob = useMemo(() => jobs.find((job) => job._id === selectedJobId), [jobs, selectedJobId]);

  async function loadJobs() {
    setError("");
    const data = await fetchJobs();
    setJobs(data);
  }

  async function loadApplications(jobId) {
    try {
      const data = await fetchApplications(jobId);
      setApplications(data);
    } catch {
      setApplications([]);
    }
  }

  function clearNotices() {
    setStatusMessage("");
    setError("");
  }

  async function onSelectFreelancer(freelancerAddress) {
    clearNotices();
    try {
      if (!selectedJob) return;
      const onChain = await createOnChainJob(freelancerAddress, selectedJob.budget);

      if (onChain?.contractJobId === null || onChain?.contractJobId === undefined) {
        throw new Error("Failed to create on-chain job (missing contract job id)");
      }

      await selectFreelancer({
        jobId: selectedJob._id,
        freelancerAddress,
        contractJobId: onChain.contractJobId
      });

      setStatusMessage(`Freelancer selected and on-chain job created (#${onChain.contractJobId})`);
      await loadJobs();
    } catch (e) {
      setError(e.reason || e.message || "Failed to select freelancer");
    }
  }

  async function onDepositFunds() {
    clearNotices();
    try {
      if (!selectedJob?.contractJobId && selectedJob?.contractJobId !== 0) {
        throw new Error("Select freelancer first to create on-chain job");
      }

      await depositFunds(selectedJob.contractJobId, selectedJob.budget);
      await updateJobStatus(selectedJob._id, "funded");
      setStatusMessage("Funds deposited into escrow");
      await loadJobs();
    } catch (e) {
      setError(e.reason || e.message || "Deposit failed");
    }
  }

  async function onSubmitWork() {
    clearNotices();
    try {
      await submitWork(selectedJob.contractJobId, workProof);
      await updateJobStatus(selectedJob._id, "submitted");
      setStatusMessage("Work submitted successfully");
      await loadJobs();
    } catch (e) {
      setError(e.reason || e.message || "Submit work failed");
    }
  }

  async function onApproveAndRelease() {
    clearNotices();
    try {
      await approveWork(selectedJob.contractJobId);
      await updateJobStatus(selectedJob._id, "approved");

      await releasePayment(selectedJob.contractJobId);
      await updateJobStatus(selectedJob._id, "completed");

      setStatusMessage("Work approved and payment released");
      await loadJobs();
    } catch (e) {
      setError(e.reason || e.message || "Approve/release failed");
    }
  }

  async function onRaiseDispute() {
    clearNotices();
    try {
      const result = await raiseDispute(selectedJob.contractJobId);
      await updateJobStatus(selectedJob._id, "disputed");

      await createDispute({
        jobId: selectedJob._id,
        contractJobId: selectedJob.contractJobId,
        raisedBy: walletAddress,
        reason: "Demo dispute",
        jurors: result.jurors
      });

      setStatusMessage("Dispute raised. Jurors assigned.");
      await loadJobs();
    } catch (e) {
      setError(e.reason || e.message || "Raise dispute failed");
    }
  }

  async function onVoteDispute() {
    clearNotices();
    try {
      await voteOnDispute(selectedJob.contractJobId, Number(vote));
      const votes = await getDisputeVotes(selectedJob.contractJobId);

      if (votes.resolved) {
        const finalStatus = votes.payVotes > votes.refundVotes ? "completed" : "refunded";
        await updateJobStatus(selectedJob._id, finalStatus);
      }

      setStatusMessage(`Vote submitted. Pay:${votes.payVotes} Refund:${votes.refundVotes}`);
      await loadJobs();
    } catch (e) {
      setError(e.reason || e.message || "Vote failed");
    }
  }

  return (
    <section>
      <h2>Dashboard</h2>
      <p>Use this page for client, freelancer, and juror actions.</p>

      <div className="form">
        <label>
          Select Job
          <select value={selectedJobId} onChange={(e) => setSelectedJobId(e.target.value)}>
            <option value="">Choose a job</option>
            {jobs.map((job) => (
              <option key={job._id} value={job._id}>
                {job.title} | {job.status} | Contract #{job.contractJobId ?? "-"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedJob ? (
        <div className="card">
          <h3>{selectedJob.title}</h3>
          <p>{selectedJob.description}</p>
          <p className="field-row">
            <strong>Budget:</strong> <span>{selectedJob.budget} ETH</span>
          </p>
          <p className="field-row">
            <strong>Status:</strong> <span>{selectedJob.status}</span>
          </p>
          <p className="field-row field-column">
            <strong>Client:</strong>
            <span className="address-text">{selectedJob.clientAddress}</span>
          </p>
          <p className="field-row field-column">
            <strong>Freelancer:</strong>
            <span className="address-text">{selectedJob.selectedFreelancer || "Not selected"}</span>
          </p>
          <p className="field-row">
            <strong>On-chain Job ID:</strong> <span>{String(selectedJob.contractJobId ?? "Not created")}</span>
          </p>

          <h4>Applications</h4>
          {applications.length === 0 ? <p>No applications yet.</p> : null}
          {applications.map((app) => (
            <div className="inline-row" key={app._id}>
              <span className="address-text">{app.freelancerAddress}</span>
              <button onClick={() => onSelectFreelancer(app.freelancerAddress)}>Select Freelancer</button>
            </div>
          ))}

          <div className="action-grid">
            <button onClick={onDepositFunds}>Deposit Funds</button>
            <button onClick={onSubmitWork}>Submit Work</button>
            <button onClick={onApproveAndRelease}>Approve Work</button>
            <button onClick={onRaiseDispute}>Raise Dispute</button>
          </div>

          <label>
            Work Proof
            <input value={workProof} onChange={(e) => setWorkProof(e.target.value)} />
          </label>

          <div className="inline-row">
            <select value={vote} onChange={(e) => setVote(e.target.value)}>
              <option value={1}>1 - Pay Freelancer</option>
              <option value={2}>2 - Refund Client</option>
            </select>
            <button onClick={onVoteDispute}>Vote on Dispute</button>
          </div>
        </div>
      ) : null}

      {statusMessage ? <p className="success-text">{statusMessage}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </section>
  );
}

export default DashboardPage;
