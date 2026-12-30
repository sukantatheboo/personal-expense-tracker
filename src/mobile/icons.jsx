import {
  CategorySymbol,
  getCategoryColor,
  foodSvg,
  transportSvg,
  billsSvg,
  homeSvg,
  shoppingSvg,
  healthSvg,
  entertainmentSvg,
  educationSvg,
  loanSvg,
  savingsSvg,
  otherSvg,
} from "../categoryAssets.jsx";

export const CAT = {
  Food: [foodSvg, "#f97316"],
  Transport: [transportSvg, "#2563eb"],
  Bills: [billsSvg, "#eab308"],
  Home: [homeSvg, "#10b981"],
  Shopping: [shoppingSvg, "#8b5cf6"],
  Health: [healthSvg, "#dc2626"],
  Entertainment: [entertainmentSvg, "#06b6d4"],
  Education: [educationSvg, "#4f46e5"],
  Loan: [loanSvg, "#0d9488"],
  Savings: [savingsSvg, "#be185d"],
  Other: [otherSvg, "#64748b"],
};

export const DOCK_ICONS = {
  home: {
    inactive: (
      <path d="M4.6 9.85 11.02 4.5a1.55 1.55 0 0 1 1.96 0L19.4 9.85a1.65 1.65 0 0 1 .6 1.27v7.58a1.8 1.8 0 0 1-1.8 1.8h-3.4a.8.8 0 0 1-.8-.8v-4.2a1.5 1.5 0 0 0-1.5-1.5h-1a1.5 1.5 0 0 0-1.5 1.5v4.2a.8.8 0 0 1-.8.8H5.8A1.8 1.8 0 0 1 4 18.7v-7.58a1.65 1.65 0 0 1 .6-1.27Z" />
    ),
    active: (
      <path
        fill="currentColor"
        stroke="none"
        d="M10.78 3.63a1.9 1.9 0 0 1 2.44 0l6.6 5.5a2.1 2.1 0 0 1 .76 1.61v7.96a2.3 2.3 0 0 1-2.3 2.3h-3.18a1.1 1.1 0 0 1-1.1-1.1v-4.4a1.1 1.1 0 0 0-1.1-1.1h-1.8a1.1 1.1 0 0 0-1.1 1.1v4.4a1.1 1.1 0 0 1-1.1 1.1H5.72a2.3 2.3 0 0 1-2.3-2.3v-7.96c0-.62.28-1.21.76-1.61l6.6-5.5Z"
      />
    ),
  },
  activity: {
    inactive: (
      <>
        <rect x="4.5" y="3.5" width="15" height="17" rx="3.2" />
        <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5H13" />
      </>
    ),
    active: (
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        stroke="none"
        d="M7.6 3h8.8A3.6 3.6 0 0 1 20 6.6v10.8a3.6 3.6 0 0 1-3.6 3.6H7.6A3.6 3.6 0 0 1 4 17.4V6.6A3.6 3.6 0 0 1 7.6 3Zm.9 4.65a.85.85 0 0 0 0 1.7h7a.85.85 0 0 0 0-1.7h-7Zm0 3.5a.85.85 0 0 0 0 1.7h7a.85.85 0 0 0 0-1.7h-7Zm0 3.5a.85.85 0 0 0 0 1.7H13a.85.85 0 0 0 0-1.7H8.5Z"
      />
    ),
  },
  accounts: {
    inactive: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M3 9.5h18" />
        <path d="M7 14.5h3.5" />
      </>
    ),
    active: (
      <>
        <path
          fill="currentColor"
          stroke="none"
          d="M6 4.5h12A3.5 3.5 0 0 1 21.5 8v.6h-19V8A3.5 3.5 0 0 1 6 4.5Z"
        />
        <path
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          stroke="none"
          d="M2.5 10.4h19V16a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 16v-5.6Zm4.5 3.35a.85.85 0 0 0 0 1.7h4a.85.85 0 0 0 0-1.7H7Z"
        />
      </>
    ),
  },
  plans: {
    inactive: (
      <>
        <path d="M11 4.06a8 8 0 1 0 8.94 8.94H12a1 1 0 0 1-1-1V4.06Z" />
        <path d="M14 3.28A8.03 8.03 0 0 1 20.72 10H14.8a.8.8 0 0 1-.8-.8V3.28Z" />
      </>
    ),
    active: (
      <>
        <path
          fill="currentColor"
          stroke="none"
          d="M10.45 3.58a.85.85 0 0 1 .95.84v6.78c0 .22.18.4.4.4h6.78a.85.85 0 0 1 .84.95 8.5 8.5 0 1 1-8.97-8.97Z"
        />
        <path
          fill="currentColor"
          stroke="none"
          d="M13.6 2.83a.8.8 0 0 1 .93-.79 8.53 8.53 0 0 1 6.43 6.43.8.8 0 0 1-.79.93h-5.37a1.2 1.2 0 0 1-1.2-1.2V2.83Z"
        />
      </>
    ),
  },
};

export const ICONS = {
  home: DOCK_ICONS.home.inactive,
  activity: DOCK_ICONS.activity.inactive,
  accounts: DOCK_ICONS.accounts.inactive,
  plans: DOCK_ICONS.plans.inactive,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="m18 6-12 12M6 6l12 12" />,
  l: <path d="m15 18-6-6 6-6" />,
  r: <path d="m9 18 6-6-6-6" />,
  s: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </>
  ),
  backup: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5" />
      <path d="M4 19h16" />
    </>
  ),
  restore: (
    <>
      <path d="M3 4v6h6" />
      <path d="M4.8 14a8 8 0 1 0 1.4-7L3 10" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  csv: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v5h4M9 12h6M9 16h6" />
    </>
  ),
  insights: (
    <>
      <path d="M18 20V10" />
      <path d="M12 20V4" />
      <path d="M6 20v-6" />
    </>
  ),
};
export const Icon = ({ n }) => <svg viewBox="0 0 24 24">{ICONS[n]}</svg>;

export function CategorySuggestionValue({ category, description }) {
  const [, color] = CAT[category] || CAT.Other || ["", "#64748b"];
  const dynamicColor = getCategoryColor(category, description) || color;
  return (
    <span className="category-suggestion-value" style={{ "--c": dynamicColor }}>
      <CategorySymbol category={category} description={description} />
      <span>{category}</span>
    </span>
  );
}
