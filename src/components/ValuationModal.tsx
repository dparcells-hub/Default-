"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import { localToday } from "@/lib/checks";
import { VALUATION_SOURCE_LABELS } from "@/lib/format";

interface Props {
  propertyId: string;
  onClose: () => void;
  onSave: () => void;
}

export default function ValuationModal({ propertyId, onClose, onSave }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    value: "",
    as_of: localToday(),
    source: "online_estimate",
    notes: "",
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/valuations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, property_id: propertyId }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Save failed");
      onSave();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: "28rem" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 700 }}>Record a value</h2>
          <button aria-label="Close" onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b6b6b" }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div>
              <label className="label">Value *</label>
              <input className="input" type="number" min={1} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required autoFocus />
            </div>
            <div>
              <label className="label">As of *</label>
              <input className="input" type="date" value={form.as_of} onChange={(e) => setForm({ ...form, as_of: e.target.value })} required />
            </div>
            <div className="span-2">
              <label className="label">Source</label>
              <select className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {Object.entries(VALUATION_SOURCE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="span-2">
              <label className="label">Notes</label>
              <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Appraiser, comps used, etc." />
            </div>
          </div>
          {error && <p className="negative" style={{ fontSize: "0.8125rem", marginTop: "1rem" }}>{error}</p>}
          <div style={{ marginTop: "1.25rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save value"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
