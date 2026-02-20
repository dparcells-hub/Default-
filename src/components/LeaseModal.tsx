"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import type { Lease } from "@/lib/types";

interface Props {
  propertyId: string;
  lease: Lease | null;
  onClose: () => void;
  onSave: () => void;
}

export default function LeaseModal({ propertyId, lease, onClose, onSave }: Props) {
  const isEdit = !!lease;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tenant_name: lease?.tenant_name || "",
    unit_number: lease?.unit_number || "",
    monthly_rent: lease?.monthly_rent || 0,
    security_deposit: lease?.security_deposit || 0,
    lease_start: lease?.lease_start || new Date().toISOString().split("T")[0],
    lease_end: lease?.lease_end || "",
    rent_due_day: lease?.rent_due_day || 1,
    status: lease?.status || "active",
    escalation_rate: lease?.escalation_rate || 0,
    notes: lease?.notes || "",
  });

  function update(field: string, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = isEdit ? `/api/leases/${lease.id}` : "/api/leases";
      await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          property_id: propertyId,
          monthly_rent: Number(form.monthly_rent),
          security_deposit: Number(form.security_deposit),
          rent_due_day: Number(form.rent_due_day),
          escalation_rate: Number(form.escalation_rate),
        }),
      });
      onSave();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{isEdit ? "Edit Lease" : "Add New Lease"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Tenant Name *</label>
              <input className="input" value={form.tenant_name} onChange={(e) => update("tenant_name", e.target.value)} required />
            </div>
            <div>
              <label className="label">Unit Number</label>
              <input className="input" value={form.unit_number} onChange={(e) => update("unit_number", e.target.value)} placeholder="e.g., 1A" />
            </div>
            <div>
              <label className="label">Monthly Rent *</label>
              <input className="input" type="number" step="0.01" value={form.monthly_rent} onChange={(e) => update("monthly_rent", e.target.value)} required />
            </div>
            <div>
              <label className="label">Security Deposit</label>
              <input className="input" type="number" step="0.01" value={form.security_deposit} onChange={(e) => update("security_deposit", e.target.value)} />
            </div>
            <div>
              <label className="label">Rent Due Day</label>
              <input className="input" type="number" min={1} max={31} value={form.rent_due_day} onChange={(e) => update("rent_due_day", e.target.value)} />
            </div>
            <div>
              <label className="label">Lease Start *</label>
              <input className="input" type="date" value={form.lease_start} onChange={(e) => update("lease_start", e.target.value)} required />
            </div>
            <div>
              <label className="label">Lease End *</label>
              <input className="input" type="date" value={form.lease_end} onChange={(e) => update("lease_end", e.target.value)} required />
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => update("status", e.target.value)}>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="terminated">Terminated</option>
              </select>
            </div>
            <div>
              <label className="label">Annual Escalation %</label>
              <input className="input" type="number" step="0.1" value={form.escalation_rate} onChange={(e) => update("escalation_rate", e.target.value)} />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Notes</label>
              <textarea className="input" value={form.notes} onChange={(e) => update("notes", e.target.value)} />
            </div>
          </div>
          <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Update Lease" : "Add Lease"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
