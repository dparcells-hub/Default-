"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Building2, MapPin, Calendar, DollarSign, Users, Trash2,
  ArrowLeft, FileText, Shield, TrendingUp, Plus, X,
} from "lucide-react";
import type { Property, Lease, Expense, InsuranceCertificate } from "@/lib/types";
import LeaseModal from "@/components/LeaseModal";
import ExpenseModal from "@/components/ExpenseModal";
import InsuranceModal from "@/components/InsuranceModal";
import CashFlowChart from "@/components/CashFlowChart";
import FileUpload from "@/components/FileUpload";

interface PropertyInvestor {
  id: string;
  property_id: string;
  investor_id: string;
  ownership_percentage: number;
  investment_amount: number | null;
  investment_date: string | null;
  role: string;
  distribution_preference: string;
  notes: string | null;
  investor_name?: string;
}

interface InvestorOption {
  id: string;
  name: string;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}
function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

type Tab = "leases" | "expenses" | "insurance" | "investors" | "cashflow";

export default function PropertyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const propertyId = params.id as string;

  const [property, setProperty] = useState<Property | null>(null);
  const [leases, setLeases] = useState<Lease[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [insurance, setInsurance] = useState<InsuranceCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("leases");
  const [showLeaseModal, setShowLeaseModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showInsuranceModal, setShowInsuranceModal] = useState(false);
  const [editingLease, setEditingLease] = useState<Lease | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingInsurance, setEditingInsurance] = useState<InsuranceCertificate | null>(null);
  const [showLeaseUpload, setShowLeaseUpload] = useState(false);
  const [showExpenseUpload, setShowExpenseUpload] = useState(false);
  const [showInsuranceUpload, setShowInsuranceUpload] = useState(false);
  const [propertyInvestors, setPropertyInvestors] = useState<PropertyInvestor[]>([]);
  const [allInvestors, setAllInvestors] = useState<InvestorOption[]>([]);
  const [showInvestorModal, setShowInvestorModal] = useState(false);
  const [savingInvestor, setSavingInvestor] = useState(false);
  const [investorForm, setInvestorForm] = useState({
    investor_id: "", ownership_percentage: "", investment_amount: "",
    investment_date: "", role: "member", distribution_preference: "pro_rata", notes: "",
  });

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/properties/${propertyId}`);
    if (!res.ok) {
      router.push("/properties");
      return;
    }
    const data = await res.json();
    setProperty(data.property);
    setLeases(data.leases);
    setExpenses(data.expenses);
    setInsurance(data.insurance);
    setLoading(false);

    // Fetch property investors
    fetch(`/api/property-investors?property_id=${propertyId}`)
      .then((r) => r.json())
      .then((d) => setPropertyInvestors(Array.isArray(d) ? d : []));
    // Fetch all investors for the dropdown
    fetch("/api/investors")
      .then((r) => r.json())
      .then((d) => setAllInvestors(Array.isArray(d) ? d.map((i: { id: string; name: string }) => ({ id: i.id, name: i.name })) : []));
  }, [propertyId, router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleDeleteProperty() {
    if (!confirm("Are you sure you want to delete this property and all associated data?")) return;
    await fetch(`/api/properties/${propertyId}`, { method: "DELETE" });
    router.push("/properties");
  }

  async function handleDeleteLease(id: string) {
    if (!confirm("Delete this lease?")) return;
    await fetch(`/api/leases/${id}`, { method: "DELETE" });
    fetchData();
  }

  async function handleDeleteExpense(id: string) {
    if (!confirm("Delete this expense?")) return;
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    fetchData();
  }

  async function handleDeleteInsurance(id: string) {
    if (!confirm("Delete this insurance certificate?")) return;
    await fetch(`/api/insurance/${id}`, { method: "DELETE" });
    fetchData();
  }

  async function handleAddInvestor(e: React.FormEvent) {
    e.preventDefault();
    setSavingInvestor(true);
    try {
      await fetch("/api/property-investors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: propertyId,
          investor_id: investorForm.investor_id,
          ownership_percentage: parseFloat(investorForm.ownership_percentage) || 0,
          investment_amount: investorForm.investment_amount ? parseFloat(investorForm.investment_amount) : null,
          investment_date: investorForm.investment_date || null,
          role: investorForm.role,
          distribution_preference: investorForm.distribution_preference,
          notes: investorForm.notes || null,
        }),
      });
      setShowInvestorModal(false);
      setInvestorForm({ investor_id: "", ownership_percentage: "", investment_amount: "", investment_date: "", role: "member", distribution_preference: "pro_rata", notes: "" });
      fetchData();
    } finally {
      setSavingInvestor(false);
    }
  }

  async function handleRemoveInvestor(id: string) {
    if (!confirm("Remove this investor from the property?")) return;
    await fetch(`/api/property-investors/${id}`, { method: "DELETE" });
    fetchData();
  }

  async function handleTogglePaid(expense: Expense) {
    await fetch(`/api/expenses/${expense.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...expense, paid: expense.paid ? 0 : 1 }),
    });
    fetchData();
  }

  if (loading || !property) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading property...</p>
      </div>
    );
  }

  const activeLeases = leases.filter((l) => l.status === "active");
  const totalMonthlyRent = activeLeases.reduce((sum, l) => sum + l.monthly_rent, 0);
  const missingInsurance = insurance.filter((i) => i.status === "active" && new Date(i.expiration_date) > new Date()).length === 0;

  const tabs: { key: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: "leases", label: "Leases", icon: <FileText size={16} />, count: leases.length },
    { key: "expenses", label: "Expenses", icon: <DollarSign size={16} />, count: expenses.length },
    { key: "insurance", label: "Insurance", icon: <Shield size={16} />, count: insurance.length },
    { key: "investors", label: "Investors", icon: <Users size={16} />, count: propertyInvestors.length },
    { key: "cashflow", label: "Cash Flow & Metrics", icon: <TrendingUp size={16} /> },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: "1.5rem" }}>
        <button className="btn btn-secondary btn-sm" onClick={() => router.push("/properties")} style={{ marginBottom: "1rem" }}>
          <ArrowLeft size={14} /> Back to Properties
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Building2 size={24} />
              {property.name}
            </h1>
            <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
              <MapPin size={14} />
              {property.address}, {property.city}, {property.state} {property.zip}
            </div>
          </div>
          <button className="btn btn-danger btn-sm" onClick={handleDeleteProperty}>
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>

      {/* Property Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Type</p>
          <p style={{ fontWeight: 600, textTransform: "capitalize" }}>{property.property_type}</p>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Units</p>
          <p style={{ fontWeight: 600 }}>{property.units}</p>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Active Leases</p>
          <p style={{ fontWeight: 600 }}>{activeLeases.length}</p>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Monthly Income</p>
          <p style={{ fontWeight: 600, color: "#16a34a" }}>{formatCurrency(totalMonthlyRent)}</p>
        </div>
        {property.purchase_price && (
          <div className="card" style={{ textAlign: "center" }}>
            <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Purchase Price</p>
            <p style={{ fontWeight: 600 }}>{formatCurrency(property.purchase_price)}</p>
          </div>
        )}
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Insurance</p>
          <p style={{ fontWeight: 600, color: missingInsurance ? "#ef4444" : "#16a34a" }}>
            {missingInsurance ? "Missing" : "Active"}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0.25rem", borderBottom: "1px solid #e2e8f0", marginBottom: "1.5rem" }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              display: "flex", alignItems: "center", gap: "0.375rem",
              padding: "0.625rem 1rem", border: "none", background: "none", cursor: "pointer",
              fontSize: "0.875rem", fontWeight: activeTab === tab.key ? 600 : 400,
              color: activeTab === tab.key ? "#2563eb" : "#64748b",
              borderBottom: activeTab === tab.key ? "2px solid #2563eb" : "2px solid transparent",
              marginBottom: "-1px",
            }}
          >
            {tab.icon}
            {tab.label}
            {tab.count !== undefined && (
              <span style={{ background: activeTab === tab.key ? "#dbeafe" : "#f1f5f9", color: activeTab === tab.key ? "#2563eb" : "#64748b", padding: "0.0625rem 0.375rem", borderRadius: "999px", fontSize: "0.75rem" }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "leases" && (
        <div>
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
            <button className="btn btn-primary btn-sm" onClick={() => { setEditingLease(null); setShowLeaseModal(true); }}>
              <Plus size={14} /> Add Lease
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowLeaseUpload(!showLeaseUpload)}>
              <FileText size={14} /> Upload Lease PDF
            </button>
          </div>
          {showLeaseUpload && (
            <div style={{ marginBottom: "1rem" }}>
              <FileUpload
                propertyId={propertyId}
                endpoint="/api/leases"
                onSuccess={() => { setShowLeaseUpload(false); fetchData(); }}
                label="Upload lease PDF to auto-extract tenant, rent, and dates"
              />
            </div>
          )}
          {leases.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No leases yet. Add one manually or upload a lease PDF.</p>
          ) : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div className="table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tenant</th>
                      <th>Unit</th>
                      <th>Rent</th>
                      <th>Start</th>
                      <th>End</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leases.map((lease) => (
                      <tr key={lease.id}>
                        <td style={{ fontWeight: 500 }}>{lease.tenant_name}</td>
                        <td>{lease.unit_number || "-"}</td>
                        <td>{formatCurrency(lease.monthly_rent)}/mo</td>
                        <td>{formatDate(lease.lease_start)}</td>
                        <td>{formatDate(lease.lease_end)}</td>
                        <td>
                          <span className={`badge ${lease.status === "active" ? "badge-success" : "badge-neutral"}`}>
                            {lease.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "0.25rem" }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => { setEditingLease(lease); setShowLeaseModal(true); }}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDeleteLease(lease.id)}>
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
      )}

      {activeTab === "expenses" && (
        <div>
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
            <button className="btn btn-primary btn-sm" onClick={() => { setEditingExpense(null); setShowExpenseModal(true); }}>
              <Plus size={14} /> Add Expense
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowExpenseUpload(!showExpenseUpload)}>
              <FileText size={14} /> Upload Expense PDF
            </button>
          </div>
          {showExpenseUpload && (
            <div style={{ marginBottom: "1rem" }}>
              <FileUpload
                propertyId={propertyId}
                endpoint="/api/expenses"
                onSuccess={() => { setShowExpenseUpload(false); fetchData(); }}
                label="Upload an invoice or bill PDF to auto-extract expense details"
              />
            </div>
          )}
          {expenses.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No expenses recorded yet.</p>
          ) : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div className="table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Category</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Vendor</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((expense) => (
                      <tr key={expense.id}>
                        <td style={{ fontWeight: 500 }}>{expense.description}</td>
                        <td><span className="badge badge-neutral" style={{ textTransform: "capitalize" }}>{expense.category}</span></td>
                        <td>{formatCurrency(expense.amount)}</td>
                        <td>{formatDate(expense.date)}</td>
                        <td>{expense.vendor || "-"}</td>
                        <td>
                          <button
                            className={`badge ${expense.paid ? "badge-success" : "badge-warning"}`}
                            style={{ cursor: "pointer", border: "none" }}
                            onClick={() => handleTogglePaid(expense)}
                          >
                            {expense.paid ? "Paid" : "Unpaid"}
                          </button>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "0.25rem" }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => { setEditingExpense(expense); setShowExpenseModal(true); }}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDeleteExpense(expense.id)}>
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
      )}

      {activeTab === "insurance" && (
        <div>
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
            <button className="btn btn-primary btn-sm" onClick={() => { setEditingInsurance(null); setShowInsuranceModal(true); }}>
              <Plus size={14} /> Add Certificate
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowInsuranceUpload(!showInsuranceUpload)}>
              <FileText size={14} /> Upload Insurance PDF
            </button>
          </div>
          {showInsuranceUpload && (
            <div style={{ marginBottom: "1rem" }}>
              <FileUpload
                propertyId={propertyId}
                endpoint="/api/insurance"
                onSuccess={() => { setShowInsuranceUpload(false); fetchData(); }}
                label="Upload an insurance certificate PDF to auto-extract policy details"
              />
            </div>
          )}
          {missingInsurance && (
            <div style={{ background: "#fef2f2", border: "1px solid #fee2e2", borderRadius: "0.5rem", padding: "0.75rem 1rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem", color: "#991b1b", fontSize: "0.875rem" }}>
              <Shield size={16} />
              No active insurance certificates on file for this property.
            </div>
          )}
          {insurance.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No insurance certificates on file.</p>
          ) : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div className="table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>Policy #</th>
                      <th>Type</th>
                      <th>Coverage</th>
                      <th>Premium</th>
                      <th>Effective</th>
                      <th>Expires</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insurance.map((cert) => {
                      const isExpired = new Date(cert.expiration_date) < new Date();
                      const isExpiringSoon = !isExpired && new Date(cert.expiration_date) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                      return (
                        <tr key={cert.id}>
                          <td style={{ fontWeight: 500 }}>{cert.provider}</td>
                          <td>{cert.policy_number}</td>
                          <td style={{ textTransform: "capitalize" }}>{cert.coverage_type.replace(/_/g, " ")}</td>
                          <td>{cert.coverage_amount ? formatCurrency(cert.coverage_amount) : "-"}</td>
                          <td>{cert.premium ? formatCurrency(cert.premium) : "-"}</td>
                          <td>{formatDate(cert.effective_date)}</td>
                          <td>{formatDate(cert.expiration_date)}</td>
                          <td>
                            <span className={`badge ${isExpired ? "badge-danger" : isExpiringSoon ? "badge-warning" : "badge-success"}`}>
                              {isExpired ? "Expired" : isExpiringSoon ? "Expiring Soon" : "Active"}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "0.25rem" }}>
                              <button className="btn btn-secondary btn-sm" onClick={() => { setEditingInsurance(cert); setShowInsuranceModal(true); }}>Edit</button>
                              <button className="btn btn-danger btn-sm" onClick={() => handleDeleteInsurance(cert.id)}>
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "investors" && (
        <div>
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
            <button className="btn btn-primary btn-sm" onClick={() => setShowInvestorModal(true)}>
              <Plus size={14} /> Add Investor
            </button>
          </div>
          {propertyInvestors.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No investors associated with this property yet.</p>
          ) : (
            <>
              <div style={{ marginBottom: "1rem", padding: "0.75rem 1rem", background: "#f8fafc", borderRadius: "0.5rem", fontSize: "0.8125rem", color: "#64748b" }}>
                Total Ownership: {propertyInvestors.reduce((sum, pi) => sum + pi.ownership_percentage, 0).toFixed(1)}% |
                Total Investment: {formatCurrency(propertyInvestors.reduce((sum, pi) => sum + (pi.investment_amount || 0), 0))}
              </div>
              <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Investor</th>
                        <th>Ownership %</th>
                        <th>Investment</th>
                        <th>Role</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {propertyInvestors.map((pi) => (
                        <tr key={pi.id}>
                          <td style={{ fontWeight: 500 }}>{pi.investor_name || "Unknown"}</td>
                          <td>{pi.ownership_percentage}%</td>
                          <td>{pi.investment_amount ? formatCurrency(pi.investment_amount) : "-"}</td>
                          <td><span className="badge badge-neutral" style={{ textTransform: "capitalize" }}>{pi.role.replace(/_/g, " ")}</span></td>
                          <td>{pi.investment_date ? formatDate(pi.investment_date) : "-"}</td>
                          <td>
                            <button className="btn btn-danger btn-sm" onClick={() => handleRemoveInvestor(pi.id)}>
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "cashflow" && (
        <CashFlowChart propertyId={propertyId} purchasePrice={property.purchase_price} />
      )}

      {/* Modals */}
      {showLeaseModal && (
        <LeaseModal
          propertyId={propertyId}
          lease={editingLease}
          onClose={() => { setShowLeaseModal(false); setEditingLease(null); }}
          onSave={() => { setShowLeaseModal(false); setEditingLease(null); fetchData(); }}
        />
      )}
      {showExpenseModal && (
        <ExpenseModal
          propertyId={propertyId}
          expense={editingExpense}
          onClose={() => { setShowExpenseModal(false); setEditingExpense(null); }}
          onSave={() => { setShowExpenseModal(false); setEditingExpense(null); fetchData(); }}
        />
      )}
      {showInsuranceModal && (
        <InsuranceModal
          propertyId={propertyId}
          certificate={editingInsurance}
          onClose={() => { setShowInsuranceModal(false); setEditingInsurance(null); }}
          onSave={() => { setShowInsuranceModal(false); setEditingInsurance(null); fetchData(); }}
        />
      )}
      {showInvestorModal && (
        <div className="modal-overlay" onClick={() => setShowInvestorModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Add Investor to Property</h2>
              <button style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }} onClick={() => setShowInvestorModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddInvestor}>
              <div style={{ display: "grid", gap: "0.75rem" }}>
                <div>
                  <label className="label">Investor *</label>
                  <select className="input" value={investorForm.investor_id} onChange={(e) => setInvestorForm({ ...investorForm, investor_id: e.target.value })} required>
                    <option value="">Select an investor...</option>
                    {allInvestors.map((inv) => (
                      <option key={inv.id} value={inv.id}>{inv.name}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div>
                    <label className="label">Ownership % *</label>
                    <input className="input" type="number" step="0.01" min="0" max="100" value={investorForm.ownership_percentage} onChange={(e) => setInvestorForm({ ...investorForm, ownership_percentage: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Investment Amount</label>
                    <input className="input" type="number" value={investorForm.investment_amount} onChange={(e) => setInvestorForm({ ...investorForm, investment_amount: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div>
                    <label className="label">Role</label>
                    <select className="input" value={investorForm.role} onChange={(e) => setInvestorForm({ ...investorForm, role: e.target.value })}>
                      <option value="managing_member">Managing Member</option>
                      <option value="member">Member</option>
                      <option value="limited_partner">Limited Partner</option>
                      <option value="general_partner">General Partner</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Investment Date</label>
                    <input className="input" type="date" value={investorForm.investment_date} onChange={(e) => setInvestorForm({ ...investorForm, investment_date: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="label">Notes</label>
                  <textarea className="input" value={investorForm.notes} onChange={(e) => setInvestorForm({ ...investorForm, notes: e.target.value })} />
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                <button type="submit" className="btn btn-primary" disabled={savingInvestor}>{savingInvestor ? "Adding..." : "Add Investor"}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowInvestorModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
