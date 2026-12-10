"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  FileText, Upload, Trash2, Search, Filter, Download,
  File, Brain, Building2, ChevronDown,
} from "lucide-react";

interface UploadedDoc {
  id: string;
  property_id: string | null;
  document_type: string;
  document_category: string | null;
  filename: string;
  file_size: number | null;
  mime_type: string | null;
  parsed_data: string | null;
  ai_summary: string | null;
  uploaded_at: string;
  property_name?: string;
}

interface Property {
  id: string;
  name: string;
}

const DOC_TYPES = [
  "all", "lease", "invoice", "expense", "insurance", "operating_agreement",
  "financial", "tax", "legal", "other",
];

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatFileSize(bytes: number | null) {
  if (!bytes) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [propertyFilter, setPropertyFilter] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadPropertyId, setUploadPropertyId] = useState("");
  const [showUploadArea, setShowUploadArea] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const fetchDocuments = useCallback(() => {
    const params = new URLSearchParams();
    if (typeFilter !== "all") params.set("document_type", typeFilter);
    if (propertyFilter) params.set("property_id", propertyFilter);
    fetch(`/api/documents?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setDocuments(Array.isArray(data) ? data : []);
      })
      .finally(() => setLoading(false));
  }, [typeFilter, propertyFilter]);

  useEffect(() => {
    fetch("/api/properties")
      .then((r) => r.json())
      .then(setProperties);
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  async function handleUpload(files: FileList | File[]) {
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        if (uploadPropertyId) formData.append("property_id", uploadPropertyId);
        formData.append("document_type", "auto");
        await fetch("/api/documents", { method: "POST", body: formData });
      }
      setShowUploadArea(false);
      fetchDocuments();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this document?")) return;
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    fetchDocuments();
  }

  async function handleDownload(doc: UploadedDoc) {
    const res = await fetch(`/api/documents/${doc.id}`);
    const data = await res.json();
    if (data.file_data) {
      const byteString = atob(data.file_data);
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
      const blob = new Blob([ab], { type: data.mime_type || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.filename;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      handleUpload(e.dataTransfer.files);
    }
  }

  const filteredDocs = search
    ? documents.filter((d) =>
        d.filename.toLowerCase().includes(search.toLowerCase()) ||
        d.ai_summary?.toLowerCase().includes(search.toLowerCase()) ||
        d.property_name?.toLowerCase().includes(search.toLowerCase())
      )
    : documents;

  const typeIcon = (type: string) => {
    switch (type) {
      case "lease": return <FileText size={16} style={{ color: "#e30613" }} />;
      case "invoice": case "expense": return <FileText size={16} style={{ color: "#f59e0b" }} />;
      case "insurance": return <FileText size={16} style={{ color: "#16a34a" }} />;
      case "operating_agreement": return <FileText size={16} style={{ color: "#7c3aed" }} />;
      case "financial": return <FileText size={16} style={{ color: "#0891b2" }} />;
      case "tax": return <FileText size={16} style={{ color: "#dc2626" }} />;
      default: return <File size={16} style={{ color: "#64748b" }} />;
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading documents...</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Documents</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
            {documents.length} document{documents.length !== 1 ? "s" : ""} uploaded
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowUploadArea(!showUploadArea)}>
          <Upload size={16} /> Upload Documents
        </button>
      </div>

      {showUploadArea && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem" }}>
            <div style={{ flex: 1 }}>
              <label className="label">Associate with Property (optional)</label>
              <select className="input" value={uploadPropertyId} onChange={(e) => setUploadPropertyId(e.target.value)}>
                <option value="">No specific property</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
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
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png"
              multiple
              style={{ display: "none" }}
              onChange={(e) => { if (e.target.files) handleUpload(e.target.files); }}
            />
            {uploading ? (
              <>
                <Brain size={32} style={{ color: "#e30613", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 500, color: "#e30613" }}>AI is analyzing your documents...</p>
                <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>Auto-detecting type, extracting data, and categorizing</p>
              </>
            ) : (
              <>
                <Upload size={32} style={{ color: "#94a3b8", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 500 }}>Drop files here or click to upload</p>
                <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.25rem" }}>
                  PDF, Word, Excel, CSV, and images supported. AI will auto-categorize.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: 1, minWidth: "200px", maxWidth: "320px" }}>
          <Search size={16} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input
            className="input"
            style={{ paddingLeft: "2.25rem" }}
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div style={{ position: "relative" }}>
          <select className="input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ paddingRight: "2rem" }}>
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>{t === "all" ? "All Types" : t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>
            ))}
          </select>
        </div>
        <select className="input" value={propertyFilter} onChange={(e) => setPropertyFilter(e.target.value)} style={{ maxWidth: "200px" }}>
          <option value="">All Properties</option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
          <FileText size={48} style={{ color: "#cbd5e1", margin: "0 auto 1rem" }} />
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No documents found</h2>
          <p style={{ color: "#64748b", marginBottom: "1.5rem" }}>Upload documents to get started with AI-powered organization</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Property</th>
                  <th>AI Summary</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        {typeIcon(doc.document_type)}
                        <span style={{ fontWeight: 500, maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {doc.filename}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-info" style={{ textTransform: "capitalize" }}>
                        {doc.document_type.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td>
                      {doc.property_name ? (
                        <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8125rem" }}>
                          <Building2 size={12} /> {doc.property_name}
                        </span>
                      ) : (
                        <span style={{ color: "#94a3b8" }}>-</span>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: "0.8125rem", color: "#475569", maxWidth: "250px", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {doc.ai_summary || "-"}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.8125rem", color: "#64748b" }}>{formatFileSize(doc.file_size)}</td>
                    <td style={{ fontSize: "0.8125rem", color: "#64748b" }}>{formatDate(doc.uploaded_at)}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.25rem" }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => handleDownload(doc)} title="Download">
                          <Download size={12} />
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(doc.id)}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
