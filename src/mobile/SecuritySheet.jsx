import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushStorageWriteQueues } from "../data.js";
import {
  clearLocalCheckpointsMemoryCache,
  flushCloudSyncStorageQueues,
  hydrateCloudSyncOutbox,
  hydrateLocalCheckpoints,
} from "../cloud-sync.js";
import {
  disableBiometrics,
  enableBiometrics,
  hasAppPin,
  hasBiometricsConfigured,
  isBiometricsAvailable,
  lockAppManually,
  removeAppPin,
  setAppPin,
} from "../security.js";
import { triggerHaptic } from "../haptics.js";
import { Icon } from "./icons.jsx";
import { isAndroidPlatform, isNativePlatform } from "./platform.js";

function PasscodeInputField({
  value,
  onChange,
  onComplete,
  hasError,
  autoFocus = true,
  ariaLabel = "Passcode",
}) {
  const inputRef = useRef(null);

  return (
    <div
      className={`sec-pin-capsule${hasError ? " is-error" : ""}${value.length === 4 ? " is-filled" : ""}`}
      onClick={() => inputRef.current?.focus({ preventScroll: true })}
    >
      <input
        name="appPin"
        ref={inputRef}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        autoFocus={autoFocus}
        data-sheet-autofocus
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, 4);
          onChange(next);
          if (next.length === 4) {
            onComplete?.(next);
          }
        }}
        className="sec-pin-hidden-input"
        autoComplete="off"
      />
      <div className="sec-pin-dots" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => {
          const isFilled = idx < value.length;
          return (
            <span
              key={idx}
              className={`sec-pin-dot${isFilled ? " is-filled" : ""}`}
            />
          );
        })}
      </div>
    </div>
  );
}

export function SecuritySheet({ onClose, onBack, onLockNow, Sheet }) {
  const [pinSet, setPinSet] = useState(() => hasAppPin());
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [biometricsConfigured, setBiometricsConfigured] = useState(() =>
    hasBiometricsConfigured(),
  );
  const [step, setStep] = useState("overview"); // "overview" | "setup_pin" | "confirm_pin"
  const [pinDraft, setPinDraft] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinError, setPinError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const handleBack = () => {
    triggerHaptic("light");
    if (step === "confirm_pin") {
      setStep("setup_pin");
      setPinConfirm("");
      setPinError("");
    } else if (step === "setup_pin") {
      setStep("overview");
      setPinDraft("");
      setPinError("");
    } else if (onBack) {
      onBack();
    } else {
      onClose();
    }
  };

  useEffect(() => {
    isBiometricsAvailable().then((avail) => setBiometricsAvailable(avail));
  }, []);

  useLayoutEffect(() => {
    if (step === "setup_pin" || step === "confirm_pin") {
      const pinEl = document.querySelector(
        ".sec-pin-hidden-input, [data-sheet-autofocus]",
      );
      pinEl?.focus({ preventScroll: true });
    }
  }, [step]);

  const handleStartSetPin = () => {
    setPinDraft("");
    setPinConfirm("");
    setPinError("");
    setStep("setup_pin");
  };

  const commitPin = useCallback(async (pin) => {
    await Promise.allSettled([
      flushStorageWriteQueues(),
      flushCloudSyncStorageQueues(),
    ]);
    await setAppPin(pin);
    clearLocalCheckpointsMemoryCache();
    await Promise.allSettled([
      hydrateLocalCheckpoints(),
      hydrateCloudSyncOutbox(),
    ]);
    setPinSet(true);
    triggerHaptic("success");
    setStatusMsg("PIN passcode enabled successfully.");
    setStep("overview");
  }, []);

  const handleDraftPinSubmit = (e) => {
    e?.preventDefault();
    if (pinDraft.length !== 4) {
      setPinError("PIN must be exactly 4 digits");
      triggerHaptic("warning");
      return;
    }
    setPinError("");
    setStep("confirm_pin");
  };

  const handleConfirmPinSubmit = async (e) => {
    e?.preventDefault();
    if (pinConfirm !== pinDraft) {
      setPinError("PINs do not match. Please try again.");
      triggerHaptic("warning");
      setPinConfirm("");
      return;
    }
    await commitPin(pinDraft);
  };

  const handleRemovePin = async () => {
    await Promise.allSettled([
      flushStorageWriteQueues(),
      flushCloudSyncStorageQueues(),
    ]);
    await removeAppPin();
    clearLocalCheckpointsMemoryCache();
    await disableBiometrics();
    setPinSet(false);
    setBiometricsConfigured(false);
    triggerHaptic("delete");
    setStatusMsg("PIN passcode removed.");
  };

  const handleToggleBiometrics = async () => {
    if (biometricsConfigured) {
      disableBiometrics();
      setBiometricsConfigured(false);
      triggerHaptic("light");
    } else {
      const ok = await enableBiometrics();
      if (ok) {
        setBiometricsConfigured(true);
        triggerHaptic("success");
        setStatusMsg("Biometric authentication enabled.");
      } else {
        triggerHaptic("warning");
        setPinError("Could not enable biometric unlock on this device.");
      }
    }
  };

  return (
    <Sheet
      onClose={onClose}
      header={
        <div className="security-sheet-header">
          <button
            type="button"
            className="security-sheet-back-btn"
            aria-label={step === "overview" ? "Back to settings" : "Back"}
            onClick={handleBack}
          >
            <Icon n="l" />
          </button>
          <h3 id="sheet-title">Security &amp; App Lock</h3>
        </div>
      }
    >
      {step === "overview" && (
        <div className="security-sheet-content">
          <div className="mfs-settings-section">
            <span className="mfs-settings-section-label">APP ACCESS</span>
            <div className="mfs-settings-group">
              {!pinSet ? (
                <button
                  className="ri mfs-settings-row"
                  type="button"
                  onClick={handleStartSetPin}
                >
                  <i className="ic mfs-row-icon" style={{ "--c": "#10b981" }}>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </i>
                  <span className="nm">
                    <b>4-Digit Passcode</b>
                    <small>Not set</small>
                  </span>
                  <span className="mfs-row-badge">Set up</span>
                  <span className="settings-chevron" aria-hidden="true">
                    <Icon n="r" />
                  </span>
                </button>
              ) : (
                <div
                  className="ri mfs-settings-row"
                  style={{ justifyContent: "space-between" }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      minWidth: 0,
                    }}
                  >
                    <i className="ic mfs-row-icon" style={{ "--c": "#10b981" }}>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect
                          x="3"
                          y="11"
                          width="18"
                          height="11"
                          rx="2"
                          ry="2"
                        />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </i>
                    <span className="nm">
                      <b>4-Digit Passcode</b>
                      <small>Active</small>
                    </span>
                  </div>
                  <div className="security-row-actions">
                    <button
                      type="button"
                      className="security-sub-btn"
                      onClick={handleStartSetPin}
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      className="security-sub-btn is-danger"
                      onClick={handleRemovePin}
                    >
                      Turn Off
                    </button>
                  </div>
                </div>
              )}

              {pinSet && (
                <button
                  className="ri mfs-settings-row"
                  type="button"
                  aria-pressed={biometricsConfigured}
                  disabled={!biometricsAvailable && !isNativePlatform()}
                  onClick={handleToggleBiometrics}
                >
                  <i className="ic mfs-row-icon" style={{ "--c": "#6366f1" }}>
                    {isAndroidPlatform() ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
                        <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
                        <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
                        <path d="M2 12a10 10 0 0 1 18-6" />
                        <path d="M21.8 16c.2-2 .131-5.354 0-6" />
                        <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
                        <path d="M8.65 22c.21-.66.45-1.32.57-2" />
                        <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                        <path d="M9 9h.01M15 9h.01M10 13a2 2 0 0 0 4 0m-2 0v2" />
                      </svg>
                    )}
                  </i>
                  <span className="nm">
                    <b>Biometric Unlock</b>
                    <small>
                      {biometricsConfigured
                        ? isAndroidPlatform()
                          ? "Fingerprint / Biometrics"
                          : "Face ID / Touch ID"
                        : biometricsAvailable
                          ? isAndroidPlatform()
                            ? "Use Fingerprint or Biometrics"
                            : "Off"
                          : "Unavailable on this device"}
                    </small>
                  </span>
                  <span
                    className={"sw " + (biometricsConfigured ? "on" : "")}
                    aria-hidden="true"
                  />
                </button>
              )}


            </div>
          </div>

          <div className="mfs-settings-section" style={{ marginTop: 14 }}>
            <span className="mfs-settings-section-label">DATA PRIVACY</span>
            <div className="mfs-settings-group">
              <div className="ri mfs-settings-row">
                <i className="ic mfs-row-icon" style={{ "--c": "#10b981" }}>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </i>
                <span className="nm">
                  <b>Cloud Encryption</b>
                  <small>End-to-end encrypted on this device</small>
                </span>
                <span className="security-badge-e2e">
                  <span className="security-badge-dot" />
                  Protected
                </span>
              </div>
            </div>
          </div>

          {statusMsg && (
            <p
              className="settings-status"
              role="status"
              aria-live="polite"
              style={{ marginTop: 14 }}
            >
              {statusMsg}
            </p>
          )}

          {pinSet && (
            <div style={{ marginTop: 18 }}>
              <button
                type="button"
                className="security-lock-now-btn"
                onClick={() => {
                  lockAppManually();
                  onLockNow?.();
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>Lock App Now</span>
              </button>
            </div>
          )}
        </div>
      )}

      {step === "setup_pin" && (
        <form onSubmit={handleDraftPinSubmit} className="security-flow-wrap">
          <div className="security-flow-icon-wrap">
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h4 className="security-flow-title">Create a 4-digit passcode</h4>
          <p className="security-flow-sub">
            Enter 4 digits to lock Spend on this device
          </p>

          <PasscodeInputField
            value={pinDraft}
            onChange={(next) => {
              setPinDraft(next);
              setPinError("");
            }}
            onComplete={(fullPin) => {
              triggerHaptic("selection");
              setTimeout(() => {
                setStep("confirm_pin");
              }, 160);
            }}
            hasError={Boolean(pinError)}
            ariaLabel="Create 4-digit passcode"
          />

          {pinError && (
            <p className="security-pin-error-msg" role="alert">
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{pinError}</span>
            </p>
          )}

          <div className="security-flow-actions">
            <button
              type="button"
              className="security-flow-btn is-secondary"
              onClick={() => {
                triggerHaptic("light");
                setStep("overview");
                setPinDraft("");
                setPinError("");
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="security-flow-btn is-primary"
              disabled={pinDraft.length !== 4}
            >
              Continue
            </button>
          </div>
        </form>
      )}

      {step === "confirm_pin" && (
        <form onSubmit={handleConfirmPinSubmit} className="security-flow-wrap">
          <div className="security-flow-icon-wrap">
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <h4 className="security-flow-title">Confirm your passcode</h4>
          <p className="security-flow-sub">Re-enter the 4 digits to verify</p>

          <PasscodeInputField
            value={pinConfirm}
            onChange={(next) => {
              setPinConfirm(next);
              setPinError("");
            }}
            onComplete={(fullPin) => {
              if (fullPin !== pinDraft) {
                triggerHaptic("warning");
                setPinError("PINs do not match. Please try again.");
                setTimeout(() => {
                  setPinConfirm("");
                }, 400);
                return;
              }
              setTimeout(() => {
                commitPin(pinDraft);
              }, 160);
            }}
            hasError={Boolean(pinError)}
            ariaLabel="Confirm 4-digit passcode"
          />

          {pinError && (
            <p className="security-pin-error-msg" role="alert">
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{pinError}</span>
            </p>
          )}

          <div className="security-flow-actions">
            <button
              type="button"
              className="security-flow-btn is-secondary"
              onClick={() => {
                triggerHaptic("light");
                setStep("setup_pin");
                setPinConfirm("");
                setPinError("");
              }}
            >
              Back
            </button>
            <button
              type="submit"
              className="security-flow-btn is-primary"
              disabled={pinConfirm.length !== 4}
            >
              Confirm
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
