import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { usd, num, monthClock, TYPE_LABELS, FORECAST_METHOD } from "./format.js";
import { Up, Down, Same } from "./icons.jsx";

/* ---------- Score bug: the month kept like a match clock ---------- */

export function ScoreBug({ costs }) {
  const clock = monthClock();
  const { monthToDate, forecast, lastMonth, forecastMethod } = costs;
  const change = lastMonth > 0 ? forecast / lastMonth - 1 : null;
  let note = "No spend last month to compare with";
  if (change !== null) {
    const pct = Math.abs(Math.round(change * 100));
    note = pct === 0 ? "Forecast level with last month" : `Forecast ${pct}% ${change > 0 ? "above" : "below"} last month`;
  }
  const over = change !== null && change > 0.1;

  return (
    <section className="bug" aria-label="This month so far">
      <div className="bug-clock">
        <span className="bug-label">Day</span>
        <span className="bug-figure">
          {clock.day}<span className="bug-of">/{clock.days}</span>
        </span>
      </div>
      <BugCell label="Spent" value={usd(monthToDate)} />
      <BugCell label="Forecast" value={usd(forecast)} title={FORECAST_METHOD[forecastMethod]} mark={forecastMethod === "linear" ? "est." : null} />
      <BugCell label="Last month" value={usd(lastMonth)} />
      <div className="bug-progress">
        <span className={`bug-note ${over ? "is-over" : ""}`}>{note}</span>
        <div
          className="bug-track"
          role="progressbar"
          aria-label="Month elapsed"
          aria-valuenow={Math.round(clock.fraction * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ width: `${clock.fraction * 100}%` }} />
        </div>
        <span className="bug-sub">{Math.round(clock.fraction * 100)}% of the month gone</span>
      </div>
    </section>
  );
}

function BugCell({ label, value, title, mark }) {
  return (
    <div className="bug-cell" title={title}>
      <span className="bug-label">
        {label}
        {mark && <em> {mark}</em>}
      </span>
      <span className="bug-figure">{value}</span>
    </div>
  );
}

/* ---------- Lead band: the single biggest saving ---------- */

export function LeadBand({ finding, total, count }) {
  if (!finding) return null;
  return (
    <section className="lead" aria-label="Biggest saving">
      <div className="lead-text">
        <h2>
          Biggest saving: {finding.name}
        </h2>
        <p className="lead-detail">{finding.recommendation} {finding.detail}</p>
        <p className="lead-meta">
          {TYPE_LABELS[finding.type] || finding.type} · {finding.region} · {finding.resourceId}
        </p>
      </div>
      <div className="lead-amount">
        <span className="lead-figure">{usd(finding.monthlySavings)}</span>
        <span className="lead-unit">per month</span>
        {count > 1 && <span className="lead-total">{usd(total)}/mo across all {count} findings</span>}
      </div>
    </section>
  );
}

/* ---------- League table of waste ---------- */

const MOVE = {
  up: { Icon: Up, label: "Moved up since your last visit", cls: "mv-up" },
  down: { Icon: Down, label: "Moved down since your last visit", cls: "mv-down" },
  same: { Icon: Same, label: "Same position as your last visit", cls: "mv-same" },
};

const COLUMNS = [
  { key: "rank", label: "#", cls: "c-rank" },
  { key: "name", label: "Resource", cls: "c-res" },
  { key: "type", label: "Why it is waste", cls: "c-why" },
  { key: "action", label: "Next action", sortable: false, cls: "c-act" },
  { key: "monthlySavings", label: "$ / month", align: "right", cls: "c-amt num" },
];

export function LeagueTable({ findings, compact = false }) {
  const [sort, setSort] = useState({ key: "rank", dir: 1 });
  const max = Math.max(...findings.map((f) => f.monthlySavings || 0), 0.01);

  const rows = useMemo(() => {
    const value = (f) => (sort.key === "type" ? TYPE_LABELS[f.type] : f[sort.key]);
    return [...findings].sort((a, b) => {
      const x = value(a) ?? -1;
      const y = value(b) ?? -1;
      return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
    });
  }, [findings, sort]);

  const tbody = useFlip(rows.map((r) => r.id).join("|"));

  const sortBy = (key) =>
    setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === "monthlySavings" ? -1 : 1 }));

  return (
    <div className="league-wrap">
      <table className={`league ${compact ? "is-compact" : ""}`}>
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={c.cls}
                aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
              >
                {c.sortable === false ? (
                  c.label
                ) : (
                  <button type="button" className="th-sort" onClick={() => sortBy(c.key)}>
                    {c.label}
                    {sort.key === c.key && (sort.dir === 1 ? <Up size={12} /> : <Down size={12} />)}
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={tbody}>
          {rows.map((f) => (
            <Row key={f.id} f={f} max={max} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ f, max }) {
  const move = MOVE[f.move];
  return (
    <tr data-flip={f.id}>
      <td className="c-rank">
        <span className="rank">{f.rank}</span>
        {f.move === "new" ? (
          <span className="mv-new">New</span>
        ) : (
          move && (
            <span className={`mv ${move.cls}`} title={move.label}>
              <move.Icon size={16} label={move.label} />
            </span>
          )
        )}
      </td>
      <td className="c-res">
        <span className="res-name">{f.name}</span>
        <span className="res-meta">
          <span className={`sev sev-${f.severity}`}>{f.severity}</span>
          <span className="res-id">{f.resourceId !== f.name ? f.resourceId : ""}</span>
          <span>{f.region}</span>
        </span>
        <span className="res-act">{f.recommendation}</span>
      </td>
      <td className="c-why">
        <span className="why-type">{TYPE_LABELS[f.type] || f.type}</span>
        <span className="why-detail">{f.detail}</span>
      </td>
      <td className="c-act">{f.recommendation}</td>
      <td className="c-amt num">
        <span className="amt">{f.monthlySavings == null ? "?" : num(f.monthlySavings)}</span>
        <span className="vbar" aria-hidden="true">
          <span style={{ width: `${((f.monthlySavings || 0) / max) * 100}%` }} />
        </span>
      </td>
    </tr>
  );
}

// FLIP: rows slide from their old position to their new one when the order changes.
function useFlip(orderKey) {
  const ref = useRef(null);
  const positions = useRef(new Map());
  useLayoutEffect(() => {
    const body = ref.current;
    if (!body) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map();
    body.querySelectorAll("tr[data-flip]").forEach((row) => {
      const top = row.getBoundingClientRect().top;
      next.set(row.dataset.flip, top);
      const before = positions.current.get(row.dataset.flip);
      if (!reduce && before !== undefined && before !== top) {
        row.animate(
          [{ transform: `translateY(${before - top}px)` }, { transform: "translateY(0)" }],
          { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        );
      }
    });
    positions.current = next;
  }, [orderKey]);
  return ref;
}

/* ---------- Spend charts ---------- */

export function MonthBars({ months, forecast }) {
  if (!months.length) return <p className="muted">No monthly data yet.</p>;
  const values = months.map((m, i) => (i === months.length - 1 ? Math.max(m.amount, forecast || 0) : m.amount));
  const max = Math.max(...values, 0.01);
  const fmt = (m) => new Date(`${m}-01T00:00:00`).toLocaleString("en-US", { month: "short" });
  return (
    <ol className="mbars" aria-label="Spend per month">
      {months.map((m, i) => {
        const current = i === months.length - 1;
        return (
          <li key={m.month}>
            <span className="mbar-val">{usd(m.amount)}</span>
            <span className="mbar-col">
              {current && forecast > m.amount && (
                <span className="mbar-fc" style={{ height: `${(forecast / max) * 100}%` }} title={`Forecast ${usd(forecast)}`} />
              )}
              <span className={`mbar ${current ? "is-now" : ""}`} style={{ height: `${(m.amount / max) * 100}%` }} />
            </span>
            <span className="mbar-lbl">{fmt(m.month)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function DailyBars({ daily }) {
  if (!daily.length) return <p className="muted">No daily data yet.</p>;
  const max = Math.max(...daily.map((d) => d.amount), 0.01);
  const peak = daily.reduce((a, b) => (b.amount > a.amount ? b : a), daily[0]);
  const total = daily.reduce((s, d) => s + d.amount, 0);
  return (
    <figure className="dbars-fig">
      <div className="dbars-plot">
        <div className="dbars-scale" aria-hidden="true">
          <span>{usd(max)}</span>
          <span>{usd(max / 2)}</span>
          <span>$0</span>
        </div>
        <div className="dbars" aria-hidden="true">
          {daily.map((d) => (
            <span key={d.date} className={d === peak && d.amount > 0 ? "is-peak" : undefined} style={{ height: `${Math.max((d.amount / max) * 100, 1)}%` }} title={`${d.date}: ${usd(d.amount)}`}>
              {d === peak && d.amount > 0 && <em>{usd(d.amount)}</em>}
            </span>
          ))}
        </div>
      </div>
      <figcaption>
        <span>{daily[0].date}</span>
        <span>{usd(total)} in {daily.length} days · highest {usd(peak.amount)} on {peak.date}</span>
        <span>{daily[daily.length - 1].date}</span>
      </figcaption>
      <details className="figures">
        <summary>Show daily figures</summary>
        <table className="svc">
          <thead>
            <tr><th scope="col">Day</th><th scope="col" className="num">Spend</th></tr>
          </thead>
          <tbody>
            {[...daily].reverse().map((d) => (
              <tr key={d.date}><td>{d.date}</td><td className="num">{usd(d.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function ServiceTable({ services }) {
  if (!services.length) return <p className="muted">No spend recorded this month yet.</p>;
  const total = services.reduce((s, x) => s + x.amount, 0) || 1;
  return (
    <table className="svc">
      <thead>
        <tr>
          <th scope="col">Service</th>
          <th scope="col" className="num">Share</th>
          <th scope="col" className="num">This month</th>
        </tr>
      </thead>
      <tbody>
        {services.map((s) => (
          <tr key={s.service}>
            <td>{s.service}</td>
            <td className="num svc-share">
              <span className="vbar" aria-hidden="true">
                <span style={{ width: `${(s.amount / total) * 100}%` }} />
              </span>
              {Math.round((s.amount / total) * 100)}%
            </td>
            <td className="num">{usd(s.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
