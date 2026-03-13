"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  ScrollText, Upload, Trash2, Building2, Users, Brain,
  Download, ChevronDown, ChevronRight, FileText, Plus,
} from "lucide-react";

interface OperatingAgreement {
  id: string;
  property_id: string;
  filename: string;
  entity_name: string | null;
  entity_type: string | null;
  formation_date: string | null;
  formation_state: string | null;
  managing_member: string | null;
  parsed_data: string | null;
  notes: string | null;
  uploaded_at: string;
  property_name?: string;
}

interface Property {
  id: string;
  name: string;
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function OperatingAgreementsPage() {
  const [agreements, setAgreements] = useState<OperatingAgreement[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadPropertyId, setUploadPropertyId] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  function fetchAgreements() {
    fetch("/api/operating-agreements")
      .then((r) => r.json())
      .then((data) => setAgreements(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetch("/api/properties").then((r) => r.json()).then(setProperties);
    fetchAgreements();
  }, []);

  async function handleUpload(file: File) {
    if (!uploadPropertyId) {
      alert("Please select a property first.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("property_id", uploadPropertyId);
      await fetch("/api/operating-agreements", { method: "POST", body: formData });
      setShowUpload(false);
      fetchAgreements();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this operating agreement?")) return;
    await fetch(`/api/operating-agreements/${id}`, { method: "DELETE" });
    fetchAgreements();
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      handleUpload(e.dataTransfer.files[0]);
    }
  }

  function getParsedMembers(oa: OperatingAgreement): Array<{ name: string; ownership_percentage: number; role: string }> {
    if (!oa.parsed_data) return [];
    try {
      const parsed = JSON.parse(oa.parsed_data);
      return parsed.members || [];
    } catch {
      return [];
    }
  }

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading operating agreements...</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Operating Agreements</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
            Upload and manage partnership operating agreements. AI will extract investor structures.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowUpload(!showUpload)}>
          <Upload size={16} /> Upload Agreement
        </button>
      </div>

      {showUpload && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ marginBottom: "1rem" }}>
            <label className="label">Property *</label>
            <select className="input" value={uploadPropertyId} onChange={(e) => setUploadPropertyId(e.target.value)} style={{ maxWidth: "320px" }}>
              <option value="">Select a property...</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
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
              accept=".pdf"
              style={{ display: "none" }}
              onChange={(e) => { if (e.target.files?.[0]) handleUpload(e.target.files[0]); }}
            />
            {uploading ? (
              <>
                <Brain size={32} style={{ color: "#7c3aed", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 500, color: "#7c3aed" }}>AI is analyzing the operating agreement...</p>
                <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>Extracting entity info, members, ownership percentages, and distribution terms</p>
              </>
            ) : (
              <>
                <ScrollText size={32} style={{ color: "#94a3b8", margin: "0 auto" }} />
                <p style={{ marginTop: "0.5rem", fontWeight: 500 }}>Upload Operating Agreement PDF</p>
                <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.25rem" }}>
                  AI will extract entity details, member information, ownership structure, and distribution terms
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {agreements.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
          <ScrollText size={48} style={{ color: "#cbd5e1", margin: "0 auto 1rem" }} />
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No operating agreements</h2>
          <p style={{ color: "#64748b", marginBottom: "1.5rem" }}>
            Upload operating agreements to auto-extract partnership structures and investor information
          </p>
          <button className="btn btn-primary" onClick={() => setShowUpload(true)}>
            <Upload size={16} /> Upload Your First Agreement
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {agreements.map((oa) => {
            const members = getParsedMembers(oa);
            const isExpanded = expandedId === oa.id;

            return (
              <div key={oa.id} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                      <ScrollText size={18} style={{ color: "#7c3aed" }} />
                      <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>
                        {oa.entity_name || oa.filename}
                      </h3>
                      {oa.entity_type && (
                        <span className="badge badge-info" style={{ textTransform: "uppercase" }}>{oa.entity_type}</span>
                      )}
                    </div>

                    <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", fontSize: "0.8125rem", color: "#64748b", marginTop: "0.5rem" }}>
                      {oa.property_name && (
                        <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                          <Building2 size={12} /> {oa.property_name}
                        </span>
                      )}
                      {oa.formation_state && (
                        <span>Formed in {oa.formation_state}</span>
                      )}
                      {oa.formation_date && (
                        <span>{formatDate(oa.formation_date)}</span>
                      )}
                      {oa.managing_member && (
                        <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                          <Users size={12} /> Manager: {oa.managing_member}
                        </span>
                      )}
                      {members.length > 0 && (
                        <span>{members.length} member{members.length !== 1 ? "s" : ""}</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "0.25rem" }}>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setExpandedId(isExpanded ? null : oa.id)}
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      Details
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(oa.id)}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #e2e8f0" }}>
                    {members.length > 0 && (
                      <div style={{ marginBottom: "1rem" }}>
                        <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.375rem" }}>
                          <Users size={14} /> Members / Partners
                        </h4>
                        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                          <div className="table-wrapper">
                            <table className="table">
                              <thead>
                                <tr>
                                  <th>Name</th>
                                  <th>Ownership %</th>
                                  <th>Role</th>
                                </tr>
                              </thead>
                              <tbody>
                                {members.map((m, i) => (
                                  <tr key={i}>
                                    <td style={{ fontWeight: 500 }}>{m.name}</td>
                                    <td>{m.ownership_percentage}%</td>
                                    <td><span className="badge badge-neutral" style={{ textTransform: "capitalize" }}>{m.role || "Member"}</span></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", fontSize: "0.8125rem" }}>
                      <div>
                        <span style={{ color: "#64748b" }}>File: </span>
                        <span style={{ fontWeight: 500 }}>{oa.filename}</span>
                      </div>
                      <div>
                        <span style={{ color: "#64748b" }}>Uploaded: </span>
                        <span style={{ fontWeight: 500 }}>{formatDate(oa.uploaded_at)}</span>
                      </div>
                    </div>

                    {oa.notes && (
                      <div style={{ marginTop: "0.75rem", fontSize: "0.8125rem" }}>
                        <span style={{ color: "#64748b" }}>Notes: </span>{oa.notes}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
