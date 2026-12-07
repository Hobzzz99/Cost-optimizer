import { idToken, signIn } from "./auth.js";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(method, path) {
  if (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") return mock(method, path);
  const token = await idToken();
  if (!token) {
    await signIn();
    throw new ApiError(401, "Signing in…");
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) {
    await signIn();
  }
  if (!res.ok) throw new ApiError(res.status, body.message || `Request failed (${res.status})`);
  return body;
}

export const api = {
  me: () => call("GET", "/me"),
  summary: () => call("GET", "/summary"),
  findings: () => call("GET", "/findings"),
  history: () => call("GET", "/history"),
  tips: () => call("GET", "/tips"),
  scan: () => call("POST", "/scan"),
  subscribe: () => call("POST", "/subscribe"),
};

async function mock(method, path) {
  const { MOCK } = await import("./mock.js");
  if (method === "POST") return { message: "Preview mode: nothing was sent.", weeklyEmail: "pending" };
  const key = path.slice(1);
  return key === "history" ? { history: MOCK.history } : key === "findings" ? { findings: MOCK.findings }
    : key === "tips" ? { tips: MOCK.tips } : MOCK[key];
}
