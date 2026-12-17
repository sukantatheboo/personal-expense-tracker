import { useCallback, useEffect, useRef, useState } from "react";
import {
  prepareHaptics,
  triggerHaptic,
  usesClickActivationForHaptics,
} from "../haptics.js";
import "./SpendLogin.css";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const busy = (s) => s === "checking" || s === "done";

function formatCountdown(seconds) {
  const sec = Math.max(0, Math.ceil(Number(seconds) || 0));
  if (sec >= 60) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${String(rem).padStart(2, "0")}`;
  }
  return `${sec}s`;
}

const icon = {
  width: 30,
  height: 30,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};
const FaceIcon = () => (
  <svg {...icon}>
    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10v1.5M15 10v1.5M12 10v3.2h-1M9 15.8c1 .9 2 1.3 3 1.3s2-.4 3-1.3" />
  </svg>
);
const FingerprintIcon = () => (
  <svg {...icon}>
    <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
    <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
    <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
    <path d="M2 12a10 10 0 0 1 18-6" />
    <path d="M2 16h.01" />
    <path d="M21.8 16c.2-2 .131-5.354 0-6" />
    <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
    <path d="M8.65 22c.21-.66.45-1.32.57-2" />
    <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
  </svg>
);

/**
 * Props
 *  verifyPin(pin)      -> boolean | {ok, message?, lockoutSeconds?} (or a Promise of either)
 *  getLockoutSeconds() -> number (remaining lockout seconds, optional)
 *  biometric           {type:"face"|"fingerprint", label} | null   from useBiometric(); null hides the button
 *  onBiometric()       -> Promise<boolean | {ok, message?, lockoutSeconds?}>
 *  autoPrompt          open the biometric prompt on mount (default false)
 *  onUnlock()          called ~450ms after success
 *  onForgot()          "Forgot PIN?" tapped
 *  pinLength           default 4
 */
export default function SpendLogin({
  verifyPin,
  getLockoutSeconds,
  biometric = { type: "face", label: "Face ID" },
  onBiometric,
  onUnlock,
  onForgot,
  autoPrompt = false,
  pinLength = 4,
}) {
  const readLockout = useCallback(
    () => Math.max(0, Math.ceil(Number(getLockoutSeconds?.()) || 0)),
    [getLockoutSeconds],
  );

  const [pin, setPin] = useState("");
  const pinRef = useRef("");
  const [lockoutSec, setLockoutSec] = useState(() => readLockout());
  const [status, setStatus] = useState("idle"); // idle | checking | error | done
  const [msg, setMsg] = useState("");
  const timer = useRef();
  const bioPendingRef = useRef(false);
  const unlockedRef = useRef(false);
  const busyRef = useRef(false);
  const pointerPressesRef = useRef(new Map());
  const lockoutUntilRef = useRef(
    lockoutSec > 0 ? Date.now() + lockoutSec * 1000 : 0,
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    prepareHaptics();
  }, []);

  const lockedOut = lockoutSec > 0;

  const startLockout = useCallback((seconds) => {
    const sec = Math.max(0, Math.ceil(Number(seconds) || 0));
    if (sec <= 0) return;
    lockoutUntilRef.current = Date.now() + sec * 1000;
    busyRef.current = false;
    setLockoutSec(sec);
    pinRef.current = "";
    setPin("");
    setStatus("error");
  }, []);

  // Live countdown ticker synced to wall-clock / security store
  useEffect(() => {
    if (lockoutSec <= 0) return undefined;

    const syncRemaining = () => {
      const next =
        typeof getLockoutSeconds === "function"
          ? readLockout()
          : Math.max(0, Math.ceil((lockoutUntilRef.current - Date.now()) / 1000));
      setLockoutSec(next);
      if (next <= 0) {
        lockoutUntilRef.current = 0;
        setMsg("");
        setStatus((prev) => (prev === "error" ? "idle" : prev));
      }
    };

    const intervalId = setInterval(syncRemaining, 250);
    const onVisibility = () => {
      if (!document.hidden) syncRemaining();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lockoutSec > 0, getLockoutSeconds, readLockout]);

  const finish = useCallback(() => {
    if (unlockedRef.current) return;
    unlockedRef.current = true;
    busyRef.current = true;
    setStatus("done");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onUnlock?.(), 450);
  }, [onUnlock]);

  const submit = useCallback(
    async (value) => {
      busyRef.current = true;
      setStatus("checking");
      let res;
      try {
        res = await verifyPin(value);
      } catch {
        res = { ok: false, message: "Something went wrong. Try again." };
      }
      const ok = typeof res === "object" && res !== null ? res.ok : !!res;
      if (ok) {
        finish();
        return;
      }
      const remaining =
        (typeof res === "object" && res !== null
          ? Number(res.lockoutSeconds) || 0
          : 0) || readLockout();
      if (remaining > 0) {
        setMsg("");
        startLockout(remaining);
      } else {
        busyRef.current = false;
        setMsg(res?.message || "Wrong PIN. Try again.");
        setStatus("error");
        pinRef.current = "";
        setPin("");
      }
    },
    [verifyPin, finish, readLockout, startLockout],
  );

  const press = useCallback(
    (d) => {
      if (
        busyRef.current ||
        busy(status) ||
        lockedOut ||
        pinRef.current.length >= pinLength
      ) {
        return false;
      }
      const next = pinRef.current + d;
      pinRef.current = next;
      setStatus("idle");
      setMsg("");
      setPin(next);
      if (next.length === pinLength) submit(next);
      return true;
    },
    [pinLength, status, lockedOut, submit],
  );

  const back = useCallback(() => {
    if (busyRef.current || busy(status) || lockedOut) return false;
    const hadDigits = pinRef.current.length > 0;
    const next = pinRef.current.slice(0, -1);
    pinRef.current = next;
    setStatus("idle");
    setPin(next);
    return hadDigits;
  }, [status, lockedOut]);

  const fireKeypadHaptic = useCallback(() => {
    triggerHaptic("keypad", { fromUserGesture: true });
  }, []);

  const getKeyProps = useCallback(
    (keyId, action) => ({
      onPointerDown: (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        const accepted = action();
        pointerPressesRef.current.set(keyId, {
          time: Date.now(),
          shouldHaptic: Boolean(accepted),
        });
        if (accepted && !usesClickActivationForHaptics()) {
          fireKeypadHaptic();
        }
      },
      onPointerCancel: () => {
        pointerPressesRef.current.delete(keyId);
      },
      onClick: (e) => {
        const pending = pointerPressesRef.current.get(keyId);
        if (pending && e.detail !== 0 && Date.now() - pending.time < 4000) {
          pointerPressesRef.current.delete(keyId);
          if (pending.shouldHaptic && usesClickActivationForHaptics()) {
            fireKeypadHaptic();
          }
          return;
        }
        pointerPressesRef.current.delete(keyId);
        const accepted = action();
        if (accepted) {
          fireKeypadHaptic();
        }
      },
    }),
    [fireKeypadHaptic],
  );

  const bio = async () => {
    if (busy(status) || lockedOut || bioPendingRef.current) return;
    bioPendingRef.current = true;
    try {
      const res = await onBiometric?.();
      const ok = typeof res === "object" && res !== null ? res.ok : !!res;
      if (ok) {
        finish();
        return;
      }
      const remaining =
        (typeof res === "object" && res !== null
          ? Number(res.lockoutSeconds) || 0
          : 0) || readLockout();
      if (remaining > 0) {
        setMsg("");
        startLockout(remaining);
      } else if (res?.message) {
        setMsg(res.message);
        setStatus("error");
      }
    } catch {
      /* cancelled */
    } finally {
      bioPendingRef.current = false;
    }
  };

  const prompted = useRef(false);
  useEffect(() => {
    if (autoPrompt && biometric && !prompted.current && !lockedOut) {
      prompted.current = true;
      bio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrompt, biometric, lockedOut]);

  // Physical keyboard: digits, Backspace
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, back]);

  const cls = [
    "sl",
    status === "error" && "sl--error",
    lockedOut && "sl--locked",
    status === "done" && "sl--done",
  ]
    .filter(Boolean)
    .join(" ");
  const done = status === "done";
  const padDisabled = lockedOut || busy(status);

  return (
    <main className={cls} aria-busy={status === "checking"}>
      <div className="sl__stack">
        <svg
          className="sl__logo"
          viewBox="0 0 64 64"
          role="img"
          aria-label="Spend"
        >
          <rect width="64" height="64" rx="16" fill="#d5f45b" />
          <path
            d="M22 43 43 22M28 22h15v15"
            fill="none"
            stroke="#161d2b"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="4.5"
          />
        </svg>
        <h1 className="sl__title">
          {done ? "Welcome back" : "Spend is locked"}
        </h1>
        <p className="sl__sub">
          {done
            ? "Opening your accounts…"
            : biometric
              ? `Enter your ${pinLength}-digit PIN or use ${biometric.label}.`
              : `Enter your ${pinLength}-digit PIN to access your accounts.`}
        </p>

        <div className="sl__row">
          <div
            role="group"
            className="sl__field"
            aria-label={
              lockedOut
                ? `PIN entry locked for ${formatCountdown(lockoutSec)}`
                : "Enter your PIN"
            }
          >
            <span className="sl__field-icon" aria-hidden="true">
              <svg
                className="sl__lock-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5" y="11" width="14" height="9" rx="2.5" />
                <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
              </svg>
            </span>
            <span className="sl__dots">
              {Array.from({ length: pinLength }, (_, i) => (
                <span
                  key={i}
                  className={
                    "sl__dot" + (pin.length > i || done ? " sl__dot--on" : "")
                  }
                />
              ))}
            </span>
          </div>
          {biometric && (
            <button
              type="button"
              className="sl__bio"
              disabled={done || lockedOut}
              onClick={bio}
              aria-label={`Unlock with ${biometric.label}`}
            >
              {biometric.type === "face" ? <FaceIcon /> : <FingerprintIcon />}
            </button>
          )}
        </div>

        <div className="sl__meta">
          <div className="sl__status" role="alert" aria-live="polite">
            {lockedOut ? (
              <p className="sl__lockout-pill">
                Too many attempts. Try again in{" "}
                <span className="sl__timer">{formatCountdown(lockoutSec)}</span>
              </p>
            ) : status === "error" && msg ? (
              <p className="sl__error">{msg}</p>
            ) : null}
          </div>
          {!done && (
            <button
              type="button"
              className="sl__link"
              onClick={() => {
                triggerHaptic("selection", { fromUserGesture: true });
                onForgot?.();
              }}
            >
              Forgot PIN?
            </button>
          )}
        </div>
      </div>

      <div className="sl__sheet">
        <div className="sl__pad">
          {DIGITS.map((d) => (
            <button
              key={d}
              type="button"
              className="sl__key"
              disabled={lockedOut}
              aria-disabled={padDisabled || undefined}
              {...getKeyProps(d, () => press(d))}
            >
              {d}
            </button>
          ))}
          <span aria-hidden="true" />
          <button
            type="button"
            className="sl__key"
            disabled={lockedOut}
            aria-disabled={padDisabled || undefined}
            {...getKeyProps("0", () => press("0"))}
          >
            0
          </button>
          <button
            type="button"
            className="sl__key sl__key--ghost"
            disabled={lockedOut}
            aria-disabled={padDisabled || undefined}
            {...getKeyProps("back", back)}
            aria-label="Delete last digit"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
              <path d="m12 9.5 5 5m0-5-5 5" />
            </svg>
          </button>
        </div>
      </div>
    </main>
  );
}
