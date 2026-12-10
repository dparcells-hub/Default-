export function formatCurrency(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

/** $1.2M, $865K, $950 */
export function formatCompactCurrency(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, "")}M`;
  if (abs >= 10_000) return `${sign}$${Math.round(abs / 1_000)}K`;
  return formatCurrency(n);
}

export function formatPct(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  return `${n.toFixed(digits)}%`;
}

export function formatDate(d: string | null | undefined): string {
  if (!d) return "-";
  return new Date(d.slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function humanize(s: string | null | undefined): string {
  if (!s) return "";
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const USAGE_LABELS: Record<string, string> = {
  investment: "Investment",
  primary_residence: "Primary residence",
  second_home: "Second home",
  land_hold: "Land hold",
};

export const VALUATION_SOURCE_LABELS: Record<string, string> = {
  appraisal: "Appraisal",
  broker_opinion: "Broker opinion of value",
  online_estimate: "Online estimate",
  tax_assessment: "Tax assessment",
  estimate: "Owner estimate",
};

export const LOAN_TYPE_LABELS: Record<string, string> = {
  mortgage: "Mortgage",
  commercial: "Commercial loan",
  heloc: "HELOC",
  construction: "Construction loan",
  seller_financing: "Seller financing",
  other: "Other",
};

export const RATE_TYPE_LABELS: Record<string, string> = {
  fixed: "Fixed",
  adjustable: "Adjustable (ARM)",
  interest_only: "Interest only",
};
