import { useState } from "react";
import { signIn, setNewPassword, sendMfaCode, forgotPassword, confirmForgotPassword } from "./auth.js";
import { monthClock } from "./format.js";
import * as I from "./icons.jsx";

const CHECKS = [
  ["Idle EC2 instances", "under 5% CPU for a week"],
  ["Stopped instances", "disks still billed"],
  ["Unattached EBS volumes", "paid for, used by nothing"],
  ["Unused Elastic IPs", "$3.65 a month each"],
  ["Old snapshots", "older than 90 days"],
  ["Idle load balancers", "no healthy targets"],
  ["Idle NAT gateways and databases", "no traffic, no connections"],
];

export default function SignIn({ onDone }) {
  const clock = monthClock();
  return (
    <div className="auth">
      <aside className="auth-brand" aria-label="About Cloud Cost Optimizer">
        <p className="brand">
          Cloud Cost <span>Optimizer</span>
        </p>
        <div className="auth-pitch">
          <h1>
            Know this month’s AWS bill <em>before it arrives.</em>
          </h1>
          <p>
            Every morning it reads your billing data, ranks idle resources by what they cost you, and every Sunday it
            emails you what to switch off.
          </p>
        </div>

        <div className="auth-bug" aria-hidden="true">
          <span className="auth-bug-clock">
            <small>Day</small>
            <b>
              {clock.day}
              <i>/{clock.days}</i>
            </b>
          </span>
          <span className="auth-bug-cell">
            <small>Daily scan</small>08:00
          </span>
          <span className="auth-bug-cell">
            <small>Weekly tips</small>Sun
          </span>
          <span className="auth-bug-cell">
            <small>Region</small>eu-north-1
          </span>
        </div>

        <table className="auth-checks">
          <caption>What every scan checks</caption>
          <tbody>
            {CHECKS.map(([what, why]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </aside>

      <main className="auth-main">
        <AuthForm onDone={onDone} />
        <p className="auth-secure">
          <I.Lock size={14} /> Encrypted connection · Amazon Cognito
        </p>
      </main>
    </div>
  );
}

function AuthForm({ onDone }) {
  const [step, setStep] = useState({ name: "signin" });
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function advance(result) {
    if (result.done) return onDone();
    if (result.challenge === "NEW_PASSWORD_REQUIRED") return setStep({ name: "newPassword", ...result });
    if (result.challenge === "SOFTWARE_TOKEN_MFA") return setStep({ name: "mfa", ...result });
    throw new Error("This sign-in step is not supported here. Ask your admin.");
  }

  const submit = (e, fn) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(() => fn(form));
  };

  if (step.name === "newPassword") {
    return (
      <form className="auth-form" onSubmit={(e) => submit(e, async (f) => {
        if (f.get("password") !== f.get("confirm")) throw new Error("The two passwords do not match.");
        advance(await setNewPassword(step, f.get("password")));
      })}>
        <h2>Choose your password</h2>
        <p className="auth-sub">You signed in with a temporary password. Pick a new one to finish.</p>
        <PasswordField name="password" label="New password" autoComplete="new-password" hint="At least 10 characters, with upper and lower case letters and a number." />
        <PasswordField name="confirm" label="Repeat new password" autoComplete="new-password" />
        <Feedback error={error} />
        <button className="btn auth-submit" disabled={busy}>{busy ? "Saving…" : "Save and sign in"}</button>
      </form>
    );
  }

  if (step.name === "mfa") {
    return (
      <form className="auth-form" onSubmit={(e) => submit(e, async (f) => advance(await sendMfaCode(step, f.get("code").trim())))}>
        <h2>Two-step check</h2>
        <p className="auth-sub">Enter the 6-digit code from your authenticator app.</p>
        <Field name="code" label="Code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="123456" />
        <Feedback error={error} />
        <button className="btn auth-submit" disabled={busy}>{busy ? "Checking…" : "Verify"}</button>
        <BackLink onClick={() => { setStep({ name: "signin" }); setError(""); }} />
      </form>
    );
  }

  if (step.name === "forgot") {
    return (
      <form className="auth-form" onSubmit={(e) => submit(e, async (f) => {
        const address = f.get("email").trim();
        await forgotPassword(address);
        setEmail(address);
        setInfo(`If ${address} has an account, a reset code is on its way.`);
        setStep({ name: "reset" });
      })}>
        <h2>Reset your password</h2>
        <p className="auth-sub">We will email you a code to set a new password.</p>
        <Field name="email" type="email" label="Email" autoComplete="email" defaultValue={email} placeholder="you@example.com" />
        <Feedback error={error} />
        <button className="btn auth-submit" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
        <BackLink onClick={() => { setStep({ name: "signin" }); setError(""); }} />
      </form>
    );
  }

  if (step.name === "reset") {
    return (
      <form className="auth-form" onSubmit={(e) => submit(e, async (f) => {
        await confirmForgotPassword(email, f.get("code").trim(), f.get("password"));
        setInfo("Password changed. Sign in with your new password.");
        setStep({ name: "signin" });
      })}>
        <h2>Enter the code</h2>
        <Feedback info={info} />
        <Field name="code" label="Code from the email" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" />
        <PasswordField name="password" label="New password" autoComplete="new-password" hint="At least 10 characters, with upper and lower case letters and a number." />
        <Feedback error={error} />
        <button className="btn auth-submit" disabled={busy}>{busy ? "Saving…" : "Set new password"}</button>
        <BackLink onClick={() => { setStep({ name: "signin" }); setError(""); setInfo(""); }} />
      </form>
    );
  }

  return (
    <form className="auth-form" onSubmit={(e) => submit(e, async (f) => {
      const address = f.get("email").trim();
      setEmail(address);
      advance(await signIn(address, f.get("password")));
    })}>
      <h2>Welcome back</h2>
      <p className="auth-sub">Sign in to see this month’s spend and what to switch off.</p>
      <Feedback info={info} />
      <Field name="email" type="email" label="Email" autoComplete="username" defaultValue={email} placeholder="you@example.com" />
      <PasswordField
        name="password"
        label="Password"
        autoComplete="current-password"
        extra={<button type="button" className="link" onClick={() => { setStep({ name: "forgot" }); setError(""); setInfo(""); }}>Forgot password?</button>}
      />
      <Feedback error={error} />
      <button className="btn auth-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <p className="auth-note">No account? Accounts are created by your team’s admin, and the first password arrives by email.</p>
    </form>
  );
}

function Field({ label, name, hint, extra, ...input }) {
  return (
    <label className="field">
      <span className="field-head">
        {label}
        {extra}
      </span>
      <input name={name} required {...input} />
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function PasswordField({ label, name, hint, extra, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <span className="field-head">
        <label htmlFor={`f-${name}`}>{label}</label>
        {extra}
      </span>
      <span className="field-pass">
        <input id={`f-${name}`} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required minLength={8} />
        <button type="button" className="field-show" onClick={() => setShow((s) => !s)} aria-pressed={show}>
          {show ? "Hide" : "Show"}
        </button>
      </span>
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

function Feedback({ error, info }) {
  if (error) return <p className="auth-msg auth-err" role="alert"><I.Alert size={16} /> {error}</p>;
  if (info) return <p className="auth-msg auth-info" role="status"><I.Check size={16} /> {info}</p>;
  return null;
}

function BackLink({ onClick }) {
  return <button type="button" className="link auth-back" onClick={onClick}>Back to sign in</button>;
}
