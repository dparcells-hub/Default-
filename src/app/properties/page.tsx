"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Plus, MapPin } from "lucide-react";
import type { PropertyMetrics } from "@/lib/checks";
import { formatCompactCurrency, formatCurrency, formatPct, humanize, USAGE_LABELS } from "@/lib/format";

interface PropertyRow {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  property_type: string;
  usage: string;
  units: number;
  active_leases: number;
  monthly_income: number;
  metrics: PropertyMetrics | null;
}

function CheckStatus({ m }: { m: PropertyMetrics | null }) {
  if (!m) return null;
  const { critical, warning } = m.checks;
  if (critical > 0) return <span className="badge badge-critical">{critical} critical</span>;
  if (warning > 0) return <span className="badge badge-warning">{warning} {warning === 1 ? "warning" : "warnings"}</span>;
  return <span className="badge badge-success">All clear</span>;
}

export default function PropertiesPage() {
  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/properties", { cache: "no-store" })
      .then((r) => r.json())
      .then(setProperties)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="muted" style={{ padding: "4rem 0", textAlign: "center" }}>Loading properties...</p>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Properties</h1>
          <p className="page-subtitle">
            {properties.length} {properties.length === 1 ? "property" : "properties"} in your portfolio
          </p>
        </div>
        <Link href="/properties/new" className="btn btn-primary">
          <Plus size={16} /> Add property
        </Link>
      </div>

      {properties.length === 0 ? (
        <div className="card empty-state">
          <Building2 size={44} style={{ color: "#c4c4c4", margin: "0 auto 1rem" }} />
          <h2 className="section-title" style={{ fontSize: "1.125rem", marginBottom: "0.5rem" }}>No properties yet</h2>
          <p className="muted" style={{ marginBottom: "1.5rem" }}>Add your first property, or load the sample portfolio from the Portfolio page.</p>
          <Link href="/properties/new" className="btn btn-primary"><Plus size={16} /> Add your first property</Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 330px), 1fr))", gap: "1rem" }}>
          {properties.map((p) => {
            const m = p.metrics;
            return (
              <Link key={p.id} href={`/properties/${p.id}`} className="card" style={{ textDecoration: "none", color: "inherit", display: "block" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>{p.name}</h3>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#6b6b6b", fontSize: "0.8125rem", marginTop: "0.125rem" }}>
                      <MapPin size={12} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.address}, {p.city}, {p.state}</span>
                    </div>
                  </div>
                  <CheckStatus m={m} />
                </div>
                <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
                  <span className="badge badge-neutral">{USAGE_LABELS[p.usage] ?? "Investment"}</span>
                  <span className="badge badge-neutral">{humanize(p.property_type)}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", marginTop: "1rem", background: "var(--color-surface)", borderRadius: "0.5rem", padding: "0.75rem" }}>
                  <div>
                    <p className="eyebrow">Value</p>
                    <p style={{ fontWeight: 700, marginTop: 2 }}>{formatCompactCurrency(m?.value)}</p>
                  </div>
                  <div>
                    <p className="eyebrow">Equity</p>
                    <p style={{ fontWeight: 700, marginTop: 2 }}>{formatCompactCurrency(m?.equity)}</p>
                  </div>
                  <div>
                    {p.usage === "investment" || !p.usage ? (
                      <>
                        <p className="eyebrow">Rent / mo</p>
                        <p style={{ fontWeight: 700, marginTop: 2 }}>{formatCurrency(m?.monthly_income ?? p.monthly_income)}</p>
                      </>
                    ) : (
                      <>
                        <p className="eyebrow">LTV</p>
                        <p style={{ fontWeight: 700, marginTop: 2 }}>{formatPct(m?.ltv)}</p>
                      </>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
