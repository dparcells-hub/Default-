"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import type { InsuranceCertificate } from "@/lib/types";

interface Props {
  propertyId: string;
  certificate: InsuranceCertificate | null;
  onClose: () => void;
  onSave: () => void;
}

const COVERAGE_TYPES = [
  "general_liability", "property", "flood", "earthquake",
  "umbrella", "workers_comp", "landlord",
];

export default function InsuranceModal({ propertyId, certificate, onClose, onSave }: Props) {
  const isEdit = !!certificate;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    provider: certificate?.provider || "",
    policy_number: certificate?.policy_number || "",
    coverage_type: certificate?.coverage_type || "general_liability",
    coverage_amount: certificate?.coverage_amount || 0,
    premium: certificate?.premium || 0,
    effective_date: certificate?.effective_date || new Date().toISOString().split("T")[0],
    expiration_date: certificate?.expiration_date || "",
    status: certificate?.status || "active",
    insured_name: certificate?.insured_name || "",
    notes: certificate?.notes || "",
  });

  function update(field: string, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = isEdit ? `/api/insurance/${certificate.id}` : "/api/insurance";
      await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          property_id: propertyId,
          coverage_amount: Number(form.coverage_amount) || null,
          premium: Number(form.premium) || null,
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
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{isEdit ? "Edit Certificate" : "Add Insurance Certificate"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Insurance Provider *</label>
              <input className="input" value={form.provider} onChange={(e) => update("provider", e.target.value)} required placeholder="e.g., State Farm" />
            </div>
            <div>
              <label className="label">Policy Number *</label>
              <input className="input" value={form.policy_number} onChange={(e) => update("policy_number", e.target.value)} required placeholder="e.g., POL-123456" />
            </div>
            <div>
              <label className="label">Coverage Type *</label>
              <select className="input" value={form.coverage_type} onChange={(e) => update("coverage_type", e.target.value)}>
                {COVERAGE_TYPES.map((t) => (
                  <option key={t} value={t} style={{ textTransform: "capitalize" }}>
                    {t.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Coverage Amount</label>
              <input className="input" type="number" step="0.01" value={form.coverage_amount} onChange={(e) => update("coverage_amount", e.target.value)} />
            </div>
            <div>
              <label className="label">Annual Premium</label>
              <input className="input" type="number" step="0.01" value={form.premium} onChange={(e) => update("premium", e.target.value)} />
            </div>
            <div>
              <label className="label">Effective Date *</label>
              <input className="input" type="date" value={form.effective_date} onChange={(e) => update("effective_date", e.target.value)} required />
            </div>
            <div>
              <label className="label">Expiration Date *</label>
              <input className="input" type="date" value={form.expiration_date} onChange={(e) => update("expiration_date", e.target.value)} required />
            </div>
            <div>
              <label className="label">Insured Name</label>
              <input className="input" value={form.insured_name} onChange={(e) => update("insured_name", e.target.value)} placeholder="Name on policy" />
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => update("status", e.target.value)}>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Notes</label>
              <textarea className="input" value={form.notes} onChange={(e) => update("notes", e.target.value)} />
            </div>
          </div>
          <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Update Certificate" : "Add Certificate"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
