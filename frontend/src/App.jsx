import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api.js";
import { completeSignIn, idToken, signIn, signOut } from "./auth.js";
import { relativeTime, usd, num, withMovement, TYPE_LABELS } from "./format.js";
import { ScoreBug, LeadBand, LeagueTable, MonthBars, DailyBars, ServiceTable } from "./components.jsx";
import * as I from "./icons.jsx";

const VIEWS = [
  { id: "overview", label: "Overview", Icon: I.Overview },
  { id: "waste", label: "Waste table", Icon: I.Table },
  { id: "spend", label: "Spend history", Icon: I.Chart },
  { id: "tips", label: "Weekly tips", Icon: I.Mail },
];

export default function App() {
  const [phase, setPhase] = useState("boot"); // boot | signedOut | loading | ready | noScan | error
  const [error, setError] = useState("");
  const [view, setView] = useState(() => location.hash.slice(1) || "overview");
  const [me, setMe] = useState(null);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState(null);
  const [scanning, setScanning] = useState(false);
  const pollRef = useRef(null);

  const load = useCallback(async () => {
    const [who, summary, findings, history, tips] = await Promise.all([
      api.me(),
      api.summary().catch((e) => (e.status === 404 ? null : Promise.reject(e))),
      api.findings().catch((e) => (e.status === 404 ? null : Promise.reject(e))),
      api.history(),
      api.tips().catch((e) => (e.status === 404 ? { tips: [] } : Promise.reject(e))),
    ]);
    setMe(who);
    if (!summary) {
      setPhase("noScan");
      return null;
    }
    setData({
      ...summary,
      findings: withMovement(findings.findings),
      history: history.history,
      tips: tips.tips,
    });
    setPhase("ready");
    return summary.scannedAt;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await completeSignIn();
        if (!(await idToken())) return setPhase("signedOut");
        setPhase("loading");
        await load();
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return;
        setError(e.message);
        setPhase("error");
      }
    })();
    return () => clearInterval(pollRef.current);
  }, [load]);

  useEffect(() => {
    document.querySelector('.nav-link[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [view, phase]);

  useEffect(() => {
    const onHash = () => setView(location.hash.slice(1) || "overview");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  async function startScan() {
    setNotice(null);
    try {
      const res = await api.scan();
      setScanning(true);
      setNotice({ kind: "info", text: res.message });
      const before = data?.scannedAt;
      let tries = 0;
      clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        tries += 1;
        try {
          const at = await load();
          if ((at && at !== before) || tries >= 18) {
            clearInterval(pollRef.current);
            setScanning(false);
            setNotice(
              at && at !== before
                ? { kind: "ok", text: "Scan finished. The table is up to date." }
                : { kind: "warn", text: "The scan is taking longer than usual. Refresh in a minute." },
            );
          }
        } catch {
          /* keep polling */
        }
      }, 10000);
    } catch (e) {
      setNotice({ kind: e.status === 429 ? "warn" : "error", text: e.message });
    }
  }

  async function subscribe() {
    try {
      const res = await api.subscribe();
      setMe((m) => ({ ...m, weeklyEmail: res.weeklyEmail }));
      setNotice({ kind: "ok", text: res.message });
    } catch (e) {
      setNotice({ kind: "error", text: e.message });
    }
  }

  if (phase === "boot") return <Splash text="Loading" />;
  if (phase === "signedOut") return <SignIn />;
  if (phase === "error") return <Splash text={error} action={<button className="btn" onClick={() => location.reload()}>Try again</button>} />;

  const findings = data?.findings || [];

  return (
    <div className="shell">
      <aside className="rail">
        <a className="brand" href="#overview">
          Cloud Cost <span>Optimizer</span>
        </a>
        <nav aria-label="Main">
          {VIEWS.map(({ id, label, Icon }) => (
            <a key={id} href={`#${id}`} className="nav-link" aria-current={view === id ? "page" : undefined}>
              <Icon />
              {label}
              {id === "waste" && findings.length > 0 && <span className="nav-count">{findings.length}</span>}
            </a>
          ))}
        </nav>
        {me && (
          <div className="who">
            <span className="who-mail">{me.email}</span>
            <span className="who-role">{me.isAdmin ? "Admin" : "Viewer"}</span>
            <button className="btn-ghost" onClick={signOut}>
              <I.Exit size={16} /> Sign out
            </button>
          </div>
        )}
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>{VIEWS.find((v) => v.id === view)?.label}</h1>
            <p className="muted">
              {data
                ? `Last scan ${relativeTime(data.scannedAt)} · ${data.regions.join(", ")}`
                : "No scan yet"}
              {data?.errors?.length > 0 && (
                <span className="warn-inline" title={data.errors.join("\n")}>
                  <I.Alert size={14} /> {data.errors.length} check{data.errors.length > 1 ? "s" : ""} failed
                </span>
              )}
            </p>
          </div>
          {me?.isAdmin && (
            <button className="btn" onClick={startScan} disabled={scanning}>
              <I.Refresh size={16} />
              {scanning ? "Scanning…" : "Run scan"}
            </button>
          )}
        </header>

        {notice && (
          <div className={`notice notice-${notice.kind}`} role="status">
            {notice.kind === "ok" ? <I.Check size={16} /> : <I.Alert size={16} />}
            {notice.text}
            <button className="notice-x" onClick={() => setNotice(null)} aria-label="Dismiss">
              <I.Close size={16} />
            </button>
          </div>
        )}

        {phase === "loading" && <Skeleton />}
        {phase === "noScan" && <NoScan isAdmin={me?.isAdmin} onScan={startScan} scanning={scanning} />}
        {phase === "ready" && data && (
          <>
            {view === "overview" && <Overview data={data} findings={findings} />}
            {view === "waste" && <Waste findings={findings} />}
            {view === "spend" && <Spend data={data} />}
            {view === "tips" && <Tips data={data} me={me} onSubscribe={subscribe} />}
          </>
        )}
      </main>
    </div>
  );
}

function Overview({ data, findings }) {
  return (
    <>
      <ScoreBug costs={data.costs} />
      <LeadBand finding={findings[0]} total={data.summary.potentialSavings} count={findings.length} />
      <section className="block">
        <div className="block-head">
          <h2>Waste table</h2>
          {findings.length > 5 && <a href="#waste">All {findings.length} findings</a>}
        </div>
        {findings.length ? <LeagueTable findings={findings.slice(0, 5)} compact /> : <CleanSheet />}
      </section>
    </>
  );
}

function Waste({ findings }) {
  const [type, setType] = useState("all");
  const [severity, setSeverity] = useState("all");
  if (!findings.length) return <CleanSheet />;
  const types = [...new Set(findings.map((f) => f.type))];
  const shown = findings.filter((f) => (type === "all" || f.type === type) && (severity === "all" || f.severity === severity));
  const total = shown.reduce((s, f) => s + (f.monthlySavings || 0), 0);
  return (
    <section className="block">
      <div className="filters">
        <label>
          Type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>{TYPE_LABELS[t] || t}</option>
            ))}
          </select>
        </label>
        <label>
          Severity
          <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="all">All</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <p className="filters-sum">
          {shown.length} of {findings.length} · <strong>{usd(total)}</strong> a month
        </p>
      </div>
      {shown.length ? (
        <LeagueTable findings={shown} />
      ) : (
        <p className="empty-filter">
          Nothing matches these filters.{" "}
          <button className="link" onClick={() => { setType("all"); setSeverity("all"); }}>Clear filters</button>
        </p>
      )}
      <p className="footnote">Savings are estimates from AWS on-demand list prices (us-east-1 rates; other regions differ slightly). Cost Explorer stays the source of truth for what you were billed.</p>
    </section>
  );
}

function Spend({ data }) {
  const { costs, history } = data;
  return (
    <>
      <ScoreBug costs={costs} />
      <div className="grid-2">
        <section className="block">
          <h2>Last six months</h2>
          <MonthBars months={costs.months} forecast={costs.forecast} />
          <p className="legend"><span className="key key-now" /> This month so far <span className="key key-fc" /> Forecast</p>
        </section>
        <section className="block">
          <h2>Last 30 days</h2>
          <DailyBars daily={costs.daily} />
        </section>
      </div>
      <section className="block">
        <h2>This month by service</h2>
        <ServiceTable services={costs.byService} />
      </section>
      {history.length > 1 && (
        <section className="block">
          <h2>Scan history</h2>
          <table className="svc">
            <thead>
              <tr>
                <th scope="col">Scan</th>
                <th scope="col" className="num">Spent</th>
                <th scope="col" className="num">Forecast</th>
                <th scope="col" className="num">Findings</th>
                <th scope="col" className="num">Possible savings</th>
              </tr>
            </thead>
            <tbody>
              {[...history].reverse().slice(0, 10).map((h) => (
                <tr key={h.scannedAt}>
                  <td>{new Date(h.scannedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td className="num">{usd(h.monthToDate)}</td>
                  <td className="num">{usd(h.forecast)}</td>
                  <td className="num">{h.findingCount}</td>
                  <td className="num">{usd(h.potentialSavings)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

function Tips({ data, me, onSubscribe }) {
  const status = me?.weeklyEmail || "none";
  const withValue = data.tips.filter((t) => t.monthlySavings).sort((a, b) => b.monthlySavings - a.monthlySavings);
  const advice = data.tips.filter((t) => !t.monthlySavings);
  const total = withValue.reduce((sum, t) => sum + t.monthlySavings, 0);
  return (
    <>
      <section className="subscribe" aria-label="Weekly email">
        <div>
          <h2>Weekly email</h2>
          <p>Every Sunday at 09:00 Cairo time: the forecast, the waste table total and these tips.</p>
        </div>
        {status === "subscribed" && <p className="state-ok"><I.Check size={16} /> {me.email} gets the weekly email.</p>}
        {status === "pending" && <p className="state-warn"><I.Alert size={16} /> Confirm the AWS email sent to {me.email}, then refresh.</p>}
        {status === "none" && (
          <button className="btn btn-dark" onClick={onSubscribe}>
            <I.Mail size={16} /> Email me every week
          </button>
        )}
      </section>
      {withValue.length > 0 && (
        <section className="block">
          <div className="block-head">
            <h2>Actions with a dollar value</h2>
            <p className="tips-total"><strong>{usd(total)}</strong> a month from these {withValue.length} actions</p>
          </div>
          <ul className="tips">
            {withValue.map((t) => (
              <li key={t.text}>
                <span>{t.text}</span>
                <span className="tip-amt">{num(t.monthlySavings)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="block">
        <h2>Good habits for this account</h2>
        <ul className="tips tips-advice">
          {advice.map((t) => (
            <li key={t.text}>
              <span>{t.text}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function CleanSheet() {
  return (
    <div className="clean">
      <I.Check size={28} />
      <div>
        <h3>Clean sheet: no idle resources found</h3>
        <p>Every check passed in the scanned regions. The next scan runs automatically every morning at 08:00 Cairo time.</p>
      </div>
    </div>
  );
}

function NoScan({ isAdmin, onScan, scanning }) {
  return (
    <div className="first">
      <h2>No scan yet</h2>
      <p>
        The optimizer reads your billing data and checks every region for idle resources. It runs every morning at 08:00
        Cairo time{isAdmin ? ", or you can start the first one now. It takes about a minute." : ". Ask an admin to run the first scan."}
      </p>
      {isAdmin && (
        <button className="btn" onClick={onScan} disabled={scanning}>
          <I.Refresh size={16} /> {scanning ? "Scanning…" : "Run the first scan"}
        </button>
      )}
    </div>
  );
}

function SignIn() {
  return (
    <div className="signin">
      <div className="signin-card">
        <p className="brand brand-dark">Cloud Cost <span>Optimizer</span></p>
        <h1>Know what your AWS account will cost this month, and what to switch off.</h1>
        <p className="muted">Sign in with the account your admin created for you.</p>
        <button className="btn btn-lg" onClick={signIn}>Sign in</button>
      </div>
    </div>
  );
}

function Splash({ text, action }) {
  return (
    <div className="splash" role="status">
      <p>{text}</p>
      {action}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="skeleton" aria-label="Loading" role="status">
      <span className="sk sk-bug" />
      <span className="sk sk-band" />
      <span className="sk sk-table" />
    </div>
  );
}
