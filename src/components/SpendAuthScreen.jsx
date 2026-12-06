import { useEffect, useLayoutEffect, useRef } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { setChrome } from "../chrome.js";
import "./SpendAuthScreen.css";

function EyeIcon({ visible }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.5 0 9.5 7 9.5 7a15 15 0 0 1-3.2 3.8" />
          <path d="M6.2 6.2A15 15 0 0 0 2.5 12s4 7 9.5 7a10.7 10.7 0 0 0 3.5-.6" />
        </>
      ) : (
        <>
          <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function WalletDoodle() {
  return (
    <svg
      className="spend-auth-doodle"
      viewBox="0 0 342 168"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M150 8V18M128 14L133 22M172 14L167 22"
        stroke="var(--doodle-accent)"
        strokeWidth="2.5"
      />
      <circle cx="150" cy="60" r="28" fill="var(--lime)" />
      <circle
        cx="150"
        cy="60"
        r="19"
        stroke="#0B0C10"
        strokeWidth="2"
        strokeDasharray="2 5"
      />
      <path
        d="M142 68L158 52M148 52H158V62"
        stroke="#0B0C10"
        strokeWidth="3"
      />
      <path
        d="M90 77Q150 71 212 77Q230 79 231 98L231 136Q230 155 212 156L90 156Q71 155 70 136L70 98Q71 79 90 77Z"
        fill="var(--bg)"
        stroke="var(--doodle-wallet-stroke)"
        strokeWidth="2.5"
      />
      <path
        d="M231 104H244Q258 104 258 118Q258 132 244 132H231"
        fill="var(--bg)"
        stroke="var(--doodle-wallet-stroke)"
        strokeWidth="2.5"
      />
      <circle cx="244" cy="118" r="3.5" fill="var(--doodle-accent)" />
      <path
        d="M88 141H206"
        stroke="var(--doodle-stitch)"
        strokeWidth="2"
        strokeDasharray="3 6"
        opacity=".65"
      />
      <path
        d="M268 96C278 96 280 82 290 80C300 78 300 66 310 64M300 62L311 63L309 74"
        stroke="var(--doodle-accent)"
        strokeWidth="2.5"
      />
      <path
        d="M52 32V48M44 40H60M292 128V142M285 135H299"
        stroke="var(--doodle-accent)"
        strokeWidth="2.5"
      />
      <circle cx="96" cy="26" r="3" fill="var(--doodle-dot)" />
      <circle
        cx="40"
        cy="124"
        r="3.5"
        stroke="var(--doodle-accent)"
        strokeWidth="2"
      />
      <path
        d="M92 164Q150 168 208 164"
        stroke="var(--doodle-shadow)"
        strokeWidth="3"
      />
    </svg>
  );
}

export default function SpendAuthScreen({
  theme = "light",
  closing = false,
  supabaseConfigured = false,
  authMode = "sign-in",
  setAuthMode,
  authEmail = "",
  setAuthEmail,
  authPassword = "",
  setAuthPassword,
  showAuthPassword = false,
  setShowAuthPassword,
  authStatus = "",
  setAuthStatus,
  authBusy = false,
  onSubmit,
  onClose,
}) {
  const screenRef = useRef(null);
  const emailInputRef = useRef(null);

  useLayoutEffect(() => {
    if (!closing) {
      setChrome("login");
    }
  }, [closing]);

  useEffect(() => {
    if (closing) return undefined;
    const screenEl = screenRef.current;
    if (screenEl && !screenEl.contains(document.activeElement)) {
      const finePointer = window.matchMedia?.("(pointer: fine)")?.matches;
      if (finePointer && emailInputRef.current) {
        emailInputRef.current.focus({ preventScroll: true });
      } else {
        screenEl.focus({ preventScroll: true });
      }
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape" && !authBusy) {
        if (authMode === "forgot-password") {
          setAuthMode("sign-in");
          setAuthStatus("");
          setAuthPassword("");
        } else if (authMode !== "update-password") {
          onClose?.();
        }
        return;
      }
      if (event.key !== "Tab" || !screenEl) return;
      const focusable = screenEl.querySelectorAll(
        "button:not([disabled]), input:not([disabled])",
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    authBusy,
    authMode,
    closing,
    onClose,
    setAuthMode,
    setAuthPassword,
    setAuthStatus,
  ]);

  useEffect(() => {
    if (
      typeof document === "undefined" ||
      document.documentElement.dataset.platform !== "android"
    ) {
      return undefined;
    }
    const appPlugin = CapacitorApp || window.Capacitor?.Plugins?.App;
    if (!appPlugin?.addListener) return undefined;
    let listener = null;
    try {
      listener = appPlugin.addListener("backButton", () => {
        if (authBusy) return;
        if (authMode === "forgot-password") {
          setAuthMode("sign-in");
          setAuthStatus("");
          setAuthPassword("");
        } else if (authMode !== "update-password") {
          onClose?.();
        }
      });
    } catch {}
    return () => {
      Promise.resolve(listener)
        .then((handle) => handle?.remove?.())
        .catch(() => {});
    };
  }, [
    authBusy,
    authMode,
    onClose,
    setAuthMode,
    setAuthPassword,
    setAuthStatus,
  ]);

  const isErrorStatus =
    authStatus.startsWith("Could not") ||
    authStatus.startsWith("An account with this email");

  const headingTitle =
    authMode === "sign-up"
      ? "Create account"
      : authMode === "forgot-password"
        ? "Reset password"
        : authMode === "update-password"
          ? "New password"
          : "Welcome back";

  const headingSubtitle = !supabaseConfigured
    ? "Your expenses stay saved on this device."
    : authMode === "forgot-password"
      ? "Enter your email to get a reset link."
      : authMode === "update-password"
        ? "Choose a new password for your account."
        : authMode === "sign-up"
          ? "Create an account to sync expenses and cards."
          : "Sign in to sync your expenses and cards.";

  const switchMode = (nextMode) => {
    setAuthMode(nextMode);
    setAuthStatus("");
    setAuthPassword("");
  };

  return (
    <div
      ref={screenRef}
      tabIndex={-1}
      className={`spend-auth-screen${closing ? " is-closing" : ""}`}
      data-theme={theme}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <main className="spend-auth-shell">
        <WalletDoodle />

        <h1 id="auth-modal-title" className="spend-auth-title">
          {headingTitle}
        </h1>
        <p className="spend-auth-subtitle">{headingSubtitle}</p>

        {supabaseConfigured ? (
          <>
            <form className="spend-auth-form" onSubmit={onSubmit}>
              {authMode !== "update-password" && (
                <>
                  <label className="spend-auth-label is-first" htmlFor="push-email">
                    Email
                  </label>
                  <div className="spend-auth-field">
                    <input
                      ref={emailInputRef}
                      id="push-email"
                      type="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint={authMode === "forgot-password" ? "send" : "next"}
                      required
                      value={authEmail}
                      onChange={(event) => setAuthEmail(event.target.value)}
                    />
                  </div>
                </>
              )}

              {authMode !== "forgot-password" && (
                <>
                  <label
                    className={`spend-auth-label${authMode === "update-password" ? " is-first" : ""}`}
                    htmlFor="push-password"
                  >
                    {authMode === "update-password" ? "New password" : "Password"}
                  </label>
                  <div className="spend-auth-field">
                    <input
                      id="push-password"
                      type={showAuthPassword ? "text" : "password"}
                      placeholder={
                        authMode === "sign-up"
                          ? "Create a password"
                          : authMode === "update-password"
                            ? "Enter new password"
                            : "Enter your password"
                      }
                      autoComplete={
                        authMode === "sign-up" || authMode === "update-password"
                          ? "new-password"
                          : "current-password"
                      }
                      enterKeyHint="done"
                      minLength="6"
                      required
                      value={authPassword}
                      onChange={(event) => setAuthPassword(event.target.value)}
                    />
                    <button
                      type="button"
                      className="spend-auth-eye"
                      aria-label={showAuthPassword ? "Hide password" : "Show password"}
                      aria-pressed={showAuthPassword}
                      aria-controls="push-password"
                      onClick={() => setShowAuthPassword((visible) => !visible)}
                    >
                      <EyeIcon visible={showAuthPassword} />
                    </button>
                  </div>
                </>
              )}

              {authMode === "sign-in" && (
                <div className="spend-auth-forgot-row">
                  <button
                    type="button"
                    className="spend-auth-link"
                    disabled={authBusy}
                    onClick={() => switchMode("forgot-password")}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="spend-auth-primary-btn"
                disabled={authBusy}
              >
                {authBusy
                  ? "Please wait…"
                  : authMode === "forgot-password"
                    ? "Send reset link"
                    : authMode === "update-password"
                      ? "Update password"
                      : authMode === "sign-up"
                        ? "Create account"
                        : "Sign in"}
              </button>
            </form>

            {authStatus && !closing && (
              <p
                className={`spend-auth-status${isErrorStatus ? " is-error" : ""}`}
                role="status"
                aria-live="polite"
              >
                {authStatus}
              </p>
            )}

            {authMode !== "update-password" && (
              <div className="spend-auth-switch-row">
                {authMode === "sign-in" ? (
                  <>
                    <span>New here?</span>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => switchMode("sign-up")}
                    >
                      Create account
                    </button>
                  </>
                ) : authMode === "sign-up" ? (
                  <>
                    <span>Already have an account?</span>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => switchMode("sign-in")}
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    <span>Remember your password?</span>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => switchMode("sign-in")}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="spend-auth-unavailable" role="status">
            Sign-in is not configured in this build. You can continue using Spend locally.
          </p>
        )}

        {authMode !== "update-password" && (
          <>
            <div className="spend-auth-spacer" />
            <button
              type="button"
              className="spend-auth-ghost-btn"
              disabled={authBusy}
              onClick={onClose}
            >
              Continue without account
            </button>
            <p className="spend-auth-note">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="5" y="11" width="14" height="9" rx="3" />
                <path d="M8 11V8a4 4 0 018 0v3" />
              </svg>
              <span>Your local data stays private on this device.</span>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
