// k6 load test: simulates many signed-in users opening the dashboard at once
// (for example the morning after a big billing spike).
//
// Run with Docker (no install needed), from the repository root:
//   docker run --rm -i -v "$PWD/loadtest:/scripts" \
//     -e SITE_URL=https://xxxx.execute-api.eu-north-1.amazonaws.com -e CLIENT_ID=... \
//     -e USERNAME=you@example.com -e PASSWORD=... \
//     grafana/k6 run --summary-export=/scripts/results/summary.json /scripts/results-day.js
import http from "k6/http";
import { check, sleep } from "k6";

const SITE = (__ENV.SITE_URL || "").replace(/\/$/, "");
const REGION = __ENV.REGION || "eu-north-1";

export const options = {
  scenarios: {
    spike: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: 20 },  // warm-up
        { duration: "1m", target: 30 },   // spike
        { duration: "2m", target: 30 },   // hold
        { duration: "30s", target: 0 },   // ramp down
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],    // under 1% errors
    http_req_duration: ["p(95)<800"],  // 95% of requests under 800 ms
  },
};

// Sign in once through Cognito and share the ID token with every virtual user.
export function setup() {
  const res = http.post(
    `https://cognito-idp.${REGION}.amazonaws.com/`,
    JSON.stringify({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: __ENV.CLIENT_ID,
      AuthParameters: { USERNAME: __ENV.USERNAME, PASSWORD: __ENV.PASSWORD },
    }),
    {
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
      },
    },
  );
  if (res.status !== 200) {
    throw new Error(`Cognito sign-in failed: ${res.status} ${res.body}`);
  }
  return { token: res.json("AuthenticationResult.IdToken") };
}

export default function (data) {
  const params = { headers: { Authorization: `Bearer ${data.token}` } };
  // The same calls the dashboard makes when a page loads
  const responses = http.batch([
    ["GET", `${SITE}/api/summary`, null, params],
    ["GET", `${SITE}/api/findings`, null, params],
    ["GET", `${SITE}/api/history`, null, params],
  ]);
  responses.forEach((r) => check(r, { "status 200": (x) => x.status === 200 }));
  sleep(1);
}
