"use client";

import { useEffect, useMemo, useState } from "react";
import type { PortfolioResult, Severity, FindingCategory } from "@/lib/checks";
import { THRESHOLDS } from "@/lib/checks";
import FindingsList, { CATEGORY_META, SEVERITY_META } from "@/components/FindingsList";
import { formatDate } from "@/lib/format";

type SeverityFilter = Severity | "all";

const RULES: { category: FindingCategory; items: string[] }[] = [
  { category: "insurance", items: [
    "Critical when a property has no active, unexpired policy on file.",
    `Warning when a policy expires within ${THRESHOLDS.insuranceWarnDays} days, heads up within ${THRESHOLDS.insuranceNoticeDays}. Recording the renewal clears it.`,
    `Heads up when property or landlord coverage is under ${THRESHOLDS.coverageToValueMinPct}% of the recorded value.`,
  ] },
  { category: "leases", items: [
    "Critical when a lease end date has passed but the lease is still marked active.",
    `Warning when a lease ends within ${THRESHOLDS.leaseWarnDays} days, heads up within ${THRESHOLDS.leaseNoticeDays}.`,
    `Heads up ${THRESHOLDS.escalationNoticeDays} days before a scheduled annual rent escalation.`,
  ] },
  { category: "occupancy", items: ["Warning when an investment property has units without an active lease."] },
  { category: "bills", items: [`Critical for unpaid bills past due; warning when due within ${THRESHOLDS.billWarnDays} days.`] },
  { category: "financing", items: [
    `Critical when a loan matures within ${THRESHOLDS.loanMaturityCriticalDays} days or is past maturity; warning within ${THRESHOLDS.loanMaturityWarnDays}.`,
    `Warning ${THRESHOLDS.rateResetWarnDays} days before an adjustable rate resets.`,
    `Warning above ${THRESHOLDS.ltvWarnPct}% loan-to-value; critical when debt exceeds value.`,
    `Heads up when a loan balance has not been confirmed for over ${THRESHOLDS.loanBalanceStaleDays} days. Balances are amortized forward from the last entry.`,
  ] },
  { category: "tax", items: [`Warning within ${THRESHOLDS.taxWarnDays} days of the next tax due date or once it has passed; heads up within ${THRESHOLDS.taxNoticeDays}.`] },
  { category: "valuation", items: [`Heads up when the latest value is older than ${THRESHOLDS.valuationStaleDays} days or only the purchase price is on file.`] },
  { category: "cash_flow", items: ["Warning when an investment property's estimated monthly cash flow is negative."] },
  { category: "data", items: ["Heads up when purchase details or property tax information is missing."] },
];

export default function ChecksPage() {
  const [data, setData] = useState<PortfolioResult | null>(null);
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [category, setCategory] = useState<FindingCategory | "all">("all");
  const [property, setProperty] = useState("all");

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("severity");
    if (s === "critical" || s === "warning" || s === "info") setSeverity(s);
    fetch("/api/checks", { cache: "no-store" }).then((r) => r.json()).then(setData);
  }, []);

  const scoped = useMemo(() => (data?.findings ?? []).filter((f) =>
    (category === "all" || f.category === category) && (property === "all" || f.property_id === property)
  ), [data, category, property]);

  const visible = severity === "all" ? scoped : scoped.filter((f) => f.severity === severity);
  const count = (s: Severity) => scoped.filter((f) => f.severity === s).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Checks</h1>
          <p className="page-subtitle">
            Every property is checked automatically each time you open the app{data ? `, last run ${formatDate(data.generated_on)}` : ""}.
          </p>
        </div>
      </div>

      {/* Filters: one row above the content they scope */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", marginBottom: "1rem" }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {(["all", "critical", "warning", "info"] as SeverityFilter[]).map((s) => (
            <button key={s} className={`tab ${severity === s ? "active" : ""}`} onClick={() => setSeverity(s)}>
              {s === "all" ? "All" : SEVERITY_META[s].label}
              <span className="tab-count">{s === "all" ? scoped.length : count(s)}</span>
            </button>
          ))}
        </div>
        <select className="input" style={{ width: "auto", minWidth: 160 }} value={category} onChange={(e) => setCategory(e.target.value as FindingCategory | "all")} aria-label="Category">
          <option value="all">All categories</option>
          {Object.entries(CATEGORY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className="input" style={{ width: "auto", minWidth: 180 }} value={property} onChange={(e) => setProperty(e.target.value)} aria-label="Property">
          <option value="all">All properties</option>
          {(data?.metrics ?? []).map((m) => <option key={m.property_id} value={m.property_id}>{m.property_name}</option>)}
        </select>
      </div>

      <div className="card" style={{ marginBottom: "1.5rem" }}>
        {!data ? (
          <p className="muted">Running checks...</p>
        ) : data.metrics.length === 0 ? (
          <p className="muted">Add a property to start running checks.</p>
        ) : (
          <FindingsList findings={visible} emptyText={severity === "all" && category === "all" && property === "all" ? "Everything checks out." : "Nothing matches these filters."} />
        )}
      </div>

      <div className="card">
        <h2 className="section-title" style={{ marginBottom: "0.25rem" }}>What gets checked</h2>
        <p className="muted" style={{ fontSize: "0.8125rem", marginBottom: "1rem" }}>
          Thresholds live in one place in the code (THRESHOLDS in src/lib/checks.ts) if you want to tune them.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: "1rem 1.5rem" }}>
          {RULES.map(({ category: c, items }) => {
            const Icon = CATEGORY_META[c].icon;
            return (
              <div key={c}>
                <p style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 700, fontSize: "0.875rem" }}>
                  <Icon size={16} /> {CATEGORY_META[c].label}
                </p>
                <ul style={{ margin: "0.375rem 0 0 1.5rem", fontSize: "0.8125rem", color: "#4a4a4a", lineHeight: 1.5, listStyle: "disc" }}>
                  {items.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
