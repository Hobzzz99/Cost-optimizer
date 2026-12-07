import { idToken, clearSession } from "./auth.js";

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
    window.location.replace("/");
    throw new ApiError(401, "Please sign in again.");
  }
  const send = () => fetch(`/api${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
  let res = await send();
  // 503 = Lambda briefly throttled at its concurrency limit: retry once after a short, jittered pause.
  if (res.status === 503) {
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 500));
    res = await send();
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) {
    clearSession();
    window.location.replace("/");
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
