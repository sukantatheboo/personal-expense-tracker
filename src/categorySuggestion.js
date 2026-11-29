import { CATEGORIES } from "./data.js";

const SAVINGS_DESCRIPTION_PATTERN =
  /\b(savings?|dps|fdr|piggy\s*bank|savings?\s*vault)\b/;

const CATEGORY_RULES = [
  [
    "Loan",
    /\b(loans?|emis?|installments?|instalments?|mortgage|debt|repay(?:ment)?|bkash\s*loan|nagad\s*loan|rocket\s*loan|upay\s*loan|mfs\s*loan|nano\s*loan|bank\s*loan|personal\s*loan|home\s*loan|car\s*loan|auto\s*loan|bike\s*loan|education\s*loan|student\s*loan|business\s*loan|credit\s*emi|card\s*emi|pay\s*later|paylater|loan\s*interest|emi\s*payment|loan\s*payment)\b/,
  ],
  [
    "Food",
    /\b(food|lunch|dinner|breakfast|snack|coffee|tea|restaurant|meal|grocery|groceries|takeaway|takeout|cafe|bakery|fruit|vegetables?)\b/,
  ],
  [
    "Transport",
    /\b(transport|bus|train|uber|pathao|rickshaw|ride|fuel|petrol|cng|taxi|fare|metro|launch|parking|toll)\b/,
  ],
  [
    "Entertainment",
    /\b(entertainment|movie|cinema|concert|game|gaming|music|spotify|netflix|youtube premium|disney\+?|streaming|theatre|theater|hobby|event ticket|yt|yt\s*music|youtube|youtube\s*music|chatgpt|chat\s*gpt|claude|calude|apple\s*music|applemusic|gemini)\b/,
  ],
  [
    "Education",
    /\b(education|school|tuition|class|course|university|college|exam|lesson|textbook|stationery|coaching|learning)\b/,
  ],
  [
    "Health",
    /\b(health|doctor|medical|medicine|pharmacy|clinic|hospital|dental|dentist|checkup|treatment|lab test)\b/,
  ],
  [
    "Bills",
    /\b(bill|electricity|water|gas|internet|phone bill|mobile recharge|phone recharge|utility|subscription|wifi)\b/,
  ],
  [
    "Home",
    /\b(home|rent|furniture|household|home repair|repair|cleaning|decor|appliance|plumbing)\b/,
  ],
  [
    "Shopping",
    /\b(shop(?:ping)?|diy|market|clothes?|clothing|dress|shoes?|supermarket|online order|purchase|bought|buy|electronics|gadget)\b/,
  ],
];

const EXCLUDED_EXACT_CATEGORIES = new Set(["Savings"]);
// Loan is suggested strictly from explicit loan keywords/category name so
// shared wallet or bank terms (e.g. "bkash") in past Loan entries never cause
// non-loan items like "Bkash Savings-1" to be suggested as Loan.
const EXCLUDED_HISTORY_MATCH_CATEGORIES = new Set(["Savings", "Loan"]);

/**
 * Suggests an expense category from a description and past expenses.
 * Returns "" for empty or savings-related descriptions, and restricts
 * "Loan" suggestions to explicit loan keyword/category matches.
 */
export function suggestExpenseCategory(
  description,
  expenses = [],
  excludeId = null,
  options = {},
) {
  const title = String(description || "")
    .trim()
    .toLocaleLowerCase();
  if (!title) return "";
  if (SAVINGS_DESCRIPTION_PATTERN.test(title)) return "";
  if (options.isDynamicEntertainment) return "Entertainment";

  const categories = Array.isArray(options.categories)
    ? options.categories
    : CATEGORIES;
  const exactCategory = categories
    .filter((category) => !EXCLUDED_EXACT_CATEGORIES.has(category))
    .find((category) => category.toLocaleLowerCase() === title);
  if (exactCategory) return exactCategory;

  const keywordMatch = CATEGORY_RULES.find(([, pattern]) =>
    pattern.test(title),
  );
  if (keywordMatch) return keywordMatch[0];

  const words = new Set(
    title.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2),
  );
  if (words.size === 0) return "";

  let best = { score: 0, category: "" };
  for (const expense of expenses) {
    if (!expense || expense.id === excludeId) continue;
    const expenseCat = expense.cat || expense.category || "";
    if (!expenseCat || EXCLUDED_HISTORY_MATCH_CATEGORIES.has(expenseCat)) {
      continue;
    }
    const pastWords = new Set(
      String(expense.desc ?? expense.description ?? "")
        .toLocaleLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length > 2),
    );
    const overlap = [...words].filter((word) => pastWords.has(word)).length;
    const score = overlap / Math.max(words.size, pastWords.size, 1);
    if (overlap && score > best.score) {
      best = { score, category: expenseCat };
    }
  }

  return best.score >= 0.5 &&
    !EXCLUDED_HISTORY_MATCH_CATEGORIES.has(best.category)
    ? best.category
    : "";
}
