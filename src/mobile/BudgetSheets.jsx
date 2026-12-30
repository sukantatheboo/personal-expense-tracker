import { useRef, useState } from "react";
import { parseAmount } from "../data.js";
import { triggerHaptic } from "../haptics.js";
import { CategorySymbol } from "../categoryAssets.jsx";
import { CAT } from "./icons.jsx";
import { fM, ld, M, shift } from "./formatters.js";

export function BudgetSheet({ S, onSave, onClear, onClose, Sheet, HeroAmountField }) {
  const currentBudget = S?.bud?.[S.m] || "";
  const [v, setV] = useState(currentBudget);
  const [amtError, setAmtError] = useState("");
  const amtInputRef = useRef(null);

  const handleSaveBudget = () => {
    const rawStr = String(v ?? "").trim();
    if (!rawStr) {
      if (currentBudget) {
        onClear?.();
        return;
      }
      setAmtError("Enter a monthly budget greater than ৳0.");
      triggerHaptic("warning");
      amtInputRef.current?.focus({ preventScroll: true });
      return;
    }
    const num = parseAmount(v);
    if (num === null || !Number.isFinite(num) || num <= 0) {
      setAmtError("Enter a monthly budget greater than ৳0.");
      triggerHaptic("warning");
      amtInputRef.current?.focus({ preventScroll: true });
      return;
    }
    setAmtError("");
    onSave(num);
  };

  return (
    <Sheet
      onClose={onClose}
      header={
        <>
          <h3 id="sheet-title">Monthly budget</h3>
          <p className="hint" style={{ textAlign: "left" }}>
            {fM(S?.m || "")}
          </p>
        </>
      }
      actionsClassName={currentBudget ? "is-paired" : ""}
      actions={
        <>
          <button type="button" className="btn" onClick={handleSaveBudget}>
            Save budget
          </button>
          {currentBudget ? (
            <button type="button" className="btn del" onClick={onClear}>
              Clear budget
            </button>
          ) : null}
        </>
      }
    >
      <HeroAmountField
        value={v}
        onChange={(val) => {
          setV(val);
          if (amtError) setAmtError("");
        }}
        inputRef={amtInputRef}
        placeholder="20000"
        enterKeyHint="done"
        ariaLabel="Monthly budget amount in taka"
        hasError={Boolean(amtError)}
        errorMessage={amtError}
        onEnter={handleSaveBudget}
      />
    </Sheet>
  );
}

export function BudgetInsightsSheet({ S, onEditBudget, onClose, Sheet, normalizeToMonthly, isRecurringPaused }) {
  const todayStr = ld();
  const monthKey = S?.m || todayStr.slice(0, 7);
  const isCurrentMonth = monthKey === todayStr.slice(0, 7);
  const round2 = (val) => Math.round((Number(val) || 0) * 100) / 100;

  const monthItems = (S?.exp || []).filter(
    (e) => typeof e?.date === "string" && e.date.startsWith(monthKey) && e.amt != null,
  );
  const nonSavingsItems = monthItems.filter((e) => e.cat !== "Savings");
  const totalSpent = round2(
    nonSavingsItems.reduce((sum, e) => sum + (Number(e.amt) || 0), 0),
  );
  const savedThisMonth = round2(
    monthItems
      .filter((e) => e.cat === "Savings")
      .reduce((sum, e) => sum + (Number(e.amt) || 0), 0),
  );
  const budgetLimit = round2(S?.bud?.[monthKey] || 0);

  const prevMonthKey = shift(monthKey, -1);
  const prevSpent = round2(
    (S?.exp || [])
      .filter(
        (e) =>
          typeof e?.date === "string" &&
          e.date.startsWith(prevMonthKey) &&
          e.amt != null &&
          e.cat !== "Savings",
      )
      .reduce((sum, e) => sum + (Number(e.amt) || 0), 0),
  );
  const prevDiff = round2(totalSpent - prevSpent);
  const prevDiffPct = prevSpent > 0 ? Math.round((prevDiff / prevSpent) * 100) : null;

  const [yearNum, monthNum] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate() || 30;
  const currentDay = isCurrentMonth
    ? Math.min(daysInMonth, Number(todayStr.split("-")[2]) || 1)
    : daysInMonth;
  const daysPassed = Math.max(1, currentDay);
  const daysRemaining = Math.max(1, daysInMonth - currentDay + 1);

  const dailyBurn = totalSpent / daysPassed;
  const projectedTotal = isCurrentMonth
    ? Math.round(dailyBurn * daysInMonth)
    : Math.round(totalSpent);
  const projectedDelta = budgetLimit > 0 ? round2(projectedTotal - budgetLimit) : 0;
  const safeDailyAllowance =
    budgetLimit > 0 && isCurrentMonth && budgetLimit > totalSpent
      ? Math.round((budgetLimit - totalSpent) / daysRemaining)
      : 0;

  const byCat = {};
  for (const item of nonSavingsItems) {
    const cat = CAT[item.cat] ? item.cat : "Other";
    byCat[cat] = round2((byCat[cat] || 0) + (Number(item.amt) || 0));
  }
  const topCategories = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

  const activeBills = (S?.rec || []).filter(
    (r) => !isRecurringPaused(r) && r.cat !== "Savings",
  );
  const recurringBillsMonthly = Math.round(
    activeBills.reduce((sum, r) => sum + normalizeToMonthly(r.amt, r.iv), 0),
  );

  return (
    <Sheet
      onClose={onClose}
      header={
        <>
          <h3 id="sheet-title">Budget insights</h3>
          <p className="hint" style={{ textAlign: "left" }}>
            {fM(monthKey)}
          </p>
        </>
      }
      actions={
        <button
          type="button"
          className="btn"
          onClick={() => {
            triggerHaptic("selection");
            onEditBudget?.();
          }}
        >
          {budgetLimit > 0 ? "Edit budget" : "Set budget"}
        </button>
      }
    >
      <div className="budget-insights-grid">
        <div className="budget-insights-tile">
          <span className="budget-insights-label">
            {isCurrentMonth ? "Projected month-end" : "Total spent"}
          </span>
          <strong className="budget-insights-value">
            {M(projectedTotal)}
          </strong>
          <span
            className={`budget-insights-note${
              budgetLimit > 0
                ? projectedDelta > 0
                  ? " is-bad"
                  : " is-good"
                : ""
            }`}
          >
            {budgetLimit > 0
              ? projectedDelta > 0
                ? `${M(projectedDelta)} over limit`
                : projectedDelta < 0
                  ? `${M(Math.abs(projectedDelta))} under limit`
                  : "On limit"
              : "No limit set"}
          </span>
        </div>

        <div className="budget-insights-tile">
          <span className="budget-insights-label">
            {isCurrentMonth && budgetLimit > 0
              ? "Safe daily pace"
              : "Daily average"}
          </span>
          <strong className="budget-insights-value">
            {isCurrentMonth && budgetLimit > 0
              ? budgetLimit > totalSpent
                ? `${M(safeDailyAllowance)}/day`
                : "৳0/day"
              : `${M(Math.round(dailyBurn))}/day`}
          </strong>
          <span className="budget-insights-note">
            {isCurrentMonth && budgetLimit > 0
              ? budgetLimit > totalSpent
                ? `For ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"} left`
                : "Budget limit reached"
              : `Across ${daysPassed} ${daysPassed === 1 ? "day" : "days"}`}
          </span>
        </div>

        <div className="budget-insights-tile">
          <span className="budget-insights-label">vs. Last month</span>
          <strong className="budget-insights-value">
            {prevSpent > 0
              ? `${prevDiff > 0 ? "+" : prevDiff < 0 ? "−" : ""}${M(Math.abs(prevDiff))}`
              : "—"}
          </strong>
          <span
            className={`budget-insights-note${
              prevSpent > 0
                ? prevDiff > 0
                  ? " is-bad"
                  : prevDiff < 0
                    ? " is-good"
                    : ""
                : ""
            }`}
          >
            {prevSpent > 0
              ? prevDiffPct === 0
                ? "Same as last month"
                : `${prevDiffPct > 0 ? "+" : ""}${prevDiffPct}% vs ${fM(prevMonthKey).split(" ")[0]}`
              : "No prior month data"}
          </span>
        </div>

        <div className="budget-insights-tile">
          <span className="budget-insights-label">Recurring bills</span>
          <strong className="budget-insights-value">
            {M(recurringBillsMonthly)}/mo
          </strong>
          <span className="budget-insights-note">
            {activeBills.length} active {activeBills.length === 1 ? "bill" : "bills"}
            {savedThisMonth > 0 ? ` · ${M(savedThisMonth)} saved` : ""}
          </span>
        </div>
      </div>

      <div className="budget-insights-categories">
        <div className="budget-insights-cat-header">
          <span>Spending by category</span>
          <small>
            {topCategories.length}{" "}
            {topCategories.length === 1 ? "category" : "categories"}
          </small>
        </div>
        {topCategories.length > 0 ? (
          <div className="budget-insights-cat-list">
            {topCategories.slice(0, 6).map(([catName, catAmt]) => {
              const pct = totalSpent > 0 ? Math.round((catAmt / totalSpent) * 100) : 0;
              const catColor = CAT[catName]?.[1] || "#64748b";
              return (
                <div key={catName} className="budget-insights-cat-row">
                  <div className="budget-insights-cat-top">
                    <span className="budget-insights-cat-name">
                      <i
                        className="budget-insights-cat-icon"
                        style={{ "--c": catColor }}
                      >
                        <CategorySymbol category={catName} />
                      </i>
                      <span>{catName}</span>
                    </span>
                    <span className="budget-insights-cat-meta">
                      <small>{pct}%</small>
                      <b>{M(catAmt)}</b>
                    </span>
                  </div>
                  <div className="budget-insights-cat-track" aria-hidden="true">
                    <div
                      className="budget-insights-cat-fill"
                      style={{
                        width: `${Math.min(100, Math.max(4, pct))}%`,
                        background: catColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="budget-insights-empty">
            No spending recorded for {fM(monthKey)} yet.
          </p>
        )}
      </div>
    </Sheet>
  );
}
