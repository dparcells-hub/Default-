"use client";

import Link from "next/link";
import {
  Shield, FileText, DoorOpen, Receipt, Landmark, Calculator,
  TrendingUp, DollarSign, ClipboardList, AlertOctagon, AlertTriangle, Info, CheckCircle2,
} from "lucide-react";
import type { Finding, FindingCategory, Severity } from "@/lib/checks";
import { formatDate } from "@/lib/format";

export const CATEGORY_META: Record<FindingCategory, { label: string; icon: typeof Shield }> = {
  insurance: { label: "Insurance", icon: Shield },
  leases: { label: "Leases", icon: FileText },
  occupancy: { label: "Occupancy", icon: DoorOpen },
  bills: { label: "Bills", icon: Receipt },
  financing: { label: "Financing", icon: Landmark },
  tax: { label: "Property tax", icon: Calculator },
  valuation: { label: "Valuation", icon: TrendingUp },
  cash_flow: { label: "Cash flow", icon: DollarSign },
  data: { label: "Missing data", icon: ClipboardList },
};

export const SEVERITY_META: Record<Severity, { label: string; icon: typeof Shield; badge: string }> = {
  critical: { label: "Critical", icon: AlertOctagon, badge: "badge-critical" },
  warning: { label: "Warning", icon: AlertTriangle, badge: "badge-warning" },
  info: { label: "Heads up", icon: Info, badge: "badge-info" },
};

function dueLabel(f: Finding): string | null {
  if (f.days === null || !f.due_date) return null;
  if (f.days < 0) return `${Math.abs(f.days)}d overdue`;
  if (f.days === 0) return "Today";
  return `In ${f.days}d`;
}

interface Props {
  findings: Finding[];
  showProperty?: boolean;
  limit?: number;
  emptyText?: string;
}

export default function FindingsList({ findings, showProperty = true, limit, emptyText = "Everything checks out." }: Props) {
  const shown = limit ? findings.slice(0, limit) : findings;

  if (findings.length === 0) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-success)", fontSize: "0.875rem", fontWeight: 600 }}>
        <CheckCircle2 size={18} />
        {emptyText}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      {shown.map((f) => {
        const Cat = CATEGORY_META[f.category].icon;
        const sev = SEVERITY_META[f.severity];
        const SevIcon = sev.icon;
        const due = dueLabel(f);
        return (
          <Link key={f.id} href={`/properties/${f.property_id}`} className={`finding finding-${f.severity}`}>
            <Cat size={18} style={{ flexShrink: 0, marginTop: 2, color: "#4a4a4a" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.375rem 0.5rem" }}>
                <span className={`badge ${sev.badge}`}>
                  <SevIcon size={12} />
                  {sev.label}
                </span>
                <span style={{ fontWeight: 700, fontSize: "0.875rem" }}>{f.title}</span>
              </div>
              <p style={{ fontSize: "0.8125rem", color: "#4a4a4a", marginTop: "0.3125rem", lineHeight: 1.45 }}>{f.detail}</p>
              {showProperty && (
                <p style={{ fontSize: "0.75rem", color: "var(--color-muted)", marginTop: "0.25rem" }}>{f.property_name}</p>
              )}
            </div>
            {due && (
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <span className={`badge ${f.days! < 0 ? "badge-critical" : "badge-neutral"}`}>{due}</span>
                <p style={{ fontSize: "0.6875rem", color: "var(--color-muted)", marginTop: "0.25rem", whiteSpace: "nowrap" }}>{formatDate(f.due_date)}</p>
              </div>
            )}
          </Link>
        );
      })}
      {limit && findings.length > limit && (
        <Link href="/checks" style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--jll-red)", textDecoration: "none", marginTop: "0.25rem" }}>
          {findings.length - limit} more on the Checks page
        </Link>
      )}
    </div>
  );
}
