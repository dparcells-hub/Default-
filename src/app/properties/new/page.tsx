"use client";

import { useState, useRef, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Building2 } from "lucide-react";
import PropertyFormFields, { propertyFormState, type PropertyFormState } from "@/components/PropertyFormFields";

export default function NewPropertyPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState(false);
  const [extractedText, setExtractedText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [form, setForm] = useState<PropertyFormState>(() => propertyFormState());

  function updateField(field: keyof PropertyFormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleFileUpload(file: File) {
    setParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/properties/parse-document", { method: "POST", body: formData });
      const data = await res.json();
      if (data.extracted_text) setExtractedText(data.extracted_text);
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
      // Parsing is best-effort; the form stays available either way.
    } finally {
      setParsing(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, units: Number(form.units) || 1 }),
      });
      const property = await res.json();
      if (!res.ok) throw new Error(property.error || "Could not save the property");
      router.push(`/properties/${property.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the property");
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: "48rem", margin: "0 auto" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Add property</h1>
          <p className="page-subtitle">Only the name and address are required. Everything else can be filled in later.</p>
        </div>
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem" }}>
        <button className={`btn ${!uploadMode ? "btn-primary" : "btn-secondary"}`} onClick={() => setUploadMode(false)} type="button">
          <Building2 size={16} /> Manual entry
        </button>
        <button className={`btn ${uploadMode ? "btn-primary" : "btn-secondary"}`} onClick={() => setUploadMode(true)} type="button">
          <Upload size={16} /> Upload document
        </button>
      </div>

      {uploadMode && (
        <div className="card" style={{ marginBottom: "1.25rem" }}>
          <div className={`upload-zone ${parsing ? "active" : ""}`} onClick={() => fileInputRef.current?.click()}>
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
                <FileText size={32} style={{ color: "var(--jll-red)", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 600 }}>Reading document...</p>
              </>
            ) : (
              <>
                <Upload size={32} style={{ color: "#9a9a9a", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 600 }}>Upload a property document (PDF)</p>
                <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.25rem" }}>Name and address are filled in automatically when found</p>
              </>
            )}
          </div>
          {extractedText && (
            <div style={{ marginTop: "1rem", padding: "0.75rem", background: "var(--color-surface)", borderRadius: "0.5rem", fontSize: "0.8125rem", color: "#4a4a4a", maxHeight: "200px", overflow: "auto" }}>
              <p style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Extracted text preview</p>
              {extractedText.substring(0, 500)}...
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card">
        <PropertyFormFields form={form} onChange={updateField} showCurrentValue />
        {error && <p className="negative" style={{ fontSize: "0.8125rem", marginTop: "1rem" }}>{error}</p>}
        <div style={{ marginTop: "1.5rem", display: "flex", gap: "0.75rem" }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Create property"}</button>
          <button type="button" className="btn btn-secondary" onClick={() => router.push("/properties")}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
