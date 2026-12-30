import { useCallback, useEffect, useRef, useState } from "react";
import {
  computeAccountBalances,
  currentMonth,
  emptyAccountData,
  isPhantomAutoReconstructedCard,
  isSavingsCard,
  loadAccountData,
  loadBudgets,
  loadExpenses,
  loadRecurringSchedules,
  localDate,
  mergeDeletedRecords,
  normalizeDeletedRecords,
  readStorage,
  recordUpdatedAt,
  roundMoney,
  STORAGE_KEYS,
  writeStorage,
} from "../data.js";

export const LOCAL_DATA_OWNER_KEY = "spend-local-data-owner-v1";
export const LOCAL_USER_SNAPSHOTS_KEY = "spend-local-user-snapshots-v1";
export const BUDGET_UPDATED_AT_KEY = STORAGE_KEYS.budgetUpdatedAt;
export const LAST_BACKUP_AT_KEY = "spend-last-backup-at-v1";
export const WELCOME_SEEN_STORAGE_KEY = "spend:welcome-seen";
export const NOTIF_PROMPT_DISMISSED_KEY = "spend-notif-prompt-dismissed-v1";
let welcomeSeenInMemory = false;

export function readWelcomeSeen() {
  if (welcomeSeenInMemory) return true;
  try {
    if (localStorage.getItem(WELCOME_SEEN_STORAGE_KEY) === "1") {
      welcomeSeenInMemory = true;
      return true;
    }
  } catch {
    // Fall back to in-memory state when localStorage is unavailable.
  }
  return false;
}

export function markWelcomeSeen() {
  welcomeSeenInMemory = true;
  try {
    localStorage.setItem(WELCOME_SEEN_STORAGE_KEY, "1");
  } catch {
    // In-memory fallback keeps the welcome flow from looping in this session.
  }
}

export function isDevForcedWelcome() {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("welcome") === "1";
  } catch {
    return false;
  }
}

export function loadTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === "dark" || saved === "light" || saved === "auto") return saved;
    return "auto";
  } catch {
    return "auto";
  }
}

export function getSystemDarkPreference() {
  try {
    return (
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches)
    );
  } catch {
    return false;
  }
}

export function loadCurrency() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.currency);
    return saved && /^[A-Z]{3}$/.test(saved) ? saved : "USD";
  } catch {
    return "USD";
  }
}

export function isValidReminderTime(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function loadReminderTime() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.reminderTime);
    return isValidReminderTime(saved) ? saved : "09:00";
  } catch {
    return "09:00";
  }
}

export function loadLocalProfileName() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.profileName);
    return typeof saved === "string" ? capitalizeFirst(saved) : "";
  } catch {
    return "";
  }
}

export function isValidAvatarValue(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    (trimmed.startsWith("data:image/") || trimmed.startsWith("https://")) &&
    trimmed.length < 350000
  );
}

export function loadProfileAvatar() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.profileAvatar);
    return isValidAvatarValue(saved) ? saved.trim() : "";
  } catch {
    return "";
  }
}

export function loadProfileUpdatedAt() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEYS.profileUpdatedAt));
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

export function userAvatarUrl(user) {
  const metadata = user?.user_metadata ?? {};
  const raw = metadata.avatar_url || metadata.picture || "";
  return isValidAvatarValue(raw) ? raw.trim() : "";
}

export function capitalizeFirst(value) {
  const characters = Array.from(String(value ?? "").trim());
  if (!characters.length) return "";
  characters[0] = characters[0].toLocaleUpperCase();
  return characters.join("");
}

export function accountName(accountId, cards = []) {
  if (!accountId || accountId === "cash") return "Cash";
  const customCard = Array.isArray(cards)
    ? cards.find((c) => c?.id === accountId)
    : null;
  if (customCard?.name) return customCard.name;
  return accountId || "Account";
}

export function userDisplayName(user) {
  const metadata = user?.user_metadata ?? {};
  const profileName = [
    metadata.first_name || metadata.given_name,
    metadata.last_name || metadata.family_name,
  ]
    .filter((part) => typeof part === "string" && part.trim())
    .join(" ");
  const name =
    metadata.full_name || metadata.name || profileName || metadata.username;
  if (typeof name === "string" && name.trim()) return capitalizeFirst(name);
  return capitalizeFirst(user?.email?.split("@")[0] || "Account");
}

export function profileInitial(name) {
  return (
    Array.from(
      String(name || "")
        .trim()
        .split(/\s+/)[0] || "A",
    )[0]?.toLocaleUpperCase() || "A"
  );
}

export function shiftMonth(monthValue, offset) {
  const [year, month] = (monthValue || currentMonth()).split("-").map(Number);
  const shifted = new Date(year, month - 1 + offset, 1);
  return localDate(shifted).slice(0, 7);
}

export function isRecordDeleted(changes, id) {
  return changes?.[id]?.deleted === true;
}

export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\t\r ]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function preferLocalRecord(local, cloud, preferLocalOnTie = true) {
  const localUpdatedAt = recordUpdatedAt(local);
  const cloudUpdatedAt = recordUpdatedAt(cloud);
  return (
    localUpdatedAt > cloudUpdatedAt ||
    (localUpdatedAt === cloudUpdatedAt && preferLocalOnTie)
  );
}

export function normalizeBudgetUpdatedAt(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([month, updatedAt]) => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
      const timestamp = recordUpdatedAt({ updatedAt });
      return [[month, timestamp]];
    }),
  );
}

export function mergeBudgetValues(
  cloudBudgets,
  localBudgets,
  cloudUpdatedAt,
  localUpdatedAt,
  deletedChanges,
  preferLocalOnTie,
) {
  const budgets = {};
  const updatedAt = {};
  const months = new Set([
    ...Object.keys(cloudBudgets),
    ...Object.keys(localBudgets),
  ]);
  for (const month of months) {
    const hasCloud = Object.hasOwn(cloudBudgets, month);
    const hasLocal = Object.hasOwn(localBudgets, month);
    const cloudTime = cloudUpdatedAt[month] ?? 0;
    const localTime = localUpdatedAt[month] ?? 0;
    const chooseLocal =
      hasLocal &&
      (!hasCloud ||
        localTime > cloudTime ||
        (localTime === cloudTime && preferLocalOnTie));
    const winningTime = chooseLocal ? localTime : cloudTime;
    const tombstone = deletedChanges?.[month];
    if (tombstone?.deleted) {
      const tombstoneTime = Number(tombstone.updatedAt) || 0;
      if (winningTime === 0 || tombstoneTime >= winningTime) {
        continue;
      }
    }
    if (chooseLocal) {
      budgets[month] = localBudgets[month];
      updatedAt[month] = localTime;
    } else if (hasCloud) {
      budgets[month] = cloudBudgets[month];
      updatedAt[month] = cloudTime;
    }
  }
  return { budgets, updatedAt };
}

export function mergeRecords(
  cloudRecords,
  localRecords,
  deletedChanges = {},
  preferLocalOnTie = true,
) {
  const records = new Map(cloudRecords.map((record) => [record.id, record]));
  for (const record of localRecords) {
    const cloudRecord = records.get(record.id);
    if (!cloudRecord) {
      if (preferLocalOnTie) {
        records.set(record.id, record);
      }
    } else if (preferLocalRecord(record, cloudRecord, preferLocalOnTie)) {
      records.set(record.id, record);
    }
  }
  return [...records.values()].filter(
    (record) => !isRecordDeleted(deletedChanges, record.id),
  );
}

export function stripCloudRemovedRecordsFromLocal(local, previousCloud, remoteData) {
  if (!local || !previousCloud || !remoteData) return local;
  const prevTxMap = new Map(
    (previousCloud?.accountData?.transactions || [])
      .filter((t) => t?.id)
      .map((t) => [t.id, t]),
  );
  const remoteTxIds = new Set(
    (remoteData?.accountData?.transactions || [])
      .map((t) => t?.id)
      .filter(Boolean),
  );
  const prevExpMap = new Map(
    (previousCloud?.expenses || []).filter((e) => e?.id).map((e) => [e.id, e]),
  );
  const remoteExpIds = new Set(
    (remoteData?.expenses || []).map((e) => e?.id).filter(Boolean),
  );
  const filteredLocalTx = (local?.accountData?.transactions || []).filter(
    (tx) => {
      if (!tx?.id || remoteTxIds.has(tx.id)) return true;
      const prevTx = prevTxMap.get(tx.id);
      if (!prevTx) return true;
      return recordUpdatedAt(tx) > recordUpdatedAt(prevTx);
    },
  );
  const filteredLocalExp = (local?.expenses || []).filter((exp) => {
    if (!exp?.id || remoteExpIds.has(exp.id)) return true;
    const prevExp = prevExpMap.get(exp.id);
    if (!prevExp) return true;
    return recordUpdatedAt(exp) > recordUpdatedAt(prevExp);
  });
  return {
    ...local,
    expenses: filteredLocalExp,
    accountData: {
      ...local.accountData,
      transactions: filteredLocalTx,
    },
  };
}

export function expenseOccurrenceKey(expense) {
  return expense.recurringId
    ? `recurring:${expense.recurringId}:${expense.date}`
    : null;
}

export function mergeExpenseRecords(
  cloudExpenses,
  localExpenses,
  deletedChanges,
  preferLocalOnTie = true,
) {
  const localIds = new Set(localExpenses.map((expense) => expense.id));
  const byId = mergeRecords(cloudExpenses, localExpenses, {}, preferLocalOnTie);
  const records = new Map();
  for (const expense of byId) {
    const occurrenceKey = expenseOccurrenceKey(expense);
    if (
      isRecordDeleted(deletedChanges, expense.id) ||
      (occurrenceKey && isRecordDeleted(deletedChanges, occurrenceKey))
    )
      continue;
    const key = occurrenceKey ?? `expense:${expense.id}`;
    const current = records.get(key);
    const isLocal = localIds.has(expense.id);
    if (
      !current ||
      recordUpdatedAt(expense) > recordUpdatedAt(current.expense) ||
      (recordUpdatedAt(expense) === recordUpdatedAt(current.expense) &&
        preferLocalOnTie &&
        isLocal &&
        !current.isLocal)
    ) {
      records.set(key, { expense, isLocal });
    }
  }
  return [...records.values()].map(({ expense }) => expense);
}

export function hasMeaningfulLocalData(data) {
  return (
    data.expenses.length > 0 ||
    Object.keys(data.budgets).length > 0 ||
    data.recurringSchedules.length > 0 ||
    data.accountData.transactions.length > 0 ||
    hasMeaningfulAccountSettings(data.accountData.settings) ||
    Object.values(normalizeDeletedRecords(data.deletedRecords)).some(
      (changes) => Object.keys(changes).length > 0,
    ) ||
    (isValidReminderTime(data.reminderTime) && data.reminderTime !== "09:00") ||
    Boolean(typeof data.profileName === "string" && data.profileName.trim()) ||
    isValidAvatarValue(data.profileAvatar)
  );
}

export function hasMeaningfulAccountSettings(settings) {
  if (!settings) return false;
  const cards = Array.isArray(settings.cards) ? settings.cards : [];
  const balances = settings.balances || {};
  return (
    settings.configured === true ||
    settings.cardsConfigured === true ||
    cards.length > 0 ||
    Object.values(balances).some((val) => Number(val) !== 0)
  );
}

export function areAccountSettingsEqual(left, right) {
  if (!left || !right) return false;
  return (
    left.startDate === right.startDate &&
    Boolean(left.configured) === Boolean(right.configured) &&
    Boolean(left.cardsConfigured) === Boolean(right.cardsConfigured) &&
    (left.primaryCardId || "") === (right.primaryCardId || "") &&
    JSON.stringify(
      stableSnapshotValue(left.openingBalances || left.balances || {}),
    ) ===
      JSON.stringify(
        stableSnapshotValue(right.openingBalances || right.balances || {}),
      ) &&
    JSON.stringify(stableSnapshotValue(left.currentBalances || {})) ===
      JSON.stringify(stableSnapshotValue(right.currentBalances || {})) &&
    JSON.stringify(stableSnapshotValue(left.cards || [])) ===
      JSON.stringify(stableSnapshotValue(right.cards || []))
  );
}

export function stableSnapshotValue(value) {
  if (Array.isArray(value)) return value.map(stableSnapshotValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, stableSnapshotValue(value[key])]),
  );
}

export function areCloudSnapshotsEqual(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  if (
    left.theme !== right.theme ||
    left.targetCurrency !== right.targetCurrency ||
    left.reminderTime !== right.reminderTime ||
    left.profileName !== right.profileName ||
    left.profileAvatar !== right.profileAvatar ||
    (left.profileUpdatedAt || 0) !== (right.profileUpdatedAt || 0)
  ) {
    return false;
  }
  const leftExp = left.expenses || [];
  const rightExp = right.expenses || [];
  const leftRec = left.recurringSchedules || [];
  const rightRec = right.recurringSchedules || [];
  const leftTx = left.accountData?.transactions || [];
  const rightTx = right.accountData?.transactions || [];
  const leftCards = left.accountData?.settings?.cards || [];
  const rightCards = right.accountData?.settings?.cards || [];
  if (
    leftExp.length !== rightExp.length ||
    leftRec.length !== rightRec.length ||
    leftTx.length !== rightTx.length ||
    leftCards.length !== rightCards.length
  ) {
    return false;
  }
  const sliceEq = (a, b) =>
    a === b ||
    JSON.stringify(stableSnapshotValue(a)) ===
      JSON.stringify(stableSnapshotValue(b));
  return (
    sliceEq(left.budgets, right.budgets) &&
    sliceEq(left.budgetUpdatedAt, right.budgetUpdatedAt) &&
    sliceEq(leftExp, rightExp) &&
    sliceEq(leftRec, rightRec) &&
    sliceEq(left.accountData, right.accountData) &&
    sliceEq(left.deletedRecords, right.deletedRecords)
  );
}

export function hasMeaningfulLocalAccountSettings(data) {
  return hasMeaningfulAccountSettings(data.accountData.settings);
}

export function mergeAccountSettings(
  localSettings = {},
  cloudSettings = {},
  deletedRecords = {},
  preferLocal = true,
) {
  const localCards = Array.isArray(localSettings.cards)
    ? localSettings.cards.filter((c) => !isPhantomAutoReconstructedCard(c))
    : [];
  const cloudCards = Array.isArray(cloudSettings.cards)
    ? cloudSettings.cards.filter((c) => !isPhantomAutoReconstructedCard(c))
    : [];
  const deletedCardTombstones = deletedRecords.cards || {};
  const cloudHasConfiguredCards = Boolean(
    cloudSettings.cardsConfigured || cloudCards.length > 0,
  );

  // Reconcile singleton Savings Vault across local and cloud if they have different IDs
  const remappedAccountIds = {};
  const localSavingsCard = localCards.find(isSavingsCard);
  const cloudSavingsCard = cloudCards.find(isSavingsCard);
  let winningSavingsId = null;
  if (
    localSavingsCard &&
    cloudSavingsCard &&
    localSavingsCard.id !== cloudSavingsCard.id
  ) {
    const localWinsSavings = preferLocal
      ? preferLocalRecord(localSavingsCard, cloudSavingsCard, true)
      : recordUpdatedAt(localSavingsCard) > recordUpdatedAt(cloudSavingsCard);
    if (localWinsSavings) {
      winningSavingsId = localSavingsCard.id;
      remappedAccountIds[cloudSavingsCard.id] = localSavingsCard.id;
    } else {
      winningSavingsId = cloudSavingsCard.id;
      remappedAccountIds[localSavingsCard.id] = cloudSavingsCard.id;
    }
  }

  const localSettingsTime = recordUpdatedAt(localSettings);
  const cloudSettingsTime = recordUpdatedAt(cloudSettings);
  const seedLocalFirst = preferLocal
    ? localSettingsTime >= cloudSettingsTime || !cloudHasConfiguredCards
    : false;
  const cardMap = new Map();
  if (seedLocalFirst) {
    for (const card of localCards) {
      if (!card?.id) continue;
      if (remappedAccountIds[card.id]) continue;
      const tombstone = deletedCardTombstones[card.id];
      const cardTime = recordUpdatedAt(card);
      if (tombstone?.deleted && tombstone.updatedAt >= cardTime) continue;
      cardMap.set(card.id, card);
    }
    for (const card of cloudCards) {
      if (!card?.id) continue;
      if (remappedAccountIds[card.id]) continue;
      const tombstone = deletedCardTombstones[card.id];
      const cardTime = recordUpdatedAt(card);
      if (tombstone?.deleted && tombstone.updatedAt >= cardTime) continue;
      const localCard = cardMap.get(card.id);
      if (!localCard) {
        cardMap.set(card.id, card);
      } else if (!preferLocalRecord(localCard, card, preferLocal)) {
        cardMap.set(card.id, card);
      }
    }
  } else {
    for (const card of cloudCards) {
      if (!card?.id) continue;
      if (remappedAccountIds[card.id]) continue;
      const tombstone = deletedCardTombstones[card.id];
      const cardTime = recordUpdatedAt(card);
      if (tombstone?.deleted && tombstone.updatedAt >= cardTime) continue;
      cardMap.set(card.id, card);
    }
    for (const card of localCards) {
      if (!card?.id) continue;
      if (remappedAccountIds[card.id]) continue;
      const tombstone = deletedCardTombstones[card.id];
      const cardTime = recordUpdatedAt(card);
      if (tombstone?.deleted && tombstone.updatedAt >= cardTime) continue;
      const cloudCard = cardMap.get(card.id);
      if (!cloudCard) {
        if (
          preferLocal ||
          !cloudHasConfiguredCards ||
          (cardTime > 0 && cardTime > cloudSettingsTime)
        ) {
          cardMap.set(card.id, card);
        }
      } else if (preferLocalRecord(card, cloudCard, preferLocal)) {
        cardMap.set(card.id, card);
      }
    }
  }

  const localBalances =
    localSettings.openingBalances &&
    typeof localSettings.openingBalances === "object" &&
    Object.keys(localSettings.openingBalances).length > 0
      ? localSettings.openingBalances
      : localSettings.balances && typeof localSettings.balances === "object"
        ? localSettings.balances
        : {};
  const cloudBalances =
    cloudSettings.openingBalances &&
    typeof cloudSettings.openingBalances === "object" &&
    Object.keys(cloudSettings.openingBalances).length > 0
      ? cloudSettings.openingBalances
      : cloudSettings.balances && typeof cloudSettings.balances === "object"
        ? cloudSettings.balances
        : {};

  const resolveCardBalance = (cardId, cardObj, balancesObj) => {
    const hasBalKey =
      Object.hasOwn(balancesObj, cardId) &&
      balancesObj[cardId] !== undefined &&
      balancesObj[cardId] !== null &&
      Number.isFinite(Number(balancesObj[cardId]));
    const hasCardInit =
      cardObj?.initialBalance !== undefined &&
      cardObj?.initialBalance !== null &&
      String(cardObj.initialBalance).trim() !== "" &&
      Number.isFinite(Number(cardObj.initialBalance));
    if (hasBalKey) return roundMoney(Math.max(0, Number(balancesObj[cardId])));
    if (hasCardInit)
      return roundMoney(Math.max(0, Number(cardObj.initialBalance)));
    return 0;
  };

  const mergedBalances = {};
  for (const [id, winningCard] of cardMap.entries()) {
    const localCard =
      localCards.find((c) => c?.id === id) ||
      (winningSavingsId === id ? localSavingsCard : null);
    const cloudCard =
      cloudCards.find((c) => c?.id === id) ||
      (winningSavingsId === id ? cloudSavingsCard : null);

    const localBalKey =
      localCard && Object.hasOwn(localBalances, localCard.id)
        ? localCard.id
        : id;
    const cloudBalKey =
      cloudCard && Object.hasOwn(cloudBalances, cloudCard.id)
        ? cloudCard.id
        : id;

    if (localCard && cloudCard) {
      const useLocal = preferLocalRecord(localCard, cloudCard, preferLocal);
      mergedBalances[id] = useLocal
        ? resolveCardBalance(localBalKey, localCard, localBalances)
        : resolveCardBalance(cloudBalKey, cloudCard, cloudBalances);
    } else if (cloudCard) {
      mergedBalances[id] = resolveCardBalance(
        cloudBalKey,
        cloudCard,
        cloudBalances,
      );
    } else if (localCard) {
      mergedBalances[id] = resolveCardBalance(
        localBalKey,
        localCard,
        localBalances,
      );
    } else {
      mergedBalances[id] = roundMoney(
        Math.max(0, Number(winningCard?.initialBalance) || 0),
      );
    }
  }

  const localTime = recordUpdatedAt(localSettings);
  const cloudTime = recordUpdatedAt(cloudSettings);
  const preferLocalCards = preferLocal
    ? localTime >= cloudTime || !cloudHasConfiguredCards
    : false;
  const primaryCards = preferLocalCards ? localCards : cloudCards;
  const secondaryCards = preferLocalCards ? cloudCards : localCards;

  const orderedCardIds = [];
  const seenIds = new Set();
  for (const card of primaryCards) {
    const mappedId = remappedAccountIds[card?.id] || card?.id;
    if (mappedId && cardMap.has(mappedId) && !seenIds.has(mappedId)) {
      orderedCardIds.push(mappedId);
      seenIds.add(mappedId);
    }
  }
  for (const card of secondaryCards) {
    const mappedId = remappedAccountIds[card?.id] || card?.id;
    if (mappedId && cardMap.has(mappedId) && !seenIds.has(mappedId)) {
      orderedCardIds.push(mappedId);
      seenIds.add(mappedId);
    }
  }
  for (const id of cardMap.keys()) {
    if (!seenIds.has(id)) {
      orderedCardIds.push(id);
      seenIds.add(id);
    }
  }
  const rawMergedCards = orderedCardIds.map((id) => {
    const card = cardMap.get(id);
    return {
      ...card,
      initialBalance:
        mergedBalances[id] ?? roundMoney(Number(card?.initialBalance) || 0),
    };
  });
  const preferredPrimaryId = preferLocalCards
    ? localSettings.primaryCardId || cloudSettings.primaryCardId
    : cloudSettings.primaryCardId || localSettings.primaryCardId;
  const mappedPreferredPrimaryId =
    (preferredPrimaryId && remappedAccountIds[preferredPrimaryId]) ||
    preferredPrimaryId;
  const resolvedPrimaryCardId =
    (typeof mappedPreferredPrimaryId === "string" &&
      cardMap.has(mappedPreferredPrimaryId) &&
      !isSavingsCard(cardMap.get(mappedPreferredPrimaryId)) &&
      mappedPreferredPrimaryId) ||
    rawMergedCards.find((c) => c?.isPrimary && !isSavingsCard(c))?.id ||
    "";

  const mergedCards = rawMergedCards.map((card) => ({
    ...card,
    isPrimary: Boolean(
      resolvedPrimaryCardId && card.id === resolvedPrimaryCardId,
    ),
    initialBalance: mergedBalances[card.id] ?? 0,
  }));

  return {
    startDate:
      localSettings.startDate && cloudSettings.startDate
        ? localSettings.startDate < cloudSettings.startDate
          ? localSettings.startDate
          : cloudSettings.startDate
        : localSettings.startDate || cloudSettings.startDate || localDate(),
    balances: mergedBalances,
    openingBalances: mergedBalances,
    cards: mergedCards,
    ...(resolvedPrimaryCardId ? { primaryCardId: resolvedPrimaryCardId } : {}),
    configured: Boolean(
      localSettings.configured ||
      cloudSettings.configured ||
      mergedCards.length > 0,
    ),
    cardsConfigured: Boolean(
      localSettings.cardsConfigured ||
      cloudSettings.cardsConfigured ||
      mergedCards.length > 0,
    ),
    updatedAt: Math.max(localTime, cloudTime),
    ...(Object.keys(remappedAccountIds).length > 0
      ? { remappedAccountIds }
      : {}),
  };
}

export function mergeProfileFields(local = {}, cloud = {}, preferLocal = true) {
  const localTime = Number(local?.profileUpdatedAt) || 0;
  const cloudTime = Number(cloud?.profileUpdatedAt) || 0;
  const localHasAvatar = isValidAvatarValue(local?.profileAvatar);
  const cloudHasAvatar = isValidAvatarValue(cloud?.profileAvatar);
  const localHasName =
    typeof local?.profileName === "string" && Boolean(local.profileName.trim());
  const cloudHasName =
    typeof cloud?.profileName === "string" && Boolean(cloud.profileName.trim());

  const chooseLocal =
    localTime !== cloudTime ? localTime > cloudTime : Boolean(preferLocal);

  const profileName = chooseLocal
    ? localHasName
      ? capitalizeFirst(local.profileName)
      : cloudHasName
        ? capitalizeFirst(cloud.profileName)
        : ""
    : cloudHasName
      ? capitalizeFirst(cloud.profileName)
      : localHasName
        ? capitalizeFirst(local.profileName)
        : "";

  let profileAvatar = "";
  if (localTime !== cloudTime) {
    if (chooseLocal) {
      profileAvatar = localHasAvatar
        ? local.profileAvatar.trim()
        : local?.profileAvatar === ""
          ? ""
          : cloudHasAvatar
            ? cloud.profileAvatar.trim()
            : "";
    } else {
      profileAvatar = cloudHasAvatar
        ? cloud.profileAvatar.trim()
        : cloud?.profileAvatar === ""
          ? ""
          : localHasAvatar
            ? local.profileAvatar.trim()
            : "";
    }
  } else if (localTime > 0) {
    profileAvatar = chooseLocal
      ? localHasAvatar
        ? local.profileAvatar.trim()
        : ""
      : cloudHasAvatar
        ? cloud.profileAvatar.trim()
        : "";
  } else {
    profileAvatar = chooseLocal
      ? localHasAvatar
        ? local.profileAvatar.trim()
        : cloudHasAvatar
          ? cloud.profileAvatar.trim()
          : ""
      : cloudHasAvatar
        ? cloud.profileAvatar.trim()
        : localHasAvatar
          ? local.profileAvatar.trim()
          : "";
  }

  return {
    profileName,
    profileAvatar,
    profileUpdatedAt: Math.max(localTime, cloudTime),
  };
}

export function remapSnapshotAccountReferences(
  expensesList,
  schedulesList,
  transactionsList,
  remappedIds = {},
) {
  if (!remappedIds || Object.keys(remappedIds).length === 0) {
    return {
      expenses: expensesList,
      recurringSchedules: schedulesList,
      transactions: transactionsList,
    };
  }
  const mapId = (id) => (id && remappedIds[id] ? remappedIds[id] : id);
  return {
    expenses: expensesList.map((e) =>
      e?.account && remappedIds[e.account]
        ? { ...e, account: mapId(e.account) }
        : e,
    ),
    recurringSchedules: schedulesList.map((s) =>
      s?.account && remappedIds[s.account]
        ? { ...s, account: mapId(s.account) }
        : s,
    ),
    transactions: transactionsList
      .map((t) => {
        if (!t) return t;
        const nextAcct = mapId(t.account);
        const nextFrom = mapId(t.fromAccount);
        const nextTo = mapId(t.toAccount);
        return {
          ...t,
          ...(nextAcct ? { account: nextAcct } : {}),
          ...(nextFrom ? { fromAccount: nextFrom } : {}),
          ...(nextTo ? { toAccount: nextTo } : {}),
        };
      })
      .filter(
        (t) =>
          t.type !== "transfer" ||
          (t.fromAccount && t.toAccount && t.fromAccount !== t.toAccount),
      ),
  };
}

export function mergeCloudSnapshots(
  local,
  cloud,
  preferLocal,
  preferLocalAccountSettings = preferLocal,
) {
  if (!cloud) return local;

  const deletedRecords = mergeDeletedRecords(
    cloud.deletedRecords,
    local.deletedRecords,
  );
  const cloudAccounts = loadAccountData(
    cloud.accountData ?? emptyAccountData(),
    deletedRecords,
    cloud.expenses,
  );
  const rawMergedSettings = mergeAccountSettings(
    local.accountData.settings,
    cloudAccounts.settings,
    deletedRecords,
    preferLocal ? preferLocalAccountSettings : false,
  );
  const {
    remappedAccountIds: settingsRemappedIds,
    ...mergedAccountSettingsResult
  } = rawMergedSettings;
  const combinedRemappedIds = {
    ...(cloudAccounts.remappedAccountIds || {}),
    ...(local.accountData?.remappedAccountIds || {}),
    ...(settingsRemappedIds || {}),
  };
  const mergedAccountsContext = {
    settings: mergedAccountSettingsResult,
    remappedAccountIds: combinedRemappedIds,
  };
  const cloudExpenses = loadExpenses(
    cloud.expenses ?? [],
    mergedAccountsContext,
    deletedRecords,
  );
  const localExpensesLoaded = loadExpenses(
    local.expenses ?? [],
    mergedAccountsContext,
    deletedRecords,
  );
  const cloudBudgets = loadBudgets(cloud.budgets ?? {});
  const cloudSchedules = loadRecurringSchedules(
    cloud.recurringSchedules ?? [],
    mergedAccountsContext,
  );
  const localSchedulesLoaded = loadRecurringSchedules(
    local.recurringSchedules ?? [],
    mergedAccountsContext,
  );
  const budgetData = mergeBudgetValues(
    cloudBudgets,
    local.budgets,
    normalizeBudgetUpdatedAt(cloud.budgetUpdatedAt),
    normalizeBudgetUpdatedAt(local.budgetUpdatedAt),
    deletedRecords.budgets,
    Boolean(preferLocal),
  );
  const mergedProfile = mergeProfileFields(local, cloud, preferLocal);
  const rawMergedTransactions = mergeRecords(
    cloudAccounts.transactions,
    local.accountData.transactions,
    deletedRecords.accountTransactions,
    Boolean(preferLocal),
  );
  const remappedRecords = remapSnapshotAccountReferences(
    mergeExpenseRecords(
      cloudExpenses,
      localExpensesLoaded,
      deletedRecords.expenses,
      Boolean(preferLocal),
    ),
    mergeRecords(
      cloudSchedules,
      localSchedulesLoaded,
      deletedRecords.recurringSchedules,
      Boolean(preferLocal),
    ),
    rawMergedTransactions,
    combinedRemappedIds,
  );

  const computedMergedLedger = computeAccountBalances(
    mergedAccountSettingsResult.cards,
    mergedAccountSettingsResult.openingBalances ||
      mergedAccountSettingsResult.balances,
    remappedRecords.expenses,
    remappedRecords.transactions,
  );
  const enrichedMergedCards = (mergedAccountSettingsResult.cards || []).map(
    (c) => ({
      ...c,
      initialBalance:
        computedMergedLedger.openingBalances[c.id] ??
        roundMoney(Number(c.initialBalance) || 0),
      currentBalance:
        computedMergedLedger.currentBalances[c.id] ??
        computedMergedLedger.openingBalances[c.id] ??
        0,
    }),
  );
  const enrichedMergedSettings = {
    ...mergedAccountSettingsResult,
    balances: computedMergedLedger.openingBalances,
    openingBalances: computedMergedLedger.openingBalances,
    currentBalances: computedMergedLedger.currentBalances,
    cards: enrichedMergedCards,
  };
  const enrichedMergedTransactions = remappedRecords.transactions.map((tx) => {
    const ledgerEntry = computedMergedLedger.ledgerById.get(tx.id);
    if (!ledgerEntry) return tx;
    return {
      ...tx,
      ...(ledgerEntry.balanceBefore !== null
        ? { balanceBefore: ledgerEntry.balanceBefore }
        : {}),
      ...(ledgerEntry.balanceAfter !== null
        ? { balanceAfter: ledgerEntry.balanceAfter }
        : {}),
      ...(ledgerEntry.fromBalanceAfter !== null
        ? { fromBalanceAfter: ledgerEntry.fromBalanceAfter }
        : {}),
      ...(ledgerEntry.toBalanceAfter !== null
        ? { toBalanceAfter: ledgerEntry.toBalanceAfter }
        : {}),
    };
  });

  if (!preferLocal) {
    return {
      expenses: remappedRecords.expenses,
      budgets: budgetData.budgets,
      budgetUpdatedAt: budgetData.updatedAt,
      recurringSchedules: remappedRecords.recurringSchedules,
      accountData: {
        settings: enrichedMergedSettings,
        transactions: enrichedMergedTransactions,
      },
      deletedRecords,
      theme:
        cloud.theme === "dark" ||
        cloud.theme === "light" ||
        cloud.theme === "auto"
          ? cloud.theme
          : local.theme,
      targetCurrency:
        typeof cloud.targetCurrency === "string" &&
        /^[A-Z]{3}$/.test(cloud.targetCurrency)
          ? cloud.targetCurrency
          : "USD",
      reminderTime: isValidReminderTime(cloud.reminderTime)
        ? cloud.reminderTime
        : isValidReminderTime(local.reminderTime)
          ? local.reminderTime
          : "09:00",
      ...mergedProfile,
    };
  }

  return {
    expenses: remappedRecords.expenses,
    budgets: budgetData.budgets,
    budgetUpdatedAt: budgetData.updatedAt,
    recurringSchedules: remappedRecords.recurringSchedules,
    accountData: {
      settings: enrichedMergedSettings,
      transactions: enrichedMergedTransactions,
    },
    deletedRecords,
    theme: local.theme,
    targetCurrency: local.targetCurrency,
    reminderTime: isValidReminderTime(local.reminderTime)
      ? local.reminderTime
      : isValidReminderTime(cloud.reminderTime)
        ? cloud.reminderTime
        : "09:00",
    ...mergedProfile,
  };
}

export function loadLocalDataOwner() {
  try {
    return localStorage.getItem(LOCAL_DATA_OWNER_KEY);
  } catch {
    return null;
  }
}

export function saveLocalDataOwner(userId) {
  try {
    localStorage.setItem(LOCAL_DATA_OWNER_KEY, userId);
  } catch {
    // In-memory ownership still protects this session when storage is unavailable.
  }
}

export function clearLocalDataOwner() {
  try {
    localStorage.removeItem(LOCAL_DATA_OWNER_KEY);
  } catch {
    // The in-memory owner is still cleared for this visit.
  }
}

let localUserSnapshotsCache = null;

export function setLocalUserSnapshotsCache(value) {
  localUserSnapshotsCache = value && typeof value === "object" ? value : null;
}

export function clearSharedFinancialData({ clearUserSnapshots = false } = {}) {
  const keys = [
    STORAGE_KEYS.expenses,
    STORAGE_KEYS.budgets,
    BUDGET_UPDATED_AT_KEY,
    STORAGE_KEYS.recurring,
    STORAGE_KEYS.accounts,
    STORAGE_KEYS.deletedRecords,
    STORAGE_KEYS.profileName,
    STORAGE_KEYS.profileAvatar,
    STORAGE_KEYS.profileUpdatedAt,
  ];
  if (clearUserSnapshots) {
    keys.push(LOCAL_USER_SNAPSHOTS_KEY);
    localUserSnapshotsCache = null;
  }
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      // The app state is still cleared for this visit.
    }
  }
}

export function readLocalUserSnapshots() {
  if (localUserSnapshotsCache && typeof localUserSnapshotsCache === "object") {
    return localUserSnapshotsCache;
  }
  try {
    const saved = readStorage(LOCAL_USER_SNAPSHOTS_KEY, {});
    const parsed =
      saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    if (Object.keys(parsed).length > 0) {
      localUserSnapshotsCache = parsed;
    }
    return parsed;
  } catch {
    return {};
  }
}

export function loadLocalUserSnapshot(userId) {
  const snapshot = readLocalUserSnapshots()[userId];
  if (!snapshot || typeof snapshot !== "object") return null;
  const deletedRecords = normalizeDeletedRecords(snapshot.deletedRecords);
  const loadedAccounts = loadAccountData(
    snapshot.accountData ?? emptyAccountData(),
    deletedRecords,
    snapshot.expenses,
  );
  return {
    expenses: loadExpenses(
      snapshot.expenses ?? [],
      loadedAccounts,
      deletedRecords,
    ),
    budgets: loadBudgets(snapshot.budgets ?? {}),
    budgetUpdatedAt: normalizeBudgetUpdatedAt(snapshot.budgetUpdatedAt),
    recurringSchedules: loadRecurringSchedules(
      snapshot.recurringSchedules ?? [],
      loadedAccounts,
    ),
    accountData: loadedAccounts,
    deletedRecords,
    theme:
      snapshot.theme === "dark" ||
      snapshot.theme === "light" ||
      snapshot.theme === "auto"
        ? snapshot.theme
        : "auto",
    targetCurrency:
      typeof snapshot.targetCurrency === "string" &&
      /^[A-Z]{3}$/.test(snapshot.targetCurrency)
        ? snapshot.targetCurrency
        : "USD",
    reminderTime: isValidReminderTime(snapshot.reminderTime)
      ? snapshot.reminderTime
      : "09:00",
    profileName:
      typeof snapshot.profileName === "string"
        ? capitalizeFirst(snapshot.profileName)
        : "",
    profileAvatar: isValidAvatarValue(snapshot.profileAvatar)
      ? snapshot.profileAvatar.trim()
      : "",
    profileUpdatedAt: Number(snapshot.profileUpdatedAt) || 0,
  };
}

export function saveLocalUserSnapshot(userId, snapshot) {
  try {
    const snapshots = { ...readLocalUserSnapshots(), [userId]: snapshot };
    localUserSnapshotsCache = snapshots;
    writeStorage(LOCAL_USER_SNAPSHOTS_KEY, snapshots);
  } catch {
    // Shared local storage remains as a compatibility fallback.
  }
}

export function usePopupPresence() {
  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const openRef = useRef(false);
  const closingRef = useRef(false);
  const closeTimerRef = useRef(null);

  const open = useCallback(() => {
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
    openRef.current = true;
    closingRef.current = false;
    setIsClosing(false);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    if (!openRef.current || closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const duration = prefersReducedMotion ? 160 : 240;
    closeTimerRef.current = window.setTimeout(() => {
      openRef.current = false;
      closingRef.current = false;
      closeTimerRef.current = null;
      setIsOpen(false);
      setIsClosing(false);
    }, duration);
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

  return { isOpen, isClosing, open, close };
}

