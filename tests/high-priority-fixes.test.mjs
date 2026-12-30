import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  get length() {
    return this.map.size;
  }
  key(index) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(String(k), String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.dispatchEvent ??= () => true;
globalThis.window = globalThis;

const ROOT = process.cwd();
const dataMod = await import("../src/data.js");
const cloudSyncMod = await import("../src/cloud-sync.js");

const {
  computeAccountBalances,
  formatAmountWithCurrency,
  getAccountCurrency,
  loadAccountData,
} = dataMod;
const { mergeAccountDataWithRawSnapshot, sanitizeCloudPayload } = cloudSyncMod;

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("HP1: Cross-currency transfers apply toAmount accurately, reconcile per currency, and persist through load/sanitize", () => {
  const cards = [
    { id: "bkash", name: "bKash", category: "mfs", type: "mfs", provider: "bkash", currency: "BDT", initialBalance: 5000 },
    { id: "cash_usd", name: "Cash USD", category: "cash", type: "cash", provider: "cash", currency: "USD", initialBalance: 100 },
  ];
  const openingBalances = { bkash: 5000, cash_usd: 100 };
  const transactions = [
    {
      id: "tx_fx_1",
      type: "transfer",
      fromAccount: "bkash",
      toAccount: "cash_usd",
      amount: 1200,
      toAmount: 10,
      fromCurrency: "BDT",
      toCurrency: "USD",
      exchangeRate: 0.008333,
      date: "2026-12-23",
      description: "Travel exchange",
      createdAt: 1_760_000_000_000,
      updatedAt: 1_760_000_000_000,
    },
  ];

  assert.equal(getAccountCurrency("bkash", cards), "BDT");
  assert.equal(getAccountCurrency("cash_usd", cards), "USD");
  assert.equal(formatAmountWithCurrency(10, "USD"), "$10");
  assert.equal(formatAmountWithCurrency(1200, "BDT"), "৳1,200");

  const ledger = computeAccountBalances(cards, openingBalances, [], transactions);
  assert.equal(ledger.currentBalances.bkash, 3800);
  assert.equal(ledger.currentBalances.cash_usd, 110);
  assert.equal(ledger.reconciliation.isBalanced, true);
  assert.equal(ledger.reconciliation.hasMixedCurrencies, true);
  assert.deepEqual(ledger.reconciliation.currencies, ["BDT", "USD"]);
  assert.equal(ledger.reconciliation.currencyTotals.BDT.currentBalance, 3800);
  assert.equal(ledger.reconciliation.currencyTotals.USD.currentBalance, 110);
  assert.equal(ledger.reconciliation.accounts.bkash.currency, "BDT");
  assert.equal(ledger.reconciliation.accounts.cash_usd.currency, "USD");

  const loaded = loadAccountData({
    settings: { cards, balances: openingBalances, openingBalances, cardsConfigured: true, configured: true },
    transactions,
  });
  assert.equal(loaded.settings.currentBalances.bkash, 3800);
  assert.equal(loaded.settings.currentBalances.cash_usd, 110);
  assert.equal(loaded.transactions[0].toAmount, 10);
  assert.equal(loaded.transactions[0].fromCurrency, "BDT");
  assert.equal(loaded.transactions[0].toCurrency, "USD");

  const sanitized = sanitizeCloudPayload({ accountData: loaded });
  assert.equal(sanitized.accountData.transactions[0].toAmount, 10);
  assert.equal(sanitized.accountData.transactions[0].fromCurrency, "BDT");
  assert.equal(sanitized.accountData.transactions[0].toCurrency, "USD");
  assert.equal(sanitized.accountData.transactions[0].exchangeRate, 0.008333);
});

test("HP2: Service worker notificationclick resolves relative URLs against registration.scope", () => {
  const sw = readRepoFile("public/sw.js");
  const clickIdx = sw.indexOf('self.addEventListener("notificationclick"');
  assert.ok(clickIdx > -1);
  const clickBlock = sw.slice(clickIdx);
  assert.match(clickBlock, /new URL\(\s*event\.notification\.data\?\.url \|\| self\.registration\.scope,\s*self\.registration\.scope/);
  assert.doesNotMatch(clickBlock, /self\.location\.origin/);

  const scope = "https://sukantatheboo.github.io/personal-expense-tracker/";
  assert.equal(
    new URL("./?tab=plans", scope).toString(),
    "https://sukantatheboo.github.io/personal-expense-tracker/?tab=plans",
  );
});

test("HP3: Bottom dock cleanup avoids global dialog checks and removes stuck sheet/scroll-hidden attributes", () => {
  const proto = readRepoFile("src/MobilePrototype.jsx");
  assert.match(proto, /const hasOpenSheetNode = Boolean\(root\?\.querySelector\("\.sh"\)\);/);
  assert.match(proto, /dock\.removeAttribute\("data-scroll-hidden"\);/);
  assert.match(proto, /root\.removeAttribute\("data-sheet-open"\);\s*root\.removeAttribute\("data-sheet-closing"\);/);
});

test("HP4: Intentional zero opening balance is never overwritten by stale positive card.initialBalance", () => {
  const accountData = {
    settings: {
      cardsConfigured: true,
      configured: true,
      updatedAt: 2_000,
      cards: [
        { id: "brac", name: "BRAC Bank", type: "debit", currency: "BDT", initialBalance: 5000, updatedAt: 1_000 },
      ],
      balances: { brac: 0 },
      openingBalances: { brac: 0 },
    },
    transactions: [],
  };

  const loaded = loadAccountData(accountData);
  assert.equal(loaded.settings.openingBalances.brac, 0);
  assert.equal(loaded.settings.cards[0].initialBalance, 0);

  const merged = mergeAccountDataWithRawSnapshot(loaded, {
    accountData: {
      settings: {
        ...accountData.settings,
        cards: [{ id: "brac", name: "BRAC Bank", type: "debit", currency: "BDT", initialBalance: 5000, updatedAt: 2_500 }],
        balances: { brac: 0 },
        openingBalances: { brac: 0 },
      },
      transactions: [],
    },
  });
  assert.equal(merged.settings.openingBalances.brac, 0);
  assert.equal(merged.settings.cards[0].initialBalance, 0);

  const appSrc = readRepoFile("src/App.jsx");
  assert.doesNotMatch(appSrc, /if \(bVal === 0 && cVal > 0\) return cVal;/);
});

test("HP5: vite.config.js includes preview middleware rewriting subpath base for local npm run preview", () => {
  const viteConfig = readRepoFile("vite.config.js");
  assert.match(viteConfig, /configurePreviewServer\(server\)/);
  assert.match(viteConfig, /const buildBase = "\/personal-expense-tracker";/);
});

test("HP6: Dark-mode sheet surfaces are solid opaque and unified with elevated scrim", () => {
  const cssManifest = readRepoFile("src/MobilePrototype.css");
  assert.match(cssManifest, /@import "\.\/styles\/base-theme\.css";/);
  assert.match(cssManifest, /@import "\.\/styles\/dock-and-sheets\.css";/);
  assert.match(cssManifest, /@import "\.\/styles\/screens-and-cards\.css";/);
  assert.match(cssManifest, /@import "\.\/styles\/plans-and-overrides\.css";/);

  const dockAndSheetsCss = readRepoFile("src/styles/dock-and-sheets.css");
  assert.match(dockAndSheetsCss, /rgba\(0,\s*0,\s*0,\s*0\.78\)/);
  assert.match(dockAndSheetsCss, /\.sheet-surface\s*\{[\s\S]*background-color:\s*var\(--sheet-surface/);

  const plansAndOverridesCss = readRepoFile("src/styles/plans-and-overrides.css");
  assert.match(plansAndOverridesCss, /--sheet-surface:\s*#12131a;/);
  assert.doesNotMatch(plansAndOverridesCss, /--sheet-surface:\s*#16171c;/);
});

test("HP7: Unified currency formatter drives notifications and multi-currency displays without hardcoded taka", async () => {
  const { formatMoney } = dataMod;
  const notifMod = await import("../src/notifications.js");
  const pushSrc = readRepoFile("src/push.js");
  const appSrc = readRepoFile("src/App.jsx");

  assert.equal(formatMoney(1250, "BDT", { minimumFractionDigits: 2 }), "৳1,250.00");
  assert.equal(formatMoney(1250, "USD", { minimumFractionDigits: 2 }), "$1,250.00");
  assert.equal(formatMoney(5000, "JPY", { minimumFractionDigits: 2 }), "¥5,000");

  const cards = [
    { id: "bkash", name: "bKash", type: "mfs", currency: "BDT" },
    { id: "cash_usd", name: "Cash USD", type: "cash", currency: "USD" },
  ];
  const expNotif = notifMod.buildExpenseNotification(
    { id: "e_usd", description: "Coffee", category: "Food", amount: 5.5, account: "cash_usd" },
    cards,
  );
  assert.equal(expNotif.title, "Expense · $5.5");

  const fxNotif = notifMod.buildTransactionNotification(
    {
      id: "t_fx",
      type: "transfer",
      fromAccount: "bkash",
      toAccount: "cash_usd",
      amount: 1200,
      toAmount: 10,
      fromCurrency: "BDT",
      toCurrency: "USD",
      date: "2026-12-30",
    },
    cards,
  );
  assert.equal(fxNotif.title, "Transfer · ৳1,200 → $10");

  assert.match(pushSrc, /formatAmountWithCurrency\(weeklyStats\.total, currency\)/);
  assert.doesNotMatch(appSrc, /৳\$\{monthlyTotal/);
});

test("Card Options UI polish: stable selection on Set as Primary, gated Details toggle, local copy, profile cardholder sync & exact pagination dots", () => {
  const proto = readRepoFile("src/MobilePrototype.jsx");
  const deck = readRepoFile("src/AccountsCardDeck.jsx");

  // 1. CardOptionsSheet only syncs selectedId when initialCardId actually changes (not on cards array updates)
  assert.match(proto, /lastInitialCardIdRef\.current/);
  assert.match(proto, /if \(initialCardId && initialCardId !== lastInitialCardIdRef\.current\)/);

  // 2. Details toggle gated to cards with actually revealable digits & formatCardNumber keeps masked bullets for bank cards
  assert.match(proto, /const canRevealDetails = Boolean\(/);
  assert.match(proto, /\{canRevealDetails && \(/);
  assert.match(deck, /if \(showFull && digits\.length >= 13\)/);

  // 3. Local mode card success copy avoids claiming email notifications
  assert.match(proto, /Saved privately on this device\. Sign in anytime to sync across devices\./);

  // 4. Placeholder cardholder syncs with live profileName
  assert.match(deck, /const isPlaceholderHolder =/);
  assert.match(deck, /resolvedProfileHolder \|\| card\.name \|\| "Cardholder"/);

  // 5. QuickActionsRow pagination dots keyed by card IDs and hidden when 0 cards exist
  assert.match(proto, /dotCount=\{cards\.length\}/);
  assert.match(proto, /dotKeys=\{cards\.map\(\(c\) => c\.id\)\}/);
  assert.match(deck, /key=\{dotKeys\?\.\[idx\] \?\? `dot-\$\{idx\}`\}/);
});
