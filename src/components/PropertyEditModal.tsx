"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import type { Property } from "@/lib/types";
import PropertyFormFields, { propertyFormState, type PropertyFormState } from "./PropertyFormFields";

interface Props {
  property: Property;
  onClose: () => void;
  onSave: () => void;
}

export default function PropertyEditModal({ property, onClose, onSave }: Props) {
  const [form, setForm] = useState<PropertyFormState>(() => propertyFormState(property));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/properties/${property.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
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
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 700 }}>Edit property</h2>
          <button aria-label="Close" onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b6b6b" }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <PropertyFormFields form={form} onChange={(f, v) => setForm((prev) => ({ ...prev, [f]: v }))} />
          {error && <p className="negative" style={{ fontSize: "0.8125rem", marginTop: "1rem" }}>{error}</p>}
          <div style={{ marginTop: "1.5rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
