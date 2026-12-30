import { useEffect, useState } from "react";
import { hasAppPin } from "../security.js";
import { triggerHaptic } from "../haptics.js";
import SegmentedControl from "../components/SegmentedControl.jsx";
import { Icon } from "./icons.jsx";

export function SettingsSheet({
  S,
  profile,
  hapticsEnabled = true,
  onToggleHaptics,
  onTheme,
  onAdvanced,
  onProfileSettings,
  onSecurity,
  onClose,
  Sheet,
}) {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__spendCheckForUpdates?.();
    }
  }, []);
  const themeMode =
    S?.themeMode ||
    (S?.theme === "auto" || S?.theme === "light" || S?.theme === "dark"
      ? S.theme
      : "auto");
  const pinActive = hasAppPin();
  const isConnected = Boolean(profile?.connected);
  const isOffline = Boolean(isConnected && profile?.offline);

  const handlePickTheme = (mode) => {
    if (mode === themeMode) return;
    triggerHaptic("selection");
    onTheme?.(mode);
  };

  return (
    <Sheet
      onClose={onClose}
      header={
        <h3 id="sheet-title" className="mfs-settings-sheet-title">
          Settings
        </h3>
      }
    >
      <div className="mfs-settings-sheet">
        {/* Identity & Sync Card */}
        <button
          className="ri settings-profile-row mfs-settings-profile-card"
          type="button"
          aria-label="Open profile and sync settings"
          onClick={() => {
            triggerHaptic("selection");
            onProfileSettings?.();
          }}
        >
          <i
            className={`ic mfs-profile-avatar${profile?.avatar ? " has-photo" : ""}`}
            style={{ "--c": "var(--g)" }}
          >
            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt=""
                className="mfs-avatar-img"
                draggable="false"
              />
            ) : (
              profile?.initial || "S"
            )}
          </i>
          <span className="nm">
            <span className="mfs-profile-card-name-row">
              <b>{profile?.name || "Local profile"}</b>
              <span
                className={`mfs-profile-status-pill${isConnected ? (isOffline ? " is-offline" : " is-synced") : ""}`}
              >
                <span className="mfs-profile-status-dot" aria-hidden="true" />
                {isConnected ? (isOffline ? "Offline" : "Synced") : "Local"}
              </span>
            </span>
            <small>{profile?.email || "Data stays on this device"}</small>
          </span>
          <span className="settings-chevron" aria-hidden="true">
            <Icon n="r" />
          </span>
        </button>

        {/* Section 1: Appearance & Haptics */}
        <div className="mfs-settings-section">
          <span className="mfs-settings-section-label">PREFERENCES</span>
          <div className="mfs-settings-group">
            <div className="mfs-settings-row is-appearance">
              <div className="mfs-appearance-top">
                <i className="ic mfs-row-icon" style={{ "--c": "#6366f1" }}>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                </i>
                <span className="nm">
                  <b>Appearance</b>
                  <small>
                    {themeMode === "auto"
                      ? "Matches device theme"
                      : themeMode === "dark"
                        ? "Dark theme active"
                        : "Light theme active"}
                  </small>
                </span>
              </div>
              <SegmentedControl
                className="mfs-theme-seg-frosted"
                role="radiogroup"
                ariaLabel="Appearance theme"
                value={themeMode}
                glass={true}
                compact={true}
                onChange={(mode) => handlePickTheme(mode)}
                options={[
                  [
                    "auto",
                    <span className="seg-item-with-icon" key="auto">
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 3v18" />
                        <path
                          d="M12 7a5 5 0 0 1 0 10"
                          fill="currentColor"
                          stroke="none"
                        />
                      </svg>
                      <span>Auto</span>
                    </span>,
                  ],
                  [
                    "light",
                    <span className="seg-item-with-icon" key="light">
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="4.5" />
                        <path d="M12 2.5v2.2M12 19.3v2.2M5.28 5.28l1.56 1.56M17.16 17.16l1.56 1.56M2.5 12h2.2M19.3 12h2.2M5.28 18.72l1.56-1.56M17.16 6.84l1.56-1.56" />
                      </svg>
                      <span>Light</span>
                    </span>,
                  ],
                  [
                    "dark",
                    <span className="seg-item-with-icon" key="dark">
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                      </svg>
                      <span>Dark</span>
                    </span>,
                  ],
                ]}
              />
            </div>

            <button
              className="ri mfs-settings-row"
              type="button"
              aria-pressed={hapticsEnabled}
              onClick={() => onToggleHaptics?.()}
            >
              <i className="ic mfs-row-icon" style={{ "--c": "#0ea5e9" }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="7" y="4" width="10" height="16" rx="2.5" />
                  <path d="M3.5 8.5c-1.2 2.1-1.2 4.9 0 7" />
                  <path d="M20.5 8.5c1.2 2.1 1.2 4.9 0 7" />
                </svg>
              </i>
              <span className="nm">
                <b>Haptic feedback</b>
                <small>Touch vibrations on iOS &amp; Android</small>
              </span>
              <span
                className={"sw " + (hapticsEnabled ? "on" : "")}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Section 2: App & Security */}
        <div className="mfs-settings-section">
          <span className="mfs-settings-section-label">APP &amp; SECURITY</span>
          <div className="mfs-settings-group">
            <button
              className="ri mfs-settings-row"
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                onAdvanced?.();
              }}
            >
              <i className="ic mfs-row-icon" style={{ "--c": "#f59e0b" }}>
                <Icon n="bell" />
              </i>
              <span className="nm">
                <b>App settings</b>
                <small>Reminders, backups &amp; updates</small>
              </span>
              <span className="settings-chevron" aria-hidden="true">
                <Icon n="r" />
              </span>
            </button>

            <button
              className="ri mfs-settings-row"
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                onSecurity?.();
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
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <rect x="9" y="11" width="6" height="5" rx="1" />
                  <path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11" />
                </svg>
              </i>
              <span className="nm">
                <b>Security &amp; App Lock</b>
                <small>
                  {pinActive
                    ? "Passcode active"
                    : "Set PIN passcode & biometrics"}
                </small>
              </span>
              <span className={`mfs-row-badge${pinActive ? " is-active" : ""}`}>
                {pinActive ? "Active" : "Off"}
              </span>
              <span className="settings-chevron" aria-hidden="true">
                <Icon n="r" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
