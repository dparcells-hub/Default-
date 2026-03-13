"use client";

import { useEffect, useState, useCallback, FormEvent } from "react";
import {
  Wrench, Plus, Search, Phone, Mail, MapPin, Trash2, X, Edit2,
} from "lucide-react";

interface Vendor {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  category: string;
  notes: string | null;
  status: string;
  created_at: string;
}

const CATEGORIES = [
  "plumbing", "electrical", "hvac", "landscaping", "general",
  "legal", "accounting", "roofing", "painting", "cleaning", "other",
];

const emptyForm = {
  name: "", contact_name: "", email: "", phone: "", address: "",
  city: "", state: "", zip: "", category: "general", notes: "", status: "active",
};

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchVendors = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    fetch(`/api/vendors?${params}`)
      .then((r) => r.json())
      .then(setVendors)
      .finally(() => setLoading(false));
  }, [search]);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEdit(v: Vendor) {
    setEditing(v);
    setForm({
      name: v.name,
      contact_name: v.contact_name || "",
      email: v.email || "",
      phone: v.phone || "",
      address: v.address || "",
      city: v.city || "",
      state: v.state || "",
      zip: v.zip || "",
      category: v.category || "general",
      notes: v.notes || "",
      status: v.status,
    });
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await fetch(`/api/vendors/${editing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
      } else {
        await fetch("/api/vendors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
      }
      setShowModal(false);
      setEditing(null);
      fetchVendors();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this vendor?")) return;
    await fetch(`/api/vendors/${id}`, { method: "DELETE" });
    fetchVendors();
  }

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading vendors...</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Vendors</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
            {vendors.length} vendor{vendors.length !== 1 ? "s" : ""} in your network
          </p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Vendor
        </button>
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <div style={{ position: "relative", maxWidth: "320px" }}>
          <Search size={16} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input
            className="input"
            style={{ paddingLeft: "2.25rem" }}
            placeholder="Search vendors..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {vendors.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
          <Wrench size={48} style={{ color: "#cbd5e1", margin: "0 auto 1rem" }} />
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No vendors yet</h2>
          <p style={{ color: "#64748b", marginBottom: "1.5rem" }}>Add vendors to track your service providers</p>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Your First Vendor
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "1rem" }}>
          {vendors.map((vendor) => (
            <div key={vendor.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem" }}>
                <div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>{vendor.name}</h3>
                  {vendor.contact_name && (
                    <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>{vendor.contact_name}</p>
                  )}
                </div>
                <div style={{ display: "flex", gap: "0.25rem", alignItems: "center" }}>
                  <span className="badge badge-info" style={{ textTransform: "capitalize" }}>{vendor.category}</span>
                  {vendor.status !== "active" && (
                    <span className="badge badge-neutral">{vendor.status}</span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8125rem", color: "#64748b", marginTop: "0.5rem" }}>
                {vendor.phone && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                    <Phone size={12} /> {vendor.phone}
                  </div>
                )}
                {vendor.email && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                    <Mail size={12} /> {vendor.email}
                  </div>
                )}
                {vendor.city && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                    <MapPin size={12} /> {vendor.city}, {vendor.state} {vendor.zip}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: "0.25rem", marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid #e2e8f0" }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(vendor)}>
                  <Edit2 size={12} /> Edit
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(vendor.id)}>
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "40rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{editing ? "Edit Vendor" : "Add Vendor"}</h2>
              <button style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }} onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div style={{ gridColumn: "span 2" }}>
                  <label className="label">Company/Vendor Name *</label>
                  <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div>
                  <label className="label">Contact Name</label>
                  <input className="input" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
                </div>
                <div>
                  <label className="label">Category</label>
                  <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                    ))}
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
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <label className="label">Notes</label>
                  <textarea className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Update Vendor" : "Add Vendor"}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
