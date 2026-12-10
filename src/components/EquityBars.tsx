"use client";

import { useState } from "react";
import Link from "next/link";
import type { PropertyMetrics } from "@/lib/checks";
import { formatCompactCurrency, formatCurrency, formatPct } from "@/lib/format";

/**
 * Horizontal bars, one per property: value split into equity (from the
 * baseline) and debt. Exact figures live in the portfolio table below the
 * chart; hover or focus a segment for its value.
 */
interface Tip {
  x: number;
  y: number;
  property: string;
  series: "Equity" | "Debt";
  value: number;
  share: number | null;
}

const BAR = 14;

export default function EquityBars({ metrics }: { metrics: PropertyMetrics[] }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const rows = metrics
    .filter((m) => m.value && m.value > 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  if (rows.length === 0) {
    return <p className="muted" style={{ fontSize: "0.875rem" }}>Add a value to a property to see its equity and debt here.</p>;
  }

  const max = Math.max(...rows.map((m) => Math.max(m.value ?? 0, m.debt)));

  const show = (e: { clientX: number; clientY: number }, m: PropertyMetrics, series: Tip["series"], value: number) =>
    setTip({ x: e.clientX, y: e.clientY, property: m.property_name, series, value, share: m.value ? (value / m.value) * 100 : null });

  const focusTip = (el: HTMLElement, m: PropertyMetrics, series: Tip["series"], value: number) => {
    const r = el.getBoundingClientRect();
    show({ clientX: r.left + r.width / 2, clientY: r.top }, m, series, value);
  };

  return (
    <div className="viz">
      <div className="viz-legend" style={{ marginBottom: "0.875rem" }}>
        <span><span className="viz-swatch" style={{ background: "var(--viz-equity)" }} />Equity</span>
        <span><span className="viz-swatch" style={{ background: "var(--viz-debt)" }} />Debt</span>
        <span style={{ marginLeft: "auto" }}>Bar end shows total value</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }} onPointerLeave={() => setTip(null)}>
        {rows.map((m) => {
          const equity = Math.max(0, (m.value ?? 0) - m.debt);
          const total = Math.max(m.value ?? 0, m.debt);
          const eqPct = (equity / max) * 100;
          const debtPct = (m.debt / max) * 100;
          const hasDebt = m.debt > 0;
          return (
            <div key={m.property_id}>
              <Link href={`/properties/${m.property_id}`} style={{ fontSize: "0.8125rem", color: "var(--viz-ink)", textDecoration: "none", fontWeight: 600, display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {m.property_name}
              </Link>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.3125rem" }}>
                <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 2, height: BAR + 10 }}>
                  {equity > 0 && (
                    <div
                      tabIndex={0}
                      role="img"
                      aria-label={`${m.property_name} equity ${formatCurrency(equity)}`}
                      onPointerMove={(e) => show(e, m, "Equity", equity)}
                      onFocus={(e) => focusTip(e.currentTarget, m, "Equity", equity)}
                      onBlur={() => setTip(null)}
                      style={{ width: `${eqPct}%`, height: BAR + 10, display: "flex", alignItems: "center", cursor: "default", outline: "none" }}
                    >
                      <div style={{
                        width: "100%", height: BAR, background: "var(--viz-equity)",
                        borderRadius: hasDebt ? 0 : "0 4px 4px 0",
                        opacity: tip && tip.property === m.property_name && tip.series !== "Equity" ? 0.55 : 1,
                      }} />
                    </div>
                  )}
                  {hasDebt && (
                    <div
                      tabIndex={0}
                      role="img"
                      aria-label={`${m.property_name} debt ${formatCurrency(m.debt)}`}
                      onPointerMove={(e) => show(e, m, "Debt", m.debt)}
                      onFocus={(e) => focusTip(e.currentTarget, m, "Debt", m.debt)}
                      onBlur={() => setTip(null)}
                      style={{ width: `${debtPct}%`, height: BAR + 10, display: "flex", alignItems: "center", cursor: "default", outline: "none" }}
                    >
                      <div style={{
                        width: "100%", height: BAR, background: "var(--viz-debt)", borderRadius: "0 4px 4px 0",
                        opacity: tip && tip.property === m.property_name && tip.series !== "Debt" ? 0.55 : 1,
                      }} />
                    </div>
                  )}
                </div>
                <span style={{ fontSize: "0.75rem", color: "var(--viz-ink-2)", minWidth: 52, textAlign: "right" }}>
                  {formatCompactCurrency(total)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {tip && (
        <div className="viz-tooltip" style={{ left: Math.min(tip.x + 14, (typeof window !== "undefined" ? window.innerWidth : 9999) - 200), top: tip.y + 14 }}>
          <div style={{ fontSize: "0.9375rem", fontWeight: 700 }}>{formatCurrency(tip.value)}</div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--viz-ink-2)", marginTop: 2 }}>
            <span style={{ width: 12, height: 2, background: tip.series === "Equity" ? "var(--viz-equity)" : "var(--viz-debt)", display: "inline-block" }} />
            {tip.series}{tip.share !== null ? ` · ${formatPct(tip.share)} of value` : ""}
          </div>
          <div style={{ color: "var(--viz-ink-2)", marginTop: 2 }}>{tip.property}</div>
        </div>
      )}
    </div>
  );
}
