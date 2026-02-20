"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import type { Expense } from "@/lib/types";

interface Props {
  propertyId: string;
  expense: Expense | null;
  onClose: () => void;
  onSave: () => void;
}

const CATEGORIES = [
  "mortgage", "insurance", "tax", "utilities", "maintenance",
  "management", "landscaping", "legal", "hoa", "other",
];

export default function ExpenseModal({ propertyId, expense, onClose, onSave }: Props) {
  const isEdit = !!expense;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category: expense?.category || "other",
    description: expense?.description || "",
    amount: expense?.amount || 0,
    date: expense?.date || new Date().toISOString().split("T")[0],
    recurring: expense?.recurring || 0,
    recurring_frequency: expense?.recurring_frequency || "monthly",
    vendor: expense?.vendor || "",
    due_date: expense?.due_date || "",
    paid: expense?.paid || 0,
  });

  function update(field: string, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = isEdit ? `/api/expenses/${expense.id}` : "/api/expenses";
      await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          property_id: propertyId,
          amount: Number(form.amount),
          recurring: form.recurring ? 1 : 0,
          paid: form.paid ? 1 : 0,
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
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{isEdit ? "Edit Expense" : "Add New Expense"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Description *</label>
              <input className="input" value={form.description} onChange={(e) => update("description", e.target.value)} required placeholder="e.g., Monthly water bill" />
            </div>
            <div>
              <label className="label">Category *</label>
              <select className="input" value={form.category} onChange={(e) => update("category", e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} style={{ textTransform: "capitalize" }}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Amount *</label>
              <input className="input" type="number" step="0.01" value={form.amount} onChange={(e) => update("amount", e.target.value)} required />
            </div>
            <div>
              <label className="label">Date *</label>
              <input className="input" type="date" value={form.date} onChange={(e) => update("date", e.target.value)} required />
            </div>
            <div>
              <label className="label">Due Date</label>
              <input className="input" type="date" value={form.due_date} onChange={(e) => update("due_date", e.target.value)} />
            </div>
            <div>
              <label className="label">Vendor</label>
              <input className="input" value={form.vendor} onChange={(e) => update("vendor", e.target.value)} placeholder="e.g., City Water Co" />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", cursor: "pointer", marginTop: "1.25rem" }}>
                <input type="checkbox" checked={!!form.recurring} onChange={(e) => update("recurring", e.target.checked ? 1 : 0)} />
                Recurring
              </label>
            </div>
            {form.recurring ? (
              <div>
                <label className="label">Frequency</label>
                <select className="input" value={form.recurring_frequency} onChange={(e) => update("recurring_frequency", e.target.value)}>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="annually">Annually</option>
                </select>
              </div>
            ) : null}
            <div style={{ gridColumn: "span 2" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", cursor: "pointer" }}>
                <input type="checkbox" checked={!!form.paid} onChange={(e) => update("paid", e.target.checked ? 1 : 0)} />
                Mark as Paid
              </label>
            </div>
          </div>
          <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Update Expense" : "Add Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
