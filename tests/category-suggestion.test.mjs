import test from "node:test";
import assert from "node:assert/strict";
import { suggestExpenseCategory } from "../src/categorySuggestion.js";

test("Savings descriptions never suggest Loan or other spending categories", () => {
  const expenses = [
    { id: "1", desc: "bkash Loan", cat: "Loan" },
    { id: "2", desc: "Bkash Savings-1", cat: "Savings" },
    { id: "3", desc: "Home Repair", cat: "Home" },
  ];

  assert.equal(suggestExpenseCategory("Bkash Savings-1", expenses, "2"), "");
  assert.equal(suggestExpenseCategory("Bkash Savings-1", expenses), "");
  assert.equal(suggestExpenseCategory("Savings", expenses), "");
  assert.equal(suggestExpenseCategory("Monthly Saving", expenses), "");
  assert.equal(suggestExpenseCategory("bKash DPS", expenses), "");
  assert.equal(suggestExpenseCategory("Bank FDR", expenses), "");
  assert.equal(suggestExpenseCategory("Home Savings", expenses), "");
});

test("Loan is only suggested for explicit loan/EMI descriptions, never via partial word overlap", () => {
  const expenses = [
    { id: "1", desc: "bkash Loan", cat: "Loan" },
    { id: "2", desc: "City Bank Loan", cat: "Loan" },
  ];

  // Explicit loan descriptions suggest Loan
  assert.equal(suggestExpenseCategory("bkash Loan", expenses), "Loan");
  assert.equal(suggestExpenseCategory("Loan", expenses), "Loan");
  assert.equal(suggestExpenseCategory("Nagad loan", expenses), "Loan");
  assert.equal(suggestExpenseCategory("Home EMI", expenses), "Loan");
  assert.equal(suggestExpenseCategory("Credit Card Installment", expenses), "Loan");
  assert.equal(suggestExpenseCategory("Debt repayment", expenses), "Loan");

  // Non-loan descriptions sharing a wallet/bank word must not suggest Loan
  assert.equal(suggestExpenseCategory("Bkash Send Money", expenses), "");
  assert.equal(suggestExpenseCategory("Bkash Cashout", expenses), "");
  assert.equal(suggestExpenseCategory("City Bank Transfer", expenses), "");
});

test("Standard category keyword and non-Loan/Savings history suggestions still work", () => {
  const expenses = [
    { id: "1", desc: "bkash Loan", cat: "Loan" },
    { id: "2", desc: "Barbershop visit", cat: "Other" },
  ];

  assert.equal(suggestExpenseCategory("Lunch", expenses), "Food");
  assert.equal(suggestExpenseCategory("Uber ride", expenses), "Transport");
  assert.equal(
    suggestExpenseCategory("Spotify", expenses, null, {
      isDynamicEntertainment: true,
    }),
    "Entertainment",
  );
  assert.equal(suggestExpenseCategory("Barbershop", expenses), "Other");
});
