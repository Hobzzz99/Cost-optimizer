// Sign-in with the Cognito hosted login page using the OAuth 2.0
// authorization-code flow with PKCE. No client secret lives in the browser.
const TOKEN_KEY = "costopt.tokens";
const VERIFIER_KEY = "costopt.pkce";

let config = null;

export async function loadConfig() {
  if (!config) {
    const res = await fetch("/config.json", { cache: "no-store" });
    if (!res.ok) throw new Error("config.json is missing: deploy the infrastructure first.");
    config = await res.json();
  }
  return config;
}

const redirectUri = () => `${window.location.origin}/`;

function base64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function challengeFor(verifier) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(digest);
}

export async function signIn() {
  const cfg = await loadConfig();
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem(VERIFIER_KEY, JSON.stringify({ verifier, state }));
  const params = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: redirectUri(),
    scope: "openid email profile",
    state,
    code_challenge_method: "S256",
    code_challenge: await challengeFor(verifier),
  });
  window.location.assign(`${cfg.cognitoDomain}/oauth2/authorize?${params}`);
}

export async function signOut() {
  const cfg = await loadConfig();
  sessionStorage.removeItem(TOKEN_KEY);
  const params = new URLSearchParams({ client_id: cfg.clientId, logout_uri: redirectUri() });
  window.location.assign(`${cfg.cognitoDomain}/logout?${params}`);
}

async function exchange(body) {
  const cfg = await loadConfig();
  const res = await fetch(`${cfg.cognitoDomain}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.clientId, ...body }),
  });
  if (!res.ok) throw new Error("Sign-in failed. Please try again.");
  const t = await res.json();
  const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "{}");
  const tokens = {
    idToken: t.id_token,
    refreshToken: t.refresh_token || saved.refreshToken,
    expiresAt: Date.now() + (t.expires_in - 60) * 1000,
  };
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
  return tokens;
}

// Called once on page load: finishes a redirect from Cognito if there is one.
export async function completeSignIn() {
  if (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") return;
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  if (!code) return;
  const saved = JSON.parse(sessionStorage.getItem(VERIFIER_KEY) || "{}");
  sessionStorage.removeItem(VERIFIER_KEY);
  window.history.replaceState({}, "", "/");
  if (!saved.verifier || url.searchParams.get("state") !== saved.state) {
    throw new Error("The sign-in link expired. Please sign in again.");
  }
  await exchange({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: saved.verifier });
}

export async function idToken() {
  if (import.meta.env.DEV && import.meta.env.VITE_MOCK === "1") return "preview";
  const tokens = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "null");
  if (!tokens) return null;
  if (Date.now() < tokens.expiresAt) return tokens.idToken;
  if (!tokens.refreshToken) return null;
  try {
    return (await exchange({ grant_type: "refresh_token", refresh_token: tokens.refreshToken })).idToken;
  } catch {
    sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }
}
