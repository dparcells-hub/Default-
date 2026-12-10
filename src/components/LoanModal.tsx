"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import { localToday } from "@/lib/checks";
import type { Loan } from "@/lib/types";
import { LOAN_TYPE_LABELS, RATE_TYPE_LABELS } from "@/lib/format";

interface Props {
  propertyId: string;
  loan: Loan | null;
  onClose: () => void;
  onSave: () => void;
}

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export default function LoanModal({ propertyId, loan, onClose, onSave }: Props) {
  const isEdit = !!loan;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    lender: s(loan?.lender),
    loan_type: loan?.loan_type || "mortgage",
    original_amount: s(loan?.original_amount),
    current_balance: s(loan?.current_balance),
    balance_as_of: loan?.balance_as_of || localToday(),
    interest_rate: s(loan?.interest_rate),
    rate_type: loan?.rate_type || "fixed",
    rate_adjust_date: s(loan?.rate_adjust_date),
    monthly_payment: s(loan?.monthly_payment),
    origination_date: s(loan?.origination_date),
    maturity_date: s(loan?.maturity_date),
    notes: s(loan?.notes),
  });

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [name]: e.target.value })),
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(isEdit ? `/api/loans/${loan.id}` : "/api/loans", {
        method: isEdit ? "PUT" : "POST",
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
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 700 }}>{isEdit ? "Edit loan" : "Add loan"}</h2>
          <button aria-label="Close" onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b6b6b" }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div>
              <label className="label">Lender *</label>
              <input className="input" {...field("lender")} required />
            </div>
            <div>
              <label className="label">Loan type</label>
              <select className="input" {...field("loan_type")}>
                {Object.entries(LOAN_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Current balance *</label>
              <input className="input" type="number" min={0} step="0.01" {...field("current_balance")} required />
            </div>
            <div>
              <label className="label">Balance as of *</label>
              <input className="input" type="date" {...field("balance_as_of")} required />
              <p className="hint">From your latest statement. The app amortizes it forward.</p>
            </div>
            <div>
              <label className="label">Interest rate %</label>
              <input className="input" type="number" min={0} step="0.001" {...field("interest_rate")} />
            </div>
            <div>
              <label className="label">Monthly payment (principal + interest)</label>
              <input className="input" type="number" min={0} step="0.01" {...field("monthly_payment")} />
              <p className="hint">Leave escrow out; taxes and insurance are tracked separately.</p>
            </div>
            <div>
              <label className="label">Rate type</label>
              <select className="input" {...field("rate_type")}>
                {Object.entries(RATE_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {form.rate_type === "adjustable" ? (
              <div>
                <label className="label">Next rate reset</label>
                <input className="input" type="date" {...field("rate_adjust_date")} />
              </div>
            ) : <div />}
            <div>
              <label className="label">Original amount</label>
              <input className="input" type="number" min={0} {...field("original_amount")} />
            </div>
            <div>
              <label className="label">Origination date</label>
              <input className="input" type="date" {...field("origination_date")} />
            </div>
            <div>
              <label className="label">Maturity / balloon date</label>
              <input className="input" type="date" {...field("maturity_date")} />
            </div>
            <div className="span-2">
              <label className="label">Notes</label>
              <textarea className="input" {...field("notes")} placeholder="Prepayment terms, covenants, servicer contact..." />
            </div>
          </div>
          {error && <p className="negative" style={{ fontSize: "0.8125rem", marginTop: "1rem" }}>{error}</p>}
          <div style={{ marginTop: "1.25rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : isEdit ? "Save loan" : "Add loan"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
