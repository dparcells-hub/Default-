"use client";

import { useState, useRef, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Building2 } from "lucide-react";

export default function NewPropertyPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [uploadMode, setUploadMode] = useState(false);
  const [extractedText, setExtractedText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [form, setForm] = useState({
    name: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    property_type: "residential",
    units: 1,
    purchase_price: "",
    purchase_date: "",
    square_footage: "",
    year_built: "",
    notes: "",
  });

  function updateField(field: string, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleFileUpload(file: File) {
    setParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/properties/parse-document", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.extracted_text) {
        setExtractedText(data.extracted_text);
      }
      if (data.parsed) {
        setForm((prev) => ({
          ...prev,
          name: data.parsed.name || prev.name,
          address: data.parsed.address || prev.address,
          city: data.parsed.city || prev.city,
          state: data.parsed.state || prev.state,
          zip: data.parsed.zip || prev.zip,
        }));
      }
    } catch {
      // If parsing endpoint doesn't exist, just show the form
    } finally {
      setParsing(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          units: Number(form.units),
          purchase_price: form.purchase_price ? Number(form.purchase_price) : null,
          square_footage: form.square_footage ? Number(form.square_footage) : null,
          year_built: form.year_built ? Number(form.year_built) : null,
        }),
      });
      const property = await res.json();
      router.push(`/properties/${property.id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: "48rem", margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Add New Property</h1>

      {/* Toggle between manual entry and document upload */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem" }}>
        <button
          className={`btn ${!uploadMode ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setUploadMode(false)}
          type="button"
        >
          <Building2 size={16} />
          Manual Entry
        </button>
        <button
          className={`btn ${uploadMode ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setUploadMode(true)}
          type="button"
        >
          <Upload size={16} />
          Upload Document
        </button>
      </div>

      {uploadMode && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div
            className={`upload-zone ${parsing ? "active" : ""}`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />
            {parsing ? (
              <>
                <FileText size={32} style={{ color: "#2563eb", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 500 }}>Parsing document...</p>
              </>
            ) : (
              <>
                <Upload size={32} style={{ color: "#94a3b8", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 500 }}>Upload a property document (PDF)</p>
                <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.25rem" }}>
                  We&apos;ll extract property details automatically
                </p>
              </>
            )}
          </div>
          {extractedText && (
            <div style={{ marginTop: "1rem", padding: "0.75rem", background: "#f8fafc", borderRadius: "0.5rem", fontSize: "0.8125rem", color: "#475569", maxHeight: "200px", overflow: "auto" }}>
              <p style={{ fontWeight: 500, marginBottom: "0.25rem" }}>Extracted Text Preview:</p>
              {extractedText.substring(0, 500)}...
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="card">
          <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Property Details</h2>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Property Name *</label>
              <input className="input" value={form.name} onChange={(e) => updateField("name", e.target.value)} required placeholder="e.g., Oak Street Apartments" />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label className="label">Street Address *</label>
              <input className="input" value={form.address} onChange={(e) => updateField("address", e.target.value)} required placeholder="123 Main St" />
            </div>
            <div>
              <label className="label">City *</label>
              <input className="input" value={form.city} onChange={(e) => updateField("city", e.target.value)} required placeholder="City" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div>
                <label className="label">State *</label>
                <input className="input" value={form.state} onChange={(e) => updateField("state", e.target.value)} required placeholder="ST" maxLength={2} />
              </div>
              <div>
                <label className="label">ZIP *</label>
                <input className="input" value={form.zip} onChange={(e) => updateField("zip", e.target.value)} required placeholder="12345" />
              </div>
            </div>
            <div>
              <label className="label">Property Type</label>
              <select className="input" value={form.property_type} onChange={(e) => updateField("property_type", e.target.value)}>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="industrial">Industrial</option>
                <option value="mixed_use">Mixed Use</option>
                <option value="land">Land</option>
              </select>
            </div>
            <div>
              <label className="label">Number of Units</label>
              <input className="input" type="number" min={1} value={form.units} onChange={(e) => updateField("units", parseInt(e.target.value) || 1)} />
            </div>
          </div>

          <h2 style={{ fontSize: "1rem", fontWeight: 600, marginTop: "1.5rem", marginBottom: "1rem" }}>Financial Details</h2>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <label className="label">Purchase Price</label>
              <input className="input" type="number" value={form.purchase_price} onChange={(e) => updateField("purchase_price", e.target.value)} placeholder="0" />
            </div>
            <div>
              <label className="label">Purchase Date</label>
              <input className="input" type="date" value={form.purchase_date} onChange={(e) => updateField("purchase_date", e.target.value)} />
            </div>
            <div>
              <label className="label">Square Footage</label>
              <input className="input" type="number" value={form.square_footage} onChange={(e) => updateField("square_footage", e.target.value)} placeholder="0" />
            </div>
            <div>
              <label className="label">Year Built</label>
              <input className="input" type="number" value={form.year_built} onChange={(e) => updateField("year_built", e.target.value)} placeholder="2000" />
            </div>
          </div>

          <div style={{ marginTop: "1rem" }}>
            <label className="label">Notes</label>
            <textarea className="input" value={form.notes} onChange={(e) => updateField("notes", e.target.value)} placeholder="Additional notes about this property..." />
          </div>

          <div style={{ marginTop: "1.5rem", display: "flex", gap: "0.75rem" }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Create Property"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => router.push("/properties")}>
              Cancel
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
