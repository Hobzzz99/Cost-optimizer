// Sign-in against Amazon Cognito user pools, called directly from the browser
// over HTTPS (no SDK). The app client is public: no secret lives in the page.
//
// Flows: USER_PASSWORD_AUTH, NEW_PASSWORD_REQUIRED (first sign-in with the
// emailed temporary password), SOFTWARE_TOKEN_MFA (optional TOTP),
// ForgotPassword / ConfirmForgotPassword, REFRESH_TOKEN_AUTH and RevokeToken.
const TOKEN_KEY = "costopt.tokens";
const PREVIEW = import.meta.env.DEV && import.meta.env.VITE_MOCK === "1";

let config = null;

export async function loadConfig() {
  if (PREVIEW) return { region: "eu-north-1", clientId: "preview" };
  if (!config) {
    const res = await fetch("/config.json", { cache: "no-store" });
    if (!res.ok) throw new Error("config.json is missing: deploy the infrastructure first.");
    config = await res.json();
  }
  return config;
}

export class AuthError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const FRIENDLY = {
  NotAuthorizedException: "Wrong email or password.",
  UserNotFoundException: "Wrong email or password.",
  PasswordResetRequiredException: "Your password must be reset. Use “Forgot password”.",
  UserNotConfirmedException: "This account is not confirmed yet. Ask your admin.",
  InvalidPasswordException: "That password is too weak: use at least 10 characters with upper and lower case letters and a number.",
  CodeMismatchException: "That code is not right. Check the latest email or authenticator code.",
  ExpiredCodeException: "That code has expired. Ask for a new one.",
  LimitExceededException: "Too many attempts. Wait a few minutes and try again.",
  TooManyRequestsException: "Too many attempts. Wait a few minutes and try again.",
};

async function cognito(action, body) {
  const cfg = await loadConfig();
  const res = await fetch(`https://cognito-idp.${cfg.region}.amazonaws.com/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify({ ClientId: cfg.clientId, ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = (data.__type || "").split("#").pop();
    throw new AuthError(code, FRIENDLY[code] || data.message || "Sign-in failed. Please try again.");
  }
  return data;
}

function save(result) {
  const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "{}");
  const tokens = {
    idToken: result.IdToken,
    refreshToken: result.RefreshToken || saved.refreshToken,
    expiresAt: Date.now() + (result.ExpiresIn - 60) * 1000,
  };
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

// Returns { done: true } or { challenge, session, email } for the next step.
function next(data, email) {
  if (data.AuthenticationResult) {
    save(data.AuthenticationResult);
    return { done: true };
  }
  return { challenge: data.ChallengeName, session: data.Session, email };
}

export async function signIn(email, password) {
  if (PREVIEW) {
    sessionStorage.setItem("costopt.preview", "1");
    return { done: true };
  }
  const data = await cognito("InitiateAuth", {
    AuthFlow: "USER_PASSWORD_AUTH",
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  return next(data, email);
}

export async function setNewPassword(step, newPassword) {
  const data = await cognito("RespondToAuthChallenge", {
    ChallengeName: "NEW_PASSWORD_REQUIRED",
    Session: step.session,
    ChallengeResponses: { USERNAME: step.email, NEW_PASSWORD: newPassword },
  });
  return next(data, step.email);
}

export async function sendMfaCode(step, code) {
  const data = await cognito("RespondToAuthChallenge", {
    ChallengeName: "SOFTWARE_TOKEN_MFA",
    Session: step.session,
    ChallengeResponses: { USERNAME: step.email, SOFTWARE_TOKEN_MFA_CODE: code },
  });
  return next(data, step.email);
}

export const forgotPassword = (email) => cognito("ForgotPassword", { Username: email });

export const confirmForgotPassword = (email, code, password) =>
  cognito("ConfirmForgotPassword", { Username: email, ConfirmationCode: code, Password: password });

export async function signOut() {
  const tokens = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "null");
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem("costopt.preview");
  if (tokens?.refreshToken && !PREVIEW) {
    await cognito("RevokeToken", { Token: tokens.refreshToken }).catch(() => {});
  }
  window.location.replace("/");
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function idToken() {
  if (PREVIEW) return sessionStorage.getItem("costopt.preview") ? "preview" : null;
  const tokens = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "null");
  if (!tokens) return null;
  if (Date.now() < tokens.expiresAt) return tokens.idToken;
  if (!tokens.refreshToken) return null;
  try {
    const data = await cognito("InitiateAuth", {
      AuthFlow: "REFRESH_TOKEN_AUTH",
      AuthParameters: { REFRESH_TOKEN: tokens.refreshToken },
    });
    save(data.AuthenticationResult);
    return data.AuthenticationResult.IdToken;
  } catch {
    clearSession();
    return null;
  }
}
