"use client";

import type { Property } from "@/lib/types";

export interface PropertyFormState {
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  property_type: string;
  units: string;
  usage: string;
  ownership_percentage: string;
  entity_name: string;
  purchase_price: string;
  purchase_date: string;
  square_footage: string;
  year_built: string;
  annual_property_tax: string;
  next_tax_due_date: string;
  hoa_monthly: string;
  notes: string;
  current_value: string;
}

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export function propertyFormState(p?: Property | null): PropertyFormState {
  return {
    name: s(p?.name),
    address: s(p?.address),
    city: s(p?.city),
    state: s(p?.state),
    zip: s(p?.zip),
    property_type: p?.property_type || "residential",
    units: s(p?.units ?? 1),
    usage: p?.usage || "investment",
    ownership_percentage: s(p?.ownership_percentage ?? 100),
    entity_name: s(p?.entity_name),
    purchase_price: s(p?.purchase_price),
    purchase_date: s(p?.purchase_date),
    square_footage: s(p?.square_footage),
    year_built: s(p?.year_built),
    annual_property_tax: s(p?.annual_property_tax),
    next_tax_due_date: s(p?.next_tax_due_date),
    hoa_monthly: s(p?.hoa_monthly),
    notes: s(p?.notes),
    current_value: "",
  };
}

interface Props {
  form: PropertyFormState;
  onChange: (field: keyof PropertyFormState, value: string) => void;
  showCurrentValue?: boolean;
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: "1.5rem" }}>
      <h3 className="section-title" style={{ fontSize: "0.9375rem" }}>{title}</h3>
      {hint && <p className="hint" style={{ marginBottom: "0.75rem" }}>{hint}</p>}
      <div className="form-grid" style={{ marginTop: hint ? 0 : "0.75rem" }}>{children}</div>
    </div>
  );
}

export default function PropertyFormFields({ form, onChange, showCurrentValue }: Props) {
  const field = (name: keyof PropertyFormState) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(name, e.target.value),
  });

  return (
    <div>
      <div className="form-grid">
        <div className="span-2">
          <label className="label">Property name *</label>
          <input className="input" {...field("name")} required placeholder="e.g., Oak Street Apartments" />
        </div>
        <div className="span-2">
          <label className="label">Street address *</label>
          <input className="input" {...field("address")} required placeholder="123 Main St" />
        </div>
        <div>
          <label className="label">City *</label>
          <input className="input" {...field("city")} required />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <div>
            <label className="label">State *</label>
            <input className="input" {...field("state")} required maxLength={2} placeholder="NJ" />
          </div>
          <div>
            <label className="label">ZIP *</label>
            <input className="input" {...field("zip")} required inputMode="numeric" />
          </div>
        </div>
        <div>
          <label className="label">How you use it</label>
          <select className="input" {...field("usage")}>
            <option value="investment">Investment / rental</option>
            <option value="primary_residence">Primary residence</option>
            <option value="second_home">Second home</option>
            <option value="land_hold">Land hold</option>
          </select>
        </div>
        <div>
          <label className="label">Property type</label>
          <select className="input" {...field("property_type")}>
            <option value="residential">Residential</option>
            <option value="commercial">Commercial / retail</option>
            <option value="office">Office</option>
            <option value="industrial">Industrial</option>
            <option value="mixed_use">Mixed use</option>
            <option value="land">Land</option>
          </select>
        </div>
        <div>
          <label className="label">Units</label>
          <input className="input" type="number" min={0} {...field("units")} />
          <p className="hint">Rentable units or suites; used for occupancy.</p>
        </div>
      </div>

      <Group title="Ownership">
        <div>
          <label className="label">Owning entity</label>
          <input className="input" {...field("entity_name")} placeholder="e.g., Oak Street Holdings LLC" />
        </div>
        <div>
          <label className="label">Your ownership %</label>
          <input className="input" type="number" min={0} max={100} step="0.01" {...field("ownership_percentage")} />
        </div>
      </Group>

      <Group title="Purchase and value">
        <div>
          <label className="label">Purchase price</label>
          <input className="input" type="number" min={0} {...field("purchase_price")} />
        </div>
        <div>
          <label className="label">Purchase date</label>
          <input className="input" type="date" {...field("purchase_date")} />
        </div>
        {showCurrentValue && (
          <div className="span-2">
            <label className="label">Current estimated value</label>
            <input className="input" type="number" min={0} {...field("current_value")} placeholder="Optional" />
            <p className="hint">Saved as today&apos;s valuation. You can add appraisals and estimates over time.</p>
          </div>
        )}
        <div>
          <label className="label">Square footage</label>
          <input className="input" type="number" min={0} {...field("square_footage")} />
        </div>
        <div>
          <label className="label">Year built</label>
          <input className="input" type="number" {...field("year_built")} />
        </div>
      </Group>

      <Group title="Carrying costs" hint="Drives tax reminders and the cash flow estimate. Insurance premiums come from the Insurance tab and loan payments from Value & Debt.">
        <div>
          <label className="label">Annual property tax</label>
          <input className="input" type="number" min={0} {...field("annual_property_tax")} />
        </div>
        <div>
          <label className="label">Next tax due date</label>
          <input className="input" type="date" {...field("next_tax_due_date")} />
        </div>
        <div>
          <label className="label">HOA / condo fee per month</label>
          <input className="input" type="number" min={0} {...field("hoa_monthly")} />
        </div>
      </Group>

      <div style={{ marginTop: "1.5rem" }}>
        <label className="label">Notes</label>
        <textarea className="input" {...field("notes")} placeholder="Anything worth remembering about this property" />
      </div>
    </div>
  );
}
