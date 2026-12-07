// Local preview data, used only by `npm run dev` with VITE_MOCK=1.
// It is never part of a production build (see api.js). Clearly synthetic.
const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const daily = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(today); d.setDate(d.getDate() - 30 + i);
  return { date: iso(d), amount: +(0.18 + (i % 7 === 3 ? 0.6 : 0) + (i > 24 ? 0.35 : 0) + (i % 3) * 0.04).toFixed(2) };
});
const f = (type, id, name, detail, savings, rec, severity) => ({ id: `${type}:us-east-1:${id}`, type, region: "us-east-1", resourceId: id, name, detail, monthlySavings: savings, recommendation: rec, severity });

export const MOCK = {
  me: { email: "owner@example.com", groups: ["admins"], isAdmin: true, weeklyEmail: "none" },
  summary: {
    scannedAt: new Date(Date.now() - 3 * 3600e3).toISOString(),
    regions: ["us-east-1"],
    costs: { currency: "USD", monthToDate: 2.14, forecast: 9.48, forecastMethod: "linear", lastMonth: 6.02,
      months: [["2026-07", 0.4], ["2026-08", 1.9], ["2026-09", 3.2], ["2026-10", 4.75], ["2026-11", 6.02], ["2026-12", 2.14]].map(([month, amount]) => ({ month, amount })),
      daily,
      byService: [["Amazon Virtual Private Cloud", 0.92], ["Amazon Elastic Compute Cloud - Compute", 0.61], ["EC2 - Other", 0.33], ["AWS Cost Explorer", 0.18], ["Amazon Simple Storage Service", 0.1]].map(([service, amount]) => ({ service, amount })) },
    summary: { findingCount: 4, potentialSavings: 19.55, byType: {} },
    errors: [],
  },
  findings: [
    f("idle-instance", "i-0b7e21c9f40a", "lab-web-server", "t3.small averaged 1.2% CPU or less every day for 7 days.", 15.18, "Stop it outside working hours, downsize it (for example to a t4g type) or terminate it.", "medium"),
    f("unused-elastic-ip", "eipalloc-04c1", "52.4.19.7", "Elastic IP 52.4.19.7 is not associated with anything.", 3.65, "Release the address if no service needs it.", "medium"),
    f("stopped-instance", "i-07f3d2a1", "costopt-demo-forgotten-server", "t3.micro is stopped but its 1 EBS volume(s) are still billed.", 0.64, "If it is no longer needed, create an AMI or snapshot and terminate the instance.", "low"),
    f("unattached-volume", "vol-0c2e9b", "costopt-demo-orphan-volume", "1 GB gp3 volume is not attached to any instance.", 0.08, "Snapshot it if the data matters, then delete the volume.", "low"),
  ],
  history: [],
  tips: [
    { text: "Your forecast ($9.48) is 57% above last month ($6.02): check the daily chart for the day the spend jumped.", monthlySavings: null },
    { text: "Stop it outside working hours, downsize it (for example to a t4g type) or terminate it to save about $15.18/month (lab-web-server, us-east-1).", monthlySavings: 15.18 },
    { text: "Release the address if no service needs it to save about $3.65/month (52.4.19.7, us-east-1).", monthlySavings: 3.65 },
    { text: "If it is no longer needed, create an AMI or snapshot and terminate the instance to save about $0.64/month (costopt-demo-forgotten-server, us-east-1).", monthlySavings: 0.64 },
    { text: "VPC charges are often public IPv4 addresses and NAT gateways: release unused IPs and use gateway endpoints for S3 and DynamoDB traffic.", monthlySavings: null },
    { text: "Keep an AWS Budget with an email alert so surprises are caught within a day.", monthlySavings: null },
  ],
};
