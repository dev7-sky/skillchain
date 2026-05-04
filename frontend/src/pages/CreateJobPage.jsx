import { useState } from "react";
import { createJob } from "../lib/api";

function CreateJobPage() {
  const [form, setForm] = useState({ title: "", description: "", budget: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const walletAddress = localStorage.getItem("walletAddress") || "";

  const onChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!walletAddress) {
      setError("Connect client wallet first");
      return;
    }

    try {
      await createJob({
        title: form.title,
        description: form.description,
        budget: Number(form.budget),
        clientAddress: walletAddress
      });
      setMessage("Job created successfully");
      setForm({ title: "", description: "", budget: "" });
    } catch (e2) {
      setError(e2.response?.data?.message || e2.message || "Failed to create job");
    }
  };

  return (
    <section>
      <h2>Create Job</h2>
      <form className="form" onSubmit={onSubmit}>
        <label>
          Title
          <input name="title" value={form.title} onChange={onChange} required />
        </label>

        <label>
          Description
          <textarea name="description" value={form.description} onChange={onChange} required />
        </label>

        <label>
          Budget (ETH)
          <input name="budget" type="number" step="0.0001" value={form.budget} onChange={onChange} required />
        </label>

        <button type="submit">Create Job</button>
      </form>

      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </section>
  );
}

export default CreateJobPage;
