const money2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const usd = (n) => (n == null ? "–" : `$${money2.format(n)}`);
export const num = (n) => (n == null ? "–" : money2.format(n));

export function monthClock(now = new Date()) {
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return { day: now.getDate(), days, fraction: now.getDate() / days };
}

export function relativeTime(iso) {
  if (!iso) return "never";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

export const TYPE_LABELS = {
  "stopped-instance": "Stopped instance",
  "idle-instance": "Idle instance",
  "unattached-volume": "Unattached volume",
  "unused-elastic-ip": "Unused Elastic IP",
  "old-snapshot": "Old snapshot",
  "idle-load-balancer": "Idle load balancer",
  "idle-nat-gateway": "Idle NAT gateway",
  "idle-database": "Idle database",
};

export const FORECAST_METHOD = {
  "cost-explorer": "Cost Explorer forecast",
  linear: "Straight-line projection (not enough history for a Cost Explorer forecast yet)",
  actual: "Last day of the month: actual spend",
  unavailable: "Billing data unavailable on the last scan",
};

// Remember where each finding ranked last time this browser saw the table,
// so the league table can show movement since the previous visit.
const RANK_KEY = "costopt.ranks";

export function withMovement(findings) {
  const previous = JSON.parse(localStorage.getItem(RANK_KEY) || "null");
  const ranked = findings.map((f, i) => {
    const before = previous ? previous[f.id] : undefined;
    let move = "same";
    if (previous && before === undefined) move = "new";
    else if (before !== undefined && before > i) move = "up";
    else if (before !== undefined && before < i) move = "down";
    return { ...f, rank: i + 1, move };
  });
  localStorage.setItem(RANK_KEY, JSON.stringify(Object.fromEntries(findings.map((f, i) => [f.id, i]))));
  return ranked;
}
