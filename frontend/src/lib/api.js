import axios from "axios";

const baseURL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000/api";

export const api = axios.create({ baseURL });

export async function fetchJobs() {
  const { data } = await api.get("/jobs");
  return data;
}

export async function createJob(payload) {
  const { data } = await api.post("/job", payload);
  return data;
}

export async function applyToJob(payload) {
  const { data } = await api.post("/apply", payload);
  return data;
}

export async function selectFreelancer(payload) {
  const { data } = await api.post("/selectFreelancer", payload);
  return data;
}

export async function fetchApplications(jobId) {
  const { data } = await api.get(`/applications/${jobId}`);
  return data;
}

export async function updateJobStatus(id, status) {
  const { data } = await api.patch(`/jobs/${id}/status`, { status });
  return data;
}

export async function createDispute(payload) {
  const { data } = await api.post("/dispute", payload);
  return data;
}
