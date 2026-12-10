"use client";

import { useState, useRef } from "react";
import { Upload, FileText, CheckCircle, AlertCircle } from "lucide-react";

interface Props {
  propertyId: string;
  endpoint: string;
  onSuccess: () => void;
  label: string;
}

export default function FileUpload({ propertyId, endpoint, onSuccess, label }: Props) {
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    setUploading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("property_id", propertyId);

      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Upload failed");
      }

      const data = await res.json();
      const extractedFields = data.parsed
        ? Object.entries(data.parsed)
            .filter(([, v]) => v !== null && v !== undefined)
            .map(([k]) => k.replace(/_/g, " "))
            .join(", ")
        : "";

      setResult({
        success: true,
        message: extractedFields
          ? `Uploaded and extracted: ${extractedFields}. Review the entry and update any fields that need correction.`
          : "Uploaded successfully. Please review and update the extracted details.",
      });

      onSuccess();
    } catch {
      setResult({
        success: false,
        message: "Failed to upload and parse the file. Please try again or enter details manually.",
      });
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type === "application/pdf") {
      uploadFile(file);
    }
  }

  return (
    <div className="card">
      <div
        className={`upload-zone ${dragActive ? "active" : ""}`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) uploadFile(file);
          }}
        />
        {uploading ? (
          <>
            <FileText size={32} style={{ color: "#e30613", margin: "0 auto" }} />
            <p style={{ marginTop: "0.5rem", fontWeight: 500 }}>Parsing PDF...</p>
            <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>Extracting information from your document</p>
          </>
        ) : (
          <>
            <Upload size={32} style={{ color: "#94a3b8", margin: "0 auto" }} />
            <p style={{ marginTop: "0.5rem", fontWeight: 500 }}>Drop a PDF here or click to browse</p>
            <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.25rem" }}>{label}</p>
          </>
        )}
      </div>
      {result && (
        <div style={{
          marginTop: "0.75rem",
          padding: "0.75rem",
          borderRadius: "0.5rem",
          display: "flex",
          alignItems: "flex-start",
          gap: "0.5rem",
          fontSize: "0.8125rem",
          background: result.success ? "#f0fdf4" : "#fef2f2",
          color: result.success ? "#166534" : "#991b1b",
          border: `1px solid ${result.success ? "#bbf7d0" : "#fecaca"}`,
        }}>
          {result.success ? <CheckCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} /> : <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />}
          {result.message}
        </div>
      )}
    </div>
  );
}
