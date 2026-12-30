import { useEffect, useRef, useState } from "react";
import { formatAmountWithCurrency } from "../data.js";
import { triggerHaptic } from "../haptics.js";
import { Icon } from "./icons.jsx";
import { money } from "./formatters.js";

function compressAvatarImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith("image/")) {
      reject(new Error("Choose a valid image file."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image."));
      img.onload = () => {
        try {
          const size = 192;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Canvas unavailable."));
            return;
          }
          const minSide = Math.min(img.width, img.height);
          const sx = Math.max(0, (img.width - minSide) / 2);
          const sy = Math.max(0, (img.height - minSide) / 2);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          let dataUrl = canvas.toDataURL("image/webp", 0.84);
          if (!dataUrl.startsWith("data:image/webp")) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.84);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}


export function ProfileSettingsPage({
  S,
  profile,
  cloudSyncEnabled,
  cloudSyncReady,
  normalizedAccountSync,
  cloudRealtimeStatus,
  cloudSyncActivity,
  accountStatus,
  profileStatus,
  authBusy,
  onEditProfile,
  onAvatarChange,
  onManageCards,
  onSignIn,
  onSignOut,
  onResumeSync,
}) {
  const fileInputRef = useRef(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const isOffline =
    Boolean(profile?.offline) ||
    cloudSyncActivity === "offline" ||
    cloudRealtimeStatus === "offline";
  const hasSyncError = cloudSyncActivity === "error";
  const needsSyncSetup = cloudSyncReady && !normalizedAccountSync;
  const isSyncing =
    profile?.connected &&
    cloudSyncEnabled &&
    !isOffline &&
    !hasSyncError &&
    (cloudSyncActivity === "syncing" || !cloudSyncReady);
  const isLive =
    profile?.connected &&
    cloudSyncEnabled &&
    cloudSyncReady &&
    normalizedAccountSync &&
    cloudRealtimeStatus === "live" &&
    !isOffline &&
    !hasSyncError &&
    cloudSyncActivity !== "syncing";

  const syncLabel = (() => {
    if (!profile?.connected) return "Local only";
    if (!cloudSyncEnabled) return "Sync paused";
    if (isOffline) return "Offline";
    if (hasSyncError) return "Sync issue";
    if (needsSyncSetup) return "Setup required";
    if (isSyncing) return "Syncing…";
    if (isLive) return "Live sync";
    if (cloudRealtimeStatus === "reconnecting") return "Reconnecting…";
    return "Cloud sync on";
  })();

  const cards = Array.isArray(S?.cards) ? S.cards : [];
  const primaryCard = cards.find((c) => c.isPrimary) || cards[0] || null;

  const handlePickPhotoClick = () => {
    triggerHaptic("selection");
    setPhotoError("");
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError("");
    try {
      const dataUrl = await compressAvatarImage(file);
      await onAvatarChange?.(dataUrl);
      triggerHaptic("success");
    } catch (err) {
      triggerHaptic("warning");
      setPhotoError(err?.message || "Could not process this photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    triggerHaptic("delete");
    setPhotoError("");
    await onAvatarChange?.("");
  };

  return (
    <div className="mfs-profile-page">
      <input
        name="profilePhotoFile"
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="Upload profile photo"
        hidden
        onChange={handleFileChange}
      />

      {/* Hero Identity Card */}
      <section className="card mfs-profile-hero-card">
        <div className="mfs-profile-hero-top">
          <div className="mfs-profile-hero-avatar-wrap">
            <button
              type="button"
              className={`mfs-profile-hero-avatar${profile?.avatar ? " has-photo" : ""}`}
              onClick={handlePickPhotoClick}
              disabled={photoBusy}
              aria-label="Change profile picture"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt=""
                  className="mfs-avatar-img"
                  draggable="false"
                />
              ) : (
                <span>{profile?.initial || "S"}</span>
              )}
            </button>
            <button
              type="button"
              className="mfs-profile-camera-badge"
              onClick={handlePickPhotoClick}
              disabled={photoBusy}
              aria-label="Upload profile photo"
              title="Upload profile photo"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>
          </div>

          <div className="mfs-profile-hero-meta">
            <div className="mfs-profile-hero-name-row">
              <h2 className="mfs-profile-hero-name">
                {profile?.name || "Local profile"}
              </h2>
              <span
                className={`mfs-profile-status-pill${profile?.connected ? (isOffline ? " is-offline" : " is-synced") : ""}`}
              >
                <span className="mfs-profile-status-dot" aria-hidden="true" />
                {profile?.connected
                  ? isOffline
                    ? "Offline"
                    : "Synced"
                  : "Local"}
              </span>
            </div>
            <p className="mfs-profile-hero-sub">
              {photoBusy
                ? "Optimizing profile photo…"
                : profile?.email ||
                  "Tap avatar to add a photo · Sign in to sync across devices"}
            </p>
            {profile?.avatar && (
              <div className="mfs-profile-hero-photo-actions">
                <button
                  type="button"
                  className="mfs-profile-remove-photo-btn"
                  disabled={photoBusy}
                  onClick={handleRemovePhoto}
                >
                  Remove photo
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Personal Details Section */}
      <section className="card app-settings-card mfs-card-list">
        <h2>Personal details</h2>
        <div className="mfs-card-rows">
          <button
            className="ri settings-action mfs-list-row"
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              onEditProfile?.();
            }}
          >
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
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </i>
            <span className="nm">
              <b>Display name</b>
              <small>
                {profile?.hasName
                  ? profile.name
                  : "Set your name for greetings & cards"}
              </small>
            </span>
            <span className="mfs-status-pill">Edit</span>
          </button>

          <button
            className="ri settings-action mfs-list-row"
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              onManageCards?.();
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
                <rect x="2" y="5" width="20" height="14" rx="3" />
                <line x1="2" y1="10" x2="22" y2="10" />
              </svg>
            </i>
            <span className="nm">
              <b>Primary payment</b>
              <small>
                {primaryCard
                  ? `${primaryCard.name}${primaryCard.last4 ? ` •••• ${primaryCard.last4}` : ""}`
                  : "Cash wallet (default)"}
              </small>
            </span>
            <span className="settings-chevron" aria-hidden="true">
              <Icon n="r" />
            </span>
          </button>
        </div>
        {(photoError || profileStatus) && (
          <p
            className="settings-status mfs-card-footnote"
            role="status"
            aria-live="polite"
          >
            {photoError || profileStatus}
          </p>
        )}
      </section>

      {/* Cloud & Account Sync Section */}
      <section className="card app-settings-card mfs-card-list">
        <h2>Cloud &amp; account sync</h2>
        <div className="mfs-card-rows">
          <div className="ri mfs-list-row">
            <i
              className="ic mfs-row-icon"
              style={{ "--c": profile?.connected ? "#10b981" : "#64748b" }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
              </svg>
            </i>
            <span className="nm">
              <b>Cloud backup &amp; sync</b>
              <small>
                {profile?.connected
                  ? S?.outboxPending
                    ? "Offline outbox queued · Auto-flushes on reconnect"
                    : isOffline
                      ? "Offline · Changes saved locally until reconnected"
                      : "Expenses, cards, budgets & profile photo"
                  : "Sign in to back up & sync across devices"}
              </small>
            </span>
            <div
              className={`profile-sync-status mfs-sync-badge${isLive ? " is-live" : ""}${
                isSyncing ? " is-syncing" : ""
              }${hasSyncError ? " has-error" : ""}${isOffline ? " is-offline" : ""}${
                needsSyncSetup ? " is-setup-needed" : ""
              }`}
              data-sync-state={
                isLive ? "live" : isSyncing ? "syncing" : cloudRealtimeStatus
              }
              role="status"
              aria-live="polite"
            >
              <span className="profile-sync-indicator" aria-hidden="true" />
              <span className="profile-sync-copy">{syncLabel}</span>
            </div>
          </div>

          <div className="ri mfs-list-row">
            <i
              className="ic mfs-row-icon"
              style={{
                "--c":
                  S?.reconciliation?.isBalanced !== false
                    ? "#10b981"
                    : "#f59e0b",
              }}
            >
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
                <path d="m9 12 2 2 4-4" />
              </svg>
            </i>
            <span className="nm">
              <b>Ledger reconciliation</b>
              <small>
                {S?.reconciliation?.isBalanced !== false
                  ? S?.reconciliation?.hasMixedCurrencies &&
                    S?.reconciliation?.currencyTotals
                    ? Object.entries(S.reconciliation.currencyTotals)
                        .map(([code, vals]) =>
                          formatAmountWithCurrency(
                            vals.currentBalance || 0,
                            code,
                          ),
                        )
                        .join(" · ")
                    : `Opening + Credits − Debits = ${money(S?.reconciliation?.totalCurrentBalance || 0)}`
                  : `${S?.reconciliation?.discrepancyCount || 1} account discrepancy detected`}
              </small>
            </span>
            <span
              className={`settings-inline-action mfs-status-pill${S?.reconciliation?.isBalanced !== false ? " is-active" : ""}`}
            >
              {S?.reconciliation?.isBalanced !== false && (
                <span className="mfs-status-pill-dot" aria-hidden="true" />
              )}
              {S?.reconciliation?.isBalanced !== false ? "Verified" : "Check"}
            </span>
          </div>
        </div>

        {accountStatus && (
          <p
            className="settings-status mfs-card-footnote"
            role="status"
            aria-live="polite"
          >
            {accountStatus}
          </p>
        )}

        <div className="mfs-profile-sync-actions">
          {profile?.connected && (!cloudSyncEnabled || hasSyncError) && (
            <button
              className="btn settings-account-action"
              type="button"
              disabled={authBusy}
              onClick={onResumeSync}
            >
              {hasSyncError ? "Retry sync" : "Resume sync"}
            </button>
          )}
          <button
            className={`btn settings-account-action${profile?.connected ? " is-signout-btn" : ""}`}
            type="button"
            disabled={authBusy}
            onClick={profile?.connected ? onSignOut : onSignIn}
          >
            {profile?.connected
              ? authBusy
                ? "Signing out…"
                : "Sign out of account"
              : "Sign in to sync"}
          </button>
        </div>
      </section>
    </div>
  );
}
