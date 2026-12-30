import { getCurrencySymbol, parseAmount } from "../data.js";

export function CrossCurrencyTransferField({
  fromCurrency,
  toCurrency,
  sendAmount,
  value,
  onChange,
}) {
  const receivedNum = parseAmount(value);
  const hasValidRate =
    Number.isFinite(sendAmount) &&
    sendAmount > 0 &&
    Number.isFinite(receivedNum) &&
    receivedNum > 0;
  const toSymbol = getCurrencySymbol(toCurrency);
  const rateText = hasValidRate
    ? `1 ${fromCurrency} = ${(receivedNum / sendAmount).toFixed(4)} ${toCurrency}`
    : "";

  return (
    <div className="cross-currency-box">
      <span className="lbl">Amount received ({toCurrency}) *</span>
      <p className="hint" style={{ margin: "2px 0 8px", textAlign: "left" }}>
        Cross-currency transfer ({fromCurrency} → {toCurrency}). Enter the exact{" "}
        {toCurrency} amount credited to avoid a 1:1 error.
      </p>
      <input
        name="receivedAmount"
        type="text"
        inputMode="decimal"
        className="in"
        aria-label={`Amount received in ${toCurrency}`}
        placeholder={`${toSymbol}0.00`}
        value={value}
        onChange={(e) => {
          let next = e.target.value.replace(/,/g, ".").replace(/[^0-9.]/g, "");
          if (next.startsWith(".")) next = `0${next}`;
          const firstDot = next.indexOf(".");
          if (firstDot !== -1) {
            next = `${next.slice(0, firstDot).slice(0, 9)}.${next
              .slice(firstDot + 1)
              .replace(/\./g, "")
              .slice(0, 2)}`;
          } else {
            next = next.slice(0, 9);
          }
          onChange(next);
        }}
      />
      {rateText && (
        <small
          className="hint"
          style={{ display: "block", marginTop: 6, textAlign: "left" }}
        >
          Effective rate: {rateText}
        </small>
      )}
    </div>
  );
}
