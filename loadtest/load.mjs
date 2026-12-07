// Load test without extra installs (Node 18+). Same scenario as results-day.js:
// signed-in users opening the dashboard (summary + findings + history) at once.
//
//   SITE_URL=https://<id>.execute-api.eu-north-1.amazonaws.com \
//   CLIENT_ID=<user pool client id> LT_USER=<email> LT_PASSWORD=<password> \
//   node loadtest/load.mjs
//
// Stages: 30 s ramp to 10 users, 60 s ramp to 30, hold 30 for 2 min, 30 s down.
// Writes loadtest/results/summary.json and a per-10-second CSV for the report.
import { mkdirSync, writeFileSync } from "node:fs";

const SITE = (process.env.SITE_URL || "").replace(/\/$/, "");
const REGION = process.env.REGION || "eu-north-1";
const STAGES = [
  { seconds: 30, users: 10 },
  { seconds: 60, users: 30 },
  { seconds: 120, users: 30 },
  { seconds: 30, users: 0 },
];

async function token() {
  const res = await fetch(`https://cognito-idp.${REGION}.amazonaws.com/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
    },
    body: JSON.stringify({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: process.env.CLIENT_ID,
      AuthParameters: { USERNAME: process.env.LT_USER, PASSWORD: process.env.LT_PASSWORD },
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Cognito sign-in failed: ${body.message}`);
  return body.AuthenticationResult.IdToken;
}

const results = []; // { t, ms, status }
const started = Date.now();
const totalSeconds = STAGES.reduce((s, x) => s + x.seconds, 0);

function targetUsers(elapsed) {
  let from = 0, t = 0;
  for (const st of STAGES) {
    if (elapsed < t + st.seconds) return Math.round(from + ((elapsed - t) / st.seconds) * (st.users - from));
    t += st.seconds;
    from = st.users;
  }
  return 0;
}

async function user(id, jwt, alive) {
  const headers = { Authorization: `Bearer ${jwt}` };
  while (alive()) {
    await Promise.all(["summary", "findings", "history"].map(async (path) => {
      const t0 = performance.now();
      let status = 0;
      try {
        const r = await fetch(`${SITE}/api/${path}`, { headers });
        status = r.status;
        await r.arrayBuffer();
      } catch {
        status = -1;
      }
      results.push({ t: (Date.now() - started) / 1000, ms: performance.now() - t0, status });
    }));
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

async function main() {
  if (!SITE) throw new Error("Set SITE_URL");
  const jwt = await token();
  console.log(`Signed in. Running ${totalSeconds}s against ${SITE}`);
  const users = []; // { stop }
  const timer = setInterval(() => {
    const elapsed = (Date.now() - started) / 1000;
    const want = targetUsers(elapsed);
    while (users.length < want) {
      const u = { on: true };
      u.done = user(users.length, jwt, () => u.on);
      users.push(u);
    }
    while (users.length > want) users.pop().on = false;
    const recent = results.filter((r) => r.t > elapsed - 10);
    process.stdout.write(`\r${Math.round(elapsed)}s  users ${String(want).padStart(2)}  req/s ${(recent.length / 10).toFixed(1).padStart(5)}  p95 ${Math.round(pct(recent.map((r) => r.ms), 95))} ms   `);
  }, 1000);
  await new Promise((r) => setTimeout(r, totalSeconds * 1000));
  clearInterval(timer);
  users.forEach((u) => (u.on = false));
  await new Promise((r) => setTimeout(r, 3000));

  const ok = results.filter((r) => r.status === 200);
  const summary = {
    site: SITE,
    durationSeconds: totalSeconds,
    peakUsers: Math.max(...STAGES.map((s) => s.users)),
    requests: results.length,
    failed: results.length - ok.length,
    errorRate: +((results.length - ok.length) / results.length).toFixed(4),
    avgRps: +(results.length / totalSeconds).toFixed(1),
    latencyMs: {
      p50: Math.round(pct(ok.map((r) => r.ms), 50)),
      p95: Math.round(pct(ok.map((r) => r.ms), 95)),
      p99: Math.round(pct(ok.map((r) => r.ms), 99)),
      max: Math.round(Math.max(...ok.map((r) => r.ms))),
    },
    statusCounts: results.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {}),
  };
  mkdirSync("loadtest/results", { recursive: true });
  writeFileSync("loadtest/results/summary.json", JSON.stringify(summary, null, 2));
  const rows = ["second,requests,p95_ms,errors"];
  for (let s = 0; s < totalSeconds; s += 10) {
    const win = results.filter((r) => r.t >= s && r.t < s + 10);
    rows.push(`${s},${win.length},${Math.round(pct(win.map((r) => r.ms), 95))},${win.filter((r) => r.status !== 200).length}`);
  }
  writeFileSync("loadtest/results/timeline.csv", rows.join("\n"));
  console.log("\n" + JSON.stringify(summary, null, 2));
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
