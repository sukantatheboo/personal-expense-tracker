import { useCallback, useEffect, useRef, useState } from "react";
import { formatAmountWithCurrency } from "../data.js";
import { triggerHaptic } from "../haptics.js";
import { Icon } from "./icons.jsx";
import { money } from "./formatters.js";
import { isAndroidPlatform, isNativePlatform } from "./platform.js";

export function AppSettingsPage({
  S,
  profile,
  pushBackendConfigured,
  notificationPermission,
  notificationStatus,
  backgroundPushEnabled,
  builtinNotificationsEnabled = true,
  onReminder,
  onToggleNotifications,
  onTestNotification,
  onBackupDownload,
  onEncryptedBackupDownload,
  onExpensesCsv,
  onBackupRestore,
  backupStatus,
  backupCheckpoints = [],
  checkpointsLoading = false,
  checkpointBusyId = "",
  onCreateCheckpoint,
  onRestoreCheckpoint,
  onRefreshCheckpoints,
  sqlHealth = null,
  sqlHealthChecking = false,
  onVerifySqlAndSync,
  updateAvailable = false,
  updateInfo = null,
  checkingForUpdate = false,
  updateCheckStatus = "",
  onCheckForUpdates,
  onOpenUpdateModal,
  onToast,
}) {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__spendCheckForUpdates?.();
    }
  }, []);
  const [canInstallAndroidApp, setCanInstallAndroidApp] = useState(
    () => isAndroidPlatform() && Boolean(window.__spendCanInstallWebApk?.()),
  );
  const [installingAndroidApp, setInstallingAndroidApp] = useState(false);
  useEffect(() => {
    if (!isAndroidPlatform() || typeof window === "undefined") return undefined;
    const syncInstallState = () => {
      setCanInstallAndroidApp(Boolean(window.__spendCanInstallWebApk?.()));
    };
    syncInstallState();
    window.addEventListener("spend:install-available", syncInstallState);
    window.addEventListener("spend:app-installed", syncInstallState);
    return () => {
      window.removeEventListener("spend:install-available", syncInstallState);
      window.removeEventListener("spend:app-installed", syncInstallState);
    };
  }, []);
  const [reconcileExpanded, setReconcileExpanded] = useState(false);
  const [checkpointsExpanded, setCheckpointsExpanded] = useState(false);
  const [statusTarget, setStatusTarget] = useState("data");
  const reconciliation = S?.reconciliation || {
    isBalanced: true,
    accountCount: 0,
    discrepancyCount: 0,
    totalOpening: 0,
    totalCredits: 0,
    totalDebits: 0,
    totalExpectedBalance: 0,
    totalCurrentBalance: 0,
    accounts: {},
  };
  const reconcileAccounts = Object.values(reconciliation.accounts || {});
  const currentVersion =
    typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "2.0.0";
  const notificationUnavailable = notificationPermission === "unsupported";
  const notificationBlocked = notificationPermission === "denied";
  const isNative = isNativePlatform();
  const needsSignInForPush = Boolean(
    !isNative && pushBackendConfigured && !profile?.connected,
  );
  const isNotificationsActive = isNative
    ? notificationPermission === "granted" && builtinNotificationsEnabled
    : pushBackendConfigured
      ? Boolean(
          profile?.connected &&
            backgroundPushEnabled &&
            builtinNotificationsEnabled,
        )
      : notificationPermission === "granted" && builtinNotificationsEnabled;

  const notificationLabel = notificationUnavailable
    ? "Unavailable on this device"
    : notificationBlocked
      ? "Blocked in device settings"
      : needsSignInForPush
        ? "Sign in required for closed-app web alerts"
        : isNotificationsActive
          ? "Active for daily, bill & summary alerts"
          : notificationPermission === "granted" && !builtinNotificationsEnabled
            ? "Paused — tap to turn on alerts"
            : "Off — tap to enable daily & bill alerts";

  return (
    <div className="mfs-app-settings-page">
      <section className="card app-settings-card mfs-card-list">
        <h2>Reminders</h2>
        <div className="mfs-card-rows">
          <div className="ri mfs-list-row settings-time-row">
            <i className="ic mfs-row-icon" style={{ "--c": "#f59e0b" }}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7.5 12 12 15 13.8" />
              </svg>
            </i>
            <span className="nm">
              <b>Daily reminder</b>
              <small>Daily, bill &amp; summary alerts</small>
            </span>
            <div className="mfs-time-pill-wrap">
              <input
                name="dailyReminderTime"
                className="in settings-time-input mfs-time-pill"
                type="time"
                aria-label="Daily reminder time"
                value={S.rt}
                onChange={(event) => onReminder(event.target.value)}
              />
            </div>
          </div>

          <button
            className="ri settings-action mfs-list-row"
            type="button"
            role="switch"
            aria-checked={isNotificationsActive}
            disabled={notificationBlocked || notificationUnavailable}
            onClick={() => {
              triggerHaptic("selection");
              onToggleNotifications?.();
            }}
          >
            <i className="ic mfs-row-icon" style={{ "--c": "#10b981" }}>
              <Icon n="bell" />
            </i>
            <span className="nm">
              <b>Built-in notifications</b>
              <small>{notificationLabel}</small>
            </span>
            <span
              className={"sw " + (isNotificationsActive ? "on" : "")}
              aria-hidden="true"
            />
          </button>

          {onTestNotification && (
            <button
              className="ri settings-action mfs-list-row"
              type="button"
              onClick={() => {
                triggerHaptic("light");
                onTestNotification();
              }}
            >
              <i className="ic mfs-row-icon" style={{ "--c": "#3b82f6" }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M22 2 11 13" />
                  <path d="m22 2-7 20-4-9-9-4 20-7z" />
                </svg>
              </i>
              <span className="nm">
                <b>Send test notification</b>
                <small>Preview banner &amp; alert tone</small>
              </span>
              <span className="settings-chevron" aria-hidden="true">
                <Icon n="r" />
              </span>
            </button>
          )}
        </div>
        <p
          className="settings-note mfs-card-footnote"
          role="status"
          aria-live="polite"
        >
          {notificationStatus ||
            (!isNative && pushBackendConfigured && !profile?.connected
              ? "Sign in to enable closed-app background reminders."
              : "Sends closed-app reminders for daily tracking, upcoming & due bills, weekly summaries, and monthly overviews.")}
        </p>
      </section>

      <section className="card app-settings-card app-settings-data-card mfs-card-list">
        <h2>Data &amp; backups</h2>
        <div className="mfs-card-rows">
          <button
            className="ri settings-action app-settings-minimal-item mfs-list-row"
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setStatusTarget("data");
              onBackupDownload?.();
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{ "--c": "#5b73d9" }}
            >
              <Icon n="backup" />
            </i>
            <span className="nm">
              <b>Export JSON backup</b>
              <small>Unencrypted full data file</small>
            </span>
            <span className="settings-chevron" aria-hidden="true">
              <Icon n="r" />
            </span>
          </button>

          <button
            className="ri settings-action app-settings-minimal-item mfs-list-row"
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setStatusTarget("data");
              onEncryptedBackupDownload?.();
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{ "--c": "#10b981" }}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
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
            </i>
            <span className="nm">
              <b>Export encrypted backup</b>
              <small>Password-protected AES-256 file</small>
            </span>
            <span className="settings-chevron" aria-hidden="true">
              <Icon n="r" />
            </span>
          </button>

          <button
            className="ri settings-action app-settings-minimal-item mfs-list-row"
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setStatusTarget("data");
              onExpensesCsv?.();
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{ "--c": "#2f9a6b" }}
            >
              <Icon n="csv" />
            </i>
            <span className="nm">
              <b>Export expenses CSV</b>
              <small>Spreadsheet for Excel or Sheets</small>
            </span>
            <span className="settings-chevron" aria-hidden="true">
              <Icon n="r" />
            </span>
          </button>

          <button
            className="ri settings-action app-settings-minimal-item mfs-list-row"
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setStatusTarget("data");
              onBackupRestore?.();
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{ "--c": "#8a6fd1" }}
            >
              <Icon n="restore" />
            </i>
            <span className="nm">
              <b>Restore from backup</b>
              <small>Import a saved .json or encrypted file</small>
            </span>
            <span className="settings-chevron" aria-hidden="true">
              <Icon n="r" />
            </span>
          </button>

          <button
            className={`ri settings-action app-settings-minimal-item mfs-list-row${reconcileExpanded ? " is-expanded" : ""}`}
            type="button"
            aria-expanded={reconcileExpanded}
            onClick={() => {
              triggerHaptic("selection");
              const next = !reconcileExpanded;
              setReconcileExpanded(next);
              if (next && profile?.connected) {
                onVerifySqlAndSync?.();
              }
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{
                "--c": reconciliation.isBalanced ? "#10b981" : "#f59e0b",
              }}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </i>
            <span className="nm">
              <b>Ledger reconciliation check</b>
              <small>
                {reconciliation.isBalanced
                  ? reconciliation.hasMixedCurrencies &&
                    reconciliation.currencyTotals
                    ? Object.entries(reconciliation.currencyTotals)
                        .map(([code, vals]) =>
                          formatAmountWithCurrency(
                            vals.currentBalance || 0,
                            code,
                          ),
                        )
                        .join(" · ")
                    : `Opening + Credits − Debits = ${money(reconciliation.totalCurrentBalance || 0)}`
                  : `${reconciliation.discrepancyCount} account discrepancy detected`}
              </small>
            </span>
            <span
              className={`settings-inline-action mfs-status-pill${reconciliation.isBalanced ? " is-active" : ""}`}
            >
              {reconciliation.isBalanced && (
                <span className="mfs-status-pill-dot" aria-hidden="true" />
              )}
              {reconciliation.isBalanced ? "Balanced" : "Mismatch"}
            </span>
          </button>
        </div>

        {reconcileExpanded && (
          <div
            className="mfs-reconcile-panel"
            role="region"
            aria-label="Ledger reconciliation details"
          >
            {reconciliation.hasMixedCurrencies ? (
              <div
                className="hint"
                style={{
                  margin: "0 0 10px",
                  textAlign: "left",
                  fontSize: "12px",
                }}
              >
                Multi-currency wallets detected ({reconciliation.currencies?.join(", ")}). Each account is reconciled in its own currency below.
              </div>
            ) : (
              <div className="mfs-reconcile-formula">
                <div>
                  <span>Opening</span>
                  <b>{money(reconciliation.totalOpening || 0)}</b>
                </div>
                <span className="mfs-reconcile-op">+</span>
                <div>
                  <span>Credits</span>
                  <b className="is-credit">
                    {money(reconciliation.totalCredits || 0)}
                  </b>
                </div>
                <span className="mfs-reconcile-op">−</span>
                <div>
                  <span>Debits</span>
                  <b className="is-debit">
                    {money(reconciliation.totalDebits || 0)}
                  </b>
                </div>
                <span className="mfs-reconcile-op">=</span>
                <div>
                  <span>Current</span>
                  <b>{money(reconciliation.totalCurrentBalance || 0)}</b>
                </div>
              </div>
            )}
            {reconcileAccounts.length > 0 && (
              <div className="mfs-reconcile-accounts">
                {reconcileAccounts.map((acc) => (
                  <div key={acc.id} className="mfs-reconcile-acct-row">
                    <div className="mfs-reconcile-acct-meta">
                      <b>{acc.name}</b>
                      <small>
                        {formatAmountWithCurrency(
                          acc.opening,
                          acc.currency || "BDT",
                        )}{" "}
                        +{" "}
                        {formatAmountWithCurrency(
                          acc.credits,
                          acc.currency || "BDT",
                        )}{" "}
                        −{" "}
                        {formatAmountWithCurrency(
                          acc.debits,
                          acc.currency || "BDT",
                        )}
                      </small>
                    </div>
                    <div className="mfs-reconcile-acct-bal">
                      <b>
                        {formatAmountWithCurrency(
                          acc.currentBalance,
                          acc.currency || "BDT",
                        )}
                      </b>
                      <span
                        className={`mfs-reconcile-badge${acc.isBalanced ? " is-ok" : " is-warn"}`}
                      >
                        {acc.isBalanced
                          ? "✓ OK"
                          : `Δ ${formatAmountWithCurrency(acc.discrepancy, acc.currency || "BDT")}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {profile?.connected && (
              <div
                className="mfs-reconcile-accounts"
                style={{
                  marginTop: "8px",
                  borderTop: "1px solid var(--line, rgba(128,128,128,0.14))",
                  paddingTop: "10px",
                }}
              >
                <div className="mfs-reconcile-acct-row">
                  <div className="mfs-reconcile-acct-meta">
                    <b>Supabase SQL &amp; Cloud Sync</b>
                    <small>
                      {sqlHealthChecking
                        ? "Syncing & verifying Supabase SQL schema…"
                        : sqlHealth?.allPassed
                          ? `SQL v${sqlHealth.schemaVersion || "2026.11.17"} active · Cloud current ${money(sqlHealth?.cloudReconciliation?.totalCurrentBalance ?? reconciliation.totalCurrentBalance ?? 0)}`
                          : sqlHealth?.installed
                            ? "Partial SQL schema detected — run 20261117 migration in Supabase"
                            : "Tap Verify to check Supabase SQL installation & sync"}
                    </small>
                  </div>
                  <div className="mfs-reconcile-acct-bal">
                    <button
                      type="button"
                      className={`mfs-reconcile-badge ${sqlHealth?.allPassed && Math.abs((sqlHealth?.cloudReconciliation?.totalCurrentBalance ?? reconciliation.totalCurrentBalance ?? 0) - (reconciliation.totalCurrentBalance || 0)) < 0.01 ? "is-ok" : "is-warn"}`}
                      style={{
                        border: "none",
                        cursor: "pointer",
                        font: "inherit",
                      }}
                      disabled={sqlHealthChecking}
                      onClick={() => {
                        triggerHaptic("light");
                        onVerifySqlAndSync?.();
                      }}
                    >
                      {sqlHealthChecking
                        ? "Checking…"
                        : sqlHealth?.allPassed &&
                            Math.abs(
                              (sqlHealth?.cloudReconciliation
                                ?.totalCurrentBalance ??
                                reconciliation.totalCurrentBalance ??
                                0) - (reconciliation.totalCurrentBalance || 0),
                            ) < 0.01
                          ? "✓ SQL & Cloud OK"
                          : "Sync & Verify"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {backupStatus && statusTarget !== "checkpoint" && (
          <p
            className="settings-status mfs-card-footnote"
            role="status"
            aria-live="polite"
          >
            {backupStatus}
          </p>
        )}
      </section>

      <section className="card app-settings-card mfs-card-list">
        <h2>Cloud backup checkpoints</h2>
        <div className="mfs-card-rows">
          <button
            className="ri settings-action app-settings-minimal-item mfs-list-row"
            type="button"
            disabled={checkpointBusyId === "creating"}
            onClick={() => {
              triggerHaptic("light");
              setStatusTarget("checkpoint");
              setCheckpointsExpanded(true);
              onCreateCheckpoint?.();
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{ "--c": "#10b981" }}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
            </i>
            <span className="nm">
              <b>
                {checkpointBusyId === "creating"
                  ? "Saving checkpoint…"
                  : "Save checkpoint now"}
              </b>
              <small>
                {profile?.connected
                  ? "Automatic daily & pre-restore cloud snapshots"
                  : "Automatic daily & pre-restore device snapshots"}
              </small>
            </span>
            <span className="settings-inline-action mfs-status-pill is-active">
              <span className="mfs-status-pill-dot" aria-hidden="true" />
              Snapshot
            </span>
          </button>

          <button
            className={`ri settings-action app-settings-minimal-item mfs-list-row${checkpointsExpanded ? " is-expanded" : ""}`}
            type="button"
            aria-expanded={checkpointsExpanded}
            onClick={() => {
              triggerHaptic("selection");
              const next = !checkpointsExpanded;
              setCheckpointsExpanded(next);
              if (next) {
                onRefreshCheckpoints?.();
              }
            }}
          >
            <i
              className="ic is-minimal mfs-row-icon"
              style={{ "--c": "#6366f1" }}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                <polyline points="12 7 12 12 15 15" />
              </svg>
            </i>
            <span className="nm">
              <b>Recovery checkpoints ({backupCheckpoints.length})</b>
              <small>
                {checkpointsLoading
                  ? "Loading saved snapshots…"
                  : backupCheckpoints.length > 0
                    ? "Roll back balances & activity in one tap"
                    : "No snapshots yet · Tap above to save one"}
              </small>
            </span>
            <span
              className={`settings-chevron${checkpointsExpanded ? " is-expanded" : ""}`}
              aria-hidden="true"
            >
              <Icon n="r" />
            </span>
          </button>
        </div>

        {checkpointsExpanded && (
          <div
            className="mfs-checkpoints-list"
            role="region"
            aria-label="Saved backup checkpoints"
          >
            {backupCheckpoints.length === 0 ? (
              <p className="mfs-checkpoints-empty">
                {checkpointsLoading
                  ? "Fetching checkpoints…"
                  : "No checkpoints recorded yet. Spend automatically saves a daily snapshot and a safety snapshot before every restore."}
              </p>
            ) : (
              backupCheckpoints.slice(0, 12).map((cp) => {
                const cpType = cp.checkpointType || "daily";
                const typeBadge =
                  cpType === "pre_restore" || cpType === "pre_overwrite"
                    ? "Pre-Restore"
                    : cpType === "manual"
                      ? "Manual"
                      : "Daily";
                const dateLabel = cp.createdAt
                  ? new Date(cp.createdAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })
                  : cp.checkpointDate || "Snapshot";
                const summary = cp.ledgerSummary || {};
                const totalBal =
                  summary.totalCurrentBalance !== undefined
                    ? summary.totalCurrentBalance
                    : null;
                const isRestoring = checkpointBusyId === String(cp.id);
                return (
                  <div key={cp.id} className="mfs-checkpoint-item">
                    <div className="mfs-checkpoint-meta">
                      <div className="mfs-checkpoint-title-row">
                        <b>{dateLabel}</b>
                        <span className={`mfs-checkpoint-badge is-${cpType}`}>
                          {typeBadge}
                        </span>
                      </div>
                      <small>
                        {cp.cardCount ?? summary.cardCount ?? 0} cards ·{" "}
                        {cp.expenseCount ?? summary.expenseCount ?? 0} expenses
                        {totalBal !== null ? ` · ${money(totalBal)}` : ""}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="mfs-checkpoint-restore-btn"
                      disabled={Boolean(checkpointBusyId)}
                      onClick={() => {
                        triggerHaptic("selection");
                        setStatusTarget("checkpoint");
                        onRestoreCheckpoint?.(cp);
                      }}
                    >
                      {isRestoring ? "Restoring…" : "Restore"}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {backupStatus && statusTarget === "checkpoint" && (
          <p
            className="settings-status mfs-card-footnote"
            role="status"
            aria-live="polite"
          >
            {backupStatus}
          </p>
        )}
      </section>

      <section className="card app-settings-card mfs-card-list">
        <h2>App updates</h2>
        <div className="mfs-card-rows">
          {isAndroidPlatform() && canInstallAndroidApp && (
            <button
              className="ri settings-action mfs-list-row"
              type="button"
              disabled={installingAndroidApp}
              onClick={async () => {
                triggerHaptic("selection");
                setInstallingAndroidApp(true);
                try {
                  const res = await window.__spendPromptInstall?.();
                  if (res?.outcome === "accepted") {
                    setCanInstallAndroidApp(false);
                    onToast?.("Installing Spend on your Android home screen…");
                  }
                } finally {
                  setInstallingAndroidApp(false);
                }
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
                  <path d="M12 3v12" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M5 21h14" />
                </svg>
              </i>
              <span className="nm">
                <b>Install Android app</b>
                <small>Add native WebAPK to your home screen</small>
              </span>
              <span className="settings-inline-action mfs-status-pill is-active">
                {installingAndroidApp ? "Installing…" : "Install"}
              </span>
            </button>
          )}
          <button
            className="ri settings-action mfs-list-row"
            type="button"
            disabled={checkingForUpdate}
            onClick={async () => {
              triggerHaptic("selection");
              if (updateAvailable) {
                onOpenUpdateModal?.();
                return;
              }
              if (onCheckForUpdates) {
                const found = await onCheckForUpdates();
                if (!found) {
                  onToast?.(
                    navigator.onLine
                      ? `You’re on the latest version (v${currentVersion})`
                      : "Offline — connect to the internet to check for updates",
                  );
                }
              }
            }}
          >
            <i
              className="ic mfs-row-icon"
              style={{ "--c": updateAvailable ? "#10b981" : "#3b82f6" }}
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
                <path d="M12 16V8" />
                <path d="m8.5 11.5 3.5-3.5 3.5 3.5" />
                <circle cx="12" cy="12" r="9" />
              </svg>
            </i>
            <span className="nm">
              <b>
                {updateAvailable
                  ? "Update available"
                  : checkingForUpdate
                    ? "Checking for updates…"
                    : "Check for updates"}
              </b>
              <small>
                {updateAvailable
                  ? updateInfo?.version
                    ? `Spend v${updateInfo.version} is ready to install`
                    : "A new version is ready to install"
                  : checkingForUpdate
                    ? "Checking for new releases…"
                    : `Installed version v${currentVersion}`}
              </small>
            </span>
            <span
              className={`settings-inline-action mfs-status-pill${updateAvailable ? " is-active" : ""}`}
            >
              {updateAvailable && (
                <span className="mfs-status-pill-dot" aria-hidden="true" />
              )}
              {updateAvailable
                ? "Update"
                : checkingForUpdate
                  ? "Checking…"
                  : updateCheckStatus.startsWith("You’re up to date")
                    ? "Up to date"
                    : "Check"}
            </span>
          </button>
        </div>
        <p
          className="settings-note mfs-card-footnote"
          role="status"
          aria-live="polite"
        >
          {updateCheckStatus ||
            (updateAvailable
              ? "Tap above to open the update prompt and install the latest version."
              : `Spend v${currentVersion} · Manually check anytime if you skipped an update prompt or missed earlier releases.`)}
        </p>
      </section>
    </div>
  );
}

