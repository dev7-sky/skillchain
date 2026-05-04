import { useEffect, useState } from "react";
import { fetchJobs } from "../lib/api";

function HomePage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadJobs();
  }, []);

  async function loadJobs() {
    setLoading(true);
    setError("");
    try {
      const data = await fetchJobs();
      setJobs(data);
    } catch (e) {
      setError(e.message || "Failed to fetch jobs");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <h2>Job Marketplace</h2>
      <button onClick={loadJobs}>Refresh Jobs</button>

      {loading ? <p>Loading jobs...</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      <div className="card-grid">
        {jobs.map((job) => (
          <article key={job._id} className="card">
            <h3>{job.title}</h3>
            <p>{job.description}</p>
            <p className="field-row">
              <strong>Budget (ETH):</strong> <span>{job.budget}</span>
            </p>
            <p className="field-row">
              <strong>Status:</strong> <span>{job.status}</span>
            </p>
            <p className="field-row field-column">
              <strong>Client:</strong>
              <span className="address-text">{job.clientAddress}</span>
            </p>
            <p className="field-row field-column">
              <strong>Selected Freelancer:</strong>
              <span className="address-text">{job.selectedFreelancer || "Not selected"}</span>
            </p>
            <p className="field-row">
              <strong>Contract Job ID:</strong> <span>{job.contractJobId ?? "Not created"}</span>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default HomePage;
