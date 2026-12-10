"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Building2, AlertOctagon, AlertTriangle, Info, Sparkles, Trash2 } from "lucide-react";
import type { PortfolioResult, PropertyMetrics } from "@/lib/checks";
import FindingsList from "@/components/FindingsList";
import EquityBars from "@/components/EquityBars";
import { formatCompactCurrency, formatCurrency, formatDate, formatPct, USAGE_LABELS } from "@/lib/format";

export default function PortfolioDashboard() {
  const [data, setData] = useState<PortfolioResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/checks", { cache: "no-store" });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(null);
    } catch {
      setError("Could not load the portfolio. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function sampleData(method: "POST" | "DELETE") {
    if (method === "DELETE" && !confirm("Remove all sample properties and their records?")) return;
    setBusy(true);
    await fetch("/api/sample-data", { method });
    await load();
    setBusy(false);
  }

  if (loading) {
    return <p className="muted" style={{ padding: "4rem 0", textAlign: "center" }}>Loading portfolio...</p>;
  }
  if (error || !data) {
    return <p className="negative" style={{ padding: "4rem 0", textAlign: "center" }}>{error}</p>;
  }

  const { totals, summary, findings, metrics } = data;
  const hasSample = metrics.some((m) => m.property_id.startsWith("sample-"));

  if (metrics.length === 0) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Portfolio</h1>
            <p className="page-subtitle">Every property, its value, debt and the checks that need attention, in one place.</p>
          </div>
        </div>
        <div className="card empty-state">
          <Building2 size={44} style={{ color: "#c4c4c4", margin: "0 auto 1rem" }} />
          <h2 className="section-title" style={{ fontSize: "1.125rem" }}>No properties yet</h2>
          <p className="muted" style={{ margin: "0.5rem auto 1.5rem", maxWidth: 460, fontSize: "0.875rem" }}>
            Add your first property, or load a sample portfolio to see how value tracking and automatic checks work.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/properties/new" className="btn btn-primary"><Plus size={16} /> Add property</Link>
            <button className="btn btn-secondary" onClick={() => sampleData("POST")} disabled={busy}>
              <Sparkles size={16} /> {busy ? "Loading..." : "Load sample portfolio"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const urgent = findings.filter((f) => f.severity !== "info");

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Portfolio</h1>
          <p className="page-subtitle">
            {totals.properties} {totals.properties === 1 ? "property" : "properties"} · checked {formatDate(data.generated_on)}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {hasSample && (
            <button className="btn btn-secondary btn-sm" onClick={() => sampleData("DELETE")} disabled={busy}>
              <Trash2 size={14} /> Remove sample data
            </button>
          )}
          <Link href="/properties/new" className="btn btn-primary btn-sm"><Plus size={14} /> Add property</Link>
        </div>
      </div>

      {/* Checks summary */}
      <div className="sev-grid">
        <SeverityTile href="/checks?severity=critical" icon={<AlertOctagon size={18} />} label="Critical" count={summary.critical} color="var(--jll-red)" />
        <SeverityTile href="/checks?severity=warning" icon={<AlertTriangle size={18} />} label="Warnings" count={summary.warning} color="#c98300" />
        <SeverityTile href="/checks?severity=info" icon={<Info size={18} />} label="Heads up" count={summary.info} color="#5f6f82" />
      </div>

      {/* Hero + KPIs */}
      <div className="card" style={{ marginBottom: "1rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem 3rem", alignItems: "flex-end" }}>
          <div>
            <p className="eyebrow">Total equity</p>
            <p style={{ fontSize: "3rem", fontWeight: 700, lineHeight: 1.05, marginTop: "0.375rem", color: "var(--jll-black)" }}>
              {formatCompactCurrency(totals.total_equity)}
            </p>
            {Math.round(totals.my_equity) !== Math.round(totals.total_equity) && (
              <p className="kpi-sub">Your share after partial ownership: {formatCurrency(totals.my_equity)}</p>
            )}
          </div>
          <div className="kpi-grid" style={{ flex: 1, minWidth: "min(100%, 280px)", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))" }}>
            <Kpi label="Portfolio value" value={formatCompactCurrency(totals.total_value)} sub={`Cost basis ${formatCompactCurrency(totals.total_cost_basis)}`} />
            <Kpi label="Total debt" value={formatCompactCurrency(totals.total_debt)} sub={`Loan-to-value ${formatPct(totals.ltv)}`} />
            <Kpi label="Monthly rent" value={formatCurrency(totals.monthly_income)} sub={totals.occupancy_rate !== null ? `${formatPct(totals.occupancy_rate)} occupied (${totals.occupied_units}/${totals.units} units)` : "No rental units"} />
            <Kpi
              label="Rental cash flow"
              value={formatCurrency(totals.monthly_cash_flow)}
              tone={totals.monthly_cash_flow < 0 ? "negative" : undefined}
              sub={`Monthly, after ${formatCompactCurrency(totals.rental_debt_service)} loan payments${totals.personal_carrying_cost > 0 ? ` · homes cost ${formatCompactCurrency(totals.personal_carrying_cost)}/mo` : ""}`}
            />
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: "1rem", marginBottom: "1rem" }}>
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "1rem", gap: "1rem" }}>
            <h2 className="section-title">Needs attention</h2>
            <Link href="/checks" style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--jll-red)", textDecoration: "none" }}>All checks</Link>
          </div>
          <FindingsList
            findings={urgent}
            limit={6}
            emptyText={summary.info > 0 ? `No critical items or warnings. ${summary.info} lower-priority notes on the Checks page.` : "Everything checks out."}
          />
        </div>
        <div className="card">
          <h2 className="section-title" style={{ marginBottom: "0.25rem" }}>Value by property: equity and debt</h2>
          <p className="muted" style={{ fontSize: "0.75rem", marginBottom: "1rem" }}>Latest recorded value; debt amortized to today.</p>
          <EquityBars metrics={metrics} />
        </div>
      </div>

      <PortfolioTable metrics={metrics} />
    </div>
  );
}

function SeverityTile({ href, icon, label, count, color }: { href: string; icon: React.ReactNode; label: string; count: number; color: string }) {
  return (
    <Link href={href} className="card sev-tile">
      <span className="sev-label">
        <span style={{ color: count > 0 ? color : "#b5b5b5", display: "flex" }}>{icon}</span>
        {label}
      </span>
      <span className="sev-count" style={{ color: count > 0 ? "var(--jll-black)" : "#b5b5b5" }}>{count}</span>
    </Link>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "negative" }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className={`kpi-value ${tone ?? ""}`}>{value}</p>
      {sub && <p className="kpi-sub">{sub}</p>}
    </div>
  );
}

function CheckChips({ m }: { m: PropertyMetrics }) {
  const { critical, warning, info } = m.checks;
  if (critical + warning + info === 0) return <span className="badge badge-success">All clear</span>;
  return (
    <span style={{ display: "inline-flex", gap: "0.25rem" }}>
      {critical > 0 && <span className="badge badge-critical" title="Critical">{critical}</span>}
      {warning > 0 && <span className="badge badge-warning" title="Warnings">{warning}</span>}
      {info > 0 && <span className="badge badge-info" title="Heads up">{info}</span>}
    </span>
  );
}

function PortfolioTable({ metrics }: { metrics: PropertyMetrics[] }) {
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "1.25rem 1.5rem 0.875rem" }}>
        <h2 className="section-title">All properties</h2>
      </div>
      <div className="table-wrapper">
        <table className="table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Use</th>
              <th className="num">Value</th>
              <th className="num">Debt</th>
              <th className="num">Equity</th>
              <th className="num">LTV</th>
              <th className="num">Rent / mo</th>
              <th className="num">Cash flow / mo</th>
              <th className="num">Cap rate</th>
              <th>Checks</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.property_id}>
                <td>
                  <Link href={`/properties/${m.property_id}`} style={{ fontWeight: 600, color: "var(--jll-black)", textDecoration: "none" }}>
                    {m.property_name}
                  </Link>
                  <div className="muted" style={{ fontSize: "0.75rem" }}>
                    {m.city}, {m.state}{m.ownership_percentage < 100 ? ` · ${m.ownership_percentage}% owned` : ""}
                  </div>
                </td>
                <td style={{ whiteSpace: "nowrap" }}>{USAGE_LABELS[m.usage] ?? m.usage}</td>
                <td className="num">
                  {formatCurrency(m.value)}
                  {m.value_basis === "purchase_price" && <div className="muted" style={{ fontSize: "0.6875rem" }}>purchase price</div>}
                </td>
                <td className="num">{formatCurrency(m.debt)}</td>
                <td className="num" style={{ fontWeight: 600 }}>{formatCurrency(m.equity)}</td>
                <td className="num">{formatPct(m.ltv)}</td>
                <td className="num">{m.usage === "investment" ? formatCurrency(m.monthly_income) : "-"}</td>
                <td className={`num ${m.usage === "investment" && m.monthly_cash_flow < 0 ? "negative" : ""}`}>
                  {m.usage === "investment" ? formatCurrency(m.monthly_cash_flow) : formatCurrency(-(m.monthly_operating_expenses + m.monthly_debt_service))}
                </td>
                <td className="num">{formatPct(m.cap_rate, 1)}</td>
                <td><CheckChips m={m} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: "0.75rem", padding: "0.875rem 1.5rem 1.25rem" }}>
        Cash flow is a monthly run rate: in-place rent less property tax, insurance premiums, HOA, recurring expenses and loan payments.
        For homes and second homes it shows the monthly carrying cost.
      </p>
    </div>
  );
}
