"use client";

import { Fragment, useEffect, useState, useCallback, FormEvent } from "react";
import Link from "next/link";
import {
  Users, Plus, Search, Phone, Mail, Building2, Trash2, X, Edit2,
  GitMerge, ChevronRight,
} from "lucide-react";

interface Investor {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  investor_type: string;
  tax_id: string | null;
  notes: string | null;
  status: string;
}

interface PropertyInvestment {
  id: string;
  property_id: string;
  property_name: string;
  ownership_percentage: number;
  investment_amount: number | null;
  role: string;
}

const emptyForm = {
  name: "", email: "", phone: "", company: "", address: "",
  city: "", state: "", zip: "", investor_type: "individual",
  tax_id: "", notes: "", status: "active",
};

export default function InvestorsPage() {
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [editing, setEditing] = useState<Investor | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [selectedForMerge, setSelectedForMerge] = useState<string[]>([]);
  const [primaryForMerge, setPrimaryForMerge] = useState<string>("");
  const [investorProperties, setInvestorProperties] = useState<Record<string, PropertyInvestment[]>>({});
  const [expandedInvestor, setExpandedInvestor] = useState<string | null>(null);

  const fetchInvestors = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    fetch(`/api/investors?${params}`)
      .then((r) => r.json())
      .then(setInvestors)
      .finally(() => setLoading(false));
  }, [search]);

  useEffect(() => {
    fetchInvestors();
  }, [fetchInvestors]);

  async function loadInvestorProperties(investorId: string) {
    if (investorProperties[investorId]) {
      setExpandedInvestor(expandedInvestor === investorId ? null : investorId);
      return;
    }
    const res = await fetch(`/api/property-investors?investor_id=${investorId}`);
    const data = await res.json();
    setInvestorProperties((prev) => ({ ...prev, [investorId]: data }));
    setExpandedInvestor(investorId);
  }

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEdit(inv: Investor) {
    setEditing(inv);
    setForm({
      name: inv.name,
      email: inv.email || "",
      phone: inv.phone || "",
      company: inv.company || "",
      address: inv.address || "",
      city: inv.city || "",
      state: inv.state || "",
      zip: inv.zip || "",
      investor_type: inv.investor_type,
      tax_id: inv.tax_id || "",
      notes: inv.notes || "",
      status: inv.status,
    });
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await fetch(`/api/investors/${editing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
      } else {
        await fetch("/api/investors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
      }
      setShowModal(false);
      setEditing(null);
      fetchInvestors();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this investor? This will remove all property associations.")) return;
    await fetch(`/api/investors/${id}`, { method: "DELETE" });
    fetchInvestors();
  }

  function toggleMergeSelection(id: string) {
    setSelectedForMerge((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function openMergeModal() {
    if (selectedForMerge.length < 2) {
      alert("Select at least 2 investors to merge.");
      return;
    }
    setPrimaryForMerge(selectedForMerge[0]);
    setShowMergeModal(true);
  }

  async function handleMerge() {
    if (!primaryForMerge) return;
    setSaving(true);
    try {
      const duplicateIds = selectedForMerge.filter((id) => id !== primaryForMerge);
      await fetch("/api/investors/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ primary_id: primaryForMerge, duplicate_ids: duplicateIds }),
      });
      setShowMergeModal(false);
      setSelectedForMerge([]);
      setPrimaryForMerge("");
      fetchInvestors();
    } finally {
      setSaving(false);
    }
  }

  function formatCurrency(n: number) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
  }

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading investors...</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Investors</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
            {investors.length} investor{investors.length !== 1 ? "s" : ""} in your network
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {selectedForMerge.length >= 2 && (
            <button className="btn btn-secondary" onClick={openMergeModal}>
              <GitMerge size={16} /> Merge Selected ({selectedForMerge.length})
            </button>
          )}
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Investor
          </button>
        </div>
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <div style={{ position: "relative", maxWidth: "320px" }}>
          <Search size={16} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input
            className="input"
            style={{ paddingLeft: "2.25rem" }}
            placeholder="Search investors..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {investors.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
          <Users size={48} style={{ color: "#cbd5e1", margin: "0 auto 1rem" }} />
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No investors yet</h2>
          <p style={{ color: "#64748b", marginBottom: "1.5rem" }}>Add investors to track ownership and partnerships</p>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Your First Investor
          </button>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: "40px" }}>
                    <span style={{ fontSize: "0.7rem" }}>Merge</span>
                  </th>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Type</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {investors.map((inv) => (
                  <Fragment key={inv.id}>
                    <tr>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedForMerge.includes(inv.id)}
                          onChange={() => toggleMergeSelection(inv.id)}
                        />
                      </td>
                      <td>
                        <button
                          onClick={() => loadInvestorProperties(inv.id)}
                          style={{ border: "none", background: "none", cursor: "pointer", fontWeight: 500, display: "flex", alignItems: "center", gap: "0.25rem", color: "#1e40af" }}
                        >
                          <ChevronRight
                            size={14}
                            style={{ transform: expandedInvestor === inv.id ? "rotate(90deg)" : "none", transition: "transform 0.15s" }}
                          />
                          {inv.name}
                        </button>
                      </td>
                      <td>{inv.company || "-"}</td>
                      <td><span className="badge badge-info" style={{ textTransform: "capitalize" }}>{inv.investor_type}</span></td>
                      <td>
                        <div style={{ fontSize: "0.8125rem" }}>
                          {inv.email && <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}><Mail size={10} /> {inv.email}</div>}
                          {inv.phone && <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}><Phone size={10} /> {inv.phone}</div>}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${inv.status === "active" ? "badge-success" : "badge-neutral"}`}>{inv.status}</span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.25rem" }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => openEdit(inv)}>
                            <Edit2 size={12} />
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(inv.id)}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedInvestor === inv.id && investorProperties[inv.id] && (
                      <tr key={`${inv.id}-props`}>
                        <td colSpan={7} style={{ background: "#f8fafc", padding: "0.75rem 1.5rem" }}>
                          {investorProperties[inv.id].length === 0 ? (
                            <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>No property investments yet</p>
                          ) : (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                              {investorProperties[inv.id].map((pi) => (
                                <Link key={pi.id} href={`/properties/${pi.property_id}`} style={{ textDecoration: "none" }}>
                                  <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: "0.5rem", padding: "0.5rem 0.75rem", fontSize: "0.8125rem" }}>
                                    <div style={{ fontWeight: 500 }}>{pi.property_name}</div>
                                    <div style={{ color: "#64748b", display: "flex", gap: "0.75rem", marginTop: "0.125rem" }}>
                                      <span>{pi.ownership_percentage}% ownership</span>
                                      {pi.investment_amount && <span>{formatCurrency(pi.investment_amount)}</span>}
                                      <span className="badge badge-neutral" style={{ textTransform: "capitalize" }}>{pi.role.replace(/_/g, " ")}</span>
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "40rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{editing ? "Edit Investor" : "Add Investor"}</h2>
              <button style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }} onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div style={{ gridColumn: "span 2" }}>
                  <label className="label">Full Name *</label>
                  <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div>
                  <label className="label">Company</label>
                  <input className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                </div>
                <div>
                  <label className="label">Type</label>
                  <select className="input" value={form.investor_type} onChange={(e) => setForm({ ...form, investor_type: e.target.value })}>
                    <option value="individual">Individual</option>
                    <option value="entity">Entity</option>
                    <option value="trust">Trust</option>
                  </select>
                </div>
                <div>
                  <label className="label">Email</label>
                  <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                  <label className="label">Phone</label>
                  <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div>
                  <label className="label">Tax ID / EIN</label>
                  <input className="input" value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} placeholder="XX-XXXXXXX" />
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <label className="label">Address</label>
                  <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div>
                  <label className="label">City</label>
                  <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  <div>
                    <label className="label">State</label>
                    <input className="input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} maxLength={2} />
                  </div>
                  <div>
                    <label className="label">ZIP</label>
                    <input className="input" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} />
                  </div>
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <label className="label">Notes</label>
                  <textarea className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Update Investor" : "Add Investor"}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Merge Modal */}
      {showMergeModal && (
        <div className="modal-overlay" onClick={() => setShowMergeModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                <GitMerge size={18} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} />
                Merge Investors
              </h2>
              <button style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }} onClick={() => setShowMergeModal(false)}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: "1rem" }}>
              Select the primary investor record. All others will be merged into it and deleted.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
              {selectedForMerge.map((id) => {
                const inv = investors.find((i) => i.id === id);
                if (!inv) return null;
                return (
                  <label
                    key={id}
                    style={{
                      display: "flex", alignItems: "center", gap: "0.75rem",
                      padding: "0.75rem", border: "1px solid", borderRadius: "0.5rem", cursor: "pointer",
                      borderColor: primaryForMerge === id ? "#2563eb" : "#e2e8f0",
                      background: primaryForMerge === id ? "#eff6ff" : "white",
                    }}
                  >
                    <input
                      type="radio"
                      name="primary"
                      checked={primaryForMerge === id}
                      onChange={() => setPrimaryForMerge(id)}
                    />
                    <div>
                      <div style={{ fontWeight: 500 }}>{inv.name}</div>
                      <div style={{ fontSize: "0.8125rem", color: "#64748b" }}>
                        {inv.email || "No email"} {inv.company ? `- ${inv.company}` : ""}
                      </div>
                    </div>
                    {primaryForMerge === id && (
                      <span className="badge badge-success" style={{ marginLeft: "auto" }}>Primary</span>
                    )}
                  </label>
                );
              })}
            </div>

            <div style={{ background: "#fef3c7", border: "1px solid #fde68a", borderRadius: "0.5rem", padding: "0.75rem", fontSize: "0.8125rem", color: "#92400e", marginBottom: "1rem" }}>
              This will merge {selectedForMerge.length - 1} investor record{selectedForMerge.length > 2 ? "s" : ""} into the primary.
              Property investments and financial data will be transferred. This action cannot be undone.
            </div>

            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button className="btn btn-primary" onClick={handleMerge} disabled={saving || !primaryForMerge}>
                {saving ? "Merging..." : "Merge Investors"}
              </button>
              <button className="btn btn-secondary" onClick={() => setShowMergeModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
