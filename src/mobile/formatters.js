import {
  computeAccountBalances,
  formatAmountWithCurrency,
  formatMoney as formatUnifiedMoney,
} from "../data.js";
import { CARD_PROVIDERS } from "../cardProviders.js";

export function formatMoney(amount, currency = "BDT") {
  return formatUnifiedMoney(amount, currency, {
    minimumFractionDigits: currency === "JPY" ? 0 : 2,
    maximumFractionDigits: currency === "JPY" ? 0 : 2,
  });
}

export function isAdjustmentIncrease(item) {
  return (
    item?.dir === "up" ||
    item?.dir === "increase" ||
    item?.direction === "increase" ||
    item?.direction === "up"
  );
}

export function getAccountDisplay(id, cards = [], deletedCards = null) {
  const match = Array.isArray(cards) ? cards.find((c) => c.id === id) : null;
  if (match) {
    const prov = CARD_PROVIDERS.find(
      (p) => p.id === (match.provider || match.id),
    );
    const resolvedName =
      String(match.name || "").trim() ||
      prov?.name ||
      (match.type === "savings" || match.category === "savings"
        ? "Savings"
        : "Card");
    return [resolvedName, match.color || "#2563a8"];
  }
  if (!id || id === "cash") return ["Cash", "#10b981"];
  const tombstone = deletedCards?.[id];
  if (tombstone?.name) {
    return [`${tombstone.name} (Archived)`, tombstone.color || "#64748b"];
  }
  return [id || "Account", "#2563a8"];
}

export function greetingFirstName(profile) {
  const firstName = profile?.hasName
    ? String(profile.name || "")
        .trim()
        .split(/\s+/)[0]
    : "";
  if (!firstName) return "there";
  const characters = Array.from(firstName);
  characters[0] = characters[0].toLocaleUpperCase();
  return characters.join("");
}

/* ───────────── helpers ───────────── */
export const ld = (d = new Date()) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");
export const ago = (n) => ld(new Date(Date.now() - n * 864e5));
export const intAmountFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});
export const decAmountFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const amountFormatter = {
  format(val) {
    const num = Number(val) || 0;
    const hasFraction = Math.round(Math.abs(num) * 100) % 100 !== 0;
    return hasFraction
      ? decAmountFormatter.format(num)
      : intAmountFormatter.format(num);
  },
};
export const M = (n, currency = "BDT") => formatAmountWithCurrency(n, currency);
export const money = M;
export const shift = (m, o) => {
  if (!m || typeof m !== "string" || !m.includes("-")) return ld().slice(0, 7);
  const [y, mo] = m.split("-").map(Number);
  return ld(new Date(y, mo - 1 + o, 1)).slice(0, 7);
};
export const fM = (m) => {
  if (!m || typeof m !== "string" || !m.includes("-")) return "";
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
};
export const fD = (d) => {
  if (!d || typeof d !== "string") return "";
  const parts = d.split("-").map(Number);
  if (parts.length < 3 || parts.some(isNaN)) return String(d);
  const [y, m, x] = parts;
  const dateObj = new Date(y, m - 1, x);
  if (isNaN(dateObj.getTime())) return String(d);
  return dateObj.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};
export const dayMonth = (d) => fD(d).split(" ").slice(1).join(" ");
export const capitalizeFirstLetter = (value) => {
  const text = String(value || "").trim();
  if (!text) return "";
  const characters = Array.from(text);
  characters[0] = characters[0].toLocaleUpperCase();
  return characters.join("");
};
export const activityTime = (item) => {
  if (!item) return 0;
  const parse = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  };
  return Math.max(parse(item.createdAt), parse(item.updatedAt));
};

export const tot = (S, m) =>
  (S?.exp || [])
    .filter(
      (e) =>
        typeof e?.date === "string" && e.date.startsWith(m) && e.amt != null,
    )
    .reduce((a, e) => a + e.amt, 0);
export const monthExp = (S) =>
  (S?.exp || [])
    .filter((e) => typeof e?.date === "string" && e.date.startsWith(S?.m || ""))
    .map((e, index) => ({ e, index }))
    .sort((x, y) => {
      const a = x.e;
      const b = y.e;
      return (
        String(b.date || "").localeCompare(String(a.date || "")) ||
        activityTime(b) - activityTime(a) ||
        y.index - x.index ||
        String(b.id || "").localeCompare(String(a.id || ""))
      );
    })
    .map(({ e }) => e);
export function bal(S, id) {
  if (!id) return 0;
  const computed = computeAccountBalances(S?.cards, S?.start, S?.exp, S?.tx);
  if (Object.hasOwn(computed.currentBalances, id)) {
    return computed.currentBalances[id];
  }
  const cardObj = Array.isArray(S?.cards)
    ? S.cards.find((c) => c.id === id)
    : null;
  const fallback = Number(S?.start?.[id] ?? cardObj?.initialBalance) || 0;
  return Math.round(fallback * 100) / 100;
}

