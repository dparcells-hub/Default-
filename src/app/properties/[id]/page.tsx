"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  MapPin, DollarSign, Users, Trash2,
  ArrowLeft, FileText, Shield, TrendingUp, Plus, X, Pencil, Landmark,
} from "lucide-react";
import type { Property, Lease, Expense, InsuranceCertificate, Loan, Valuation } from "@/lib/types";
import type { PortfolioResult } from "@/lib/checks";
import { estimateLoanBalance, localToday } from "@/lib/checks";
import LeaseModal from "@/components/LeaseModal";
import ExpenseModal from "@/components/ExpenseModal";
import InsuranceModal from "@/components/InsuranceModal";
import CashFlowChart from "@/components/CashFlowChart";
import FileUpload from "@/components/FileUpload";
import FindingsList from "@/components/FindingsList";
import PropertyEditModal from "@/components/PropertyEditModal";
import LoanModal from "@/components/LoanModal";
import ValuationModal from "@/components/ValuationModal";
import ValueHistoryChart, { type ValuePoint } from "@/components/ValueHistoryChart";
import {
  formatCompactCurrency, formatCurrency, formatDate, formatPct, humanize, USAGE_LABELS, VALUATION_SOURCE_LABELS, LOAN_TYPE_LABELS, RATE_TYPE_LABELS,
} from "@/lib/format";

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


type Tab = "value" | "leases" | "expenses" | "insurance" | "investors" | "cashflow";

export default function PropertyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const propertyId = params.id as string;

  const [property, setProperty] = useState<Property | null>(null);
  const [leases, setLeases] = useState<Lease[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [insurance, setInsurance] = useState<InsuranceCertificate[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [valuations, setValuations] = useState<Valuation[]>([]);
  const [checks, setChecks] = useState<PortfolioResult | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [showValuationModal, setShowValuationModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("value");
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
    setLoans(data.loans ?? []);
    setValuations(data.valuations ?? []);
    setLoading(false);

    // Re-run this property's checks and metrics after every change.
    fetch(`/api/checks?property_id=${propertyId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setChecks);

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

  async function handleDeleteLoan(id: string) {
    if (!confirm("Delete this loan?")) return;
    await fetch(`/api/loans/${id}`, { method: "DELETE" });
    fetchData();
  }

  async function handleDeleteValuation(id: string) {
    if (!confirm("Delete this valuation?")) return;
    await fetch(`/api/valuations/${id}`, { method: "DELETE" });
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
  const missingInsurance = insurance.filter((i) => i.status === "active" && new Date(i.expiration_date) > new Date()).length === 0;
  const m = checks?.metrics[0] ?? null;
  const propertyFindings = checks?.findings ?? [];
  const isInvestment = (property.usage || "investment") === "investment";

  const valuePoints: ValuePoint[] = [
    ...(property.purchase_price && property.purchase_date
      ? [{ as_of: property.purchase_date, value: property.purchase_price, label: "Purchase price" }]
      : []),
    ...valuations.map((v) => ({ as_of: v.as_of, value: v.value, label: VALUATION_SOURCE_LABELS[v.source] ?? humanize(v.source) })),
  ];

  const tabs: { key: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: "value", label: "Value & Debt", icon: <Landmark size={15} /> },
    { key: "leases", label: "Leases", icon: <FileText size={15} />, count: leases.length },
    { key: "expenses", label: "Expenses", icon: <DollarSign size={15} />, count: expenses.length },
    { key: "insurance", label: "Insurance", icon: <Shield size={15} />, count: insurance.length },
    { key: "investors", label: "Investors", icon: <Users size={15} />, count: propertyInvestors.length },
    { key: "cashflow", label: "Cash Flow History", icon: <TrendingUp size={15} /> },
  ];

  const stats: { label: string; value: string; sub?: string; tone?: string }[] = m ? [
    { label: "Value", value: formatCompactCurrency(m.value), sub: m.value_basis === "purchase_price" ? "Purchase price" : m.value_as_of ? `As of ${formatDate(m.value_as_of)}` : "Not recorded" },
    { label: "Debt", value: formatCompactCurrency(m.debt), sub: m.ltv !== null ? `${formatPct(m.ltv)} loan-to-value` : undefined },
    { label: "Equity", value: formatCompactCurrency(m.equity), sub: m.ownership_percentage < 100 ? `Your ${m.ownership_percentage}%: ${formatCompactCurrency(m.my_equity)}` : m.appreciation_pct !== null ? `${m.appreciation_pct >= 0 ? "+" : ""}${formatPct(m.appreciation_pct)} since purchase` : undefined },
    ...(isInvestment
      ? [
          { label: "Monthly rent", value: formatCurrency(m.monthly_income), sub: `${m.occupied_units} of ${m.units} units leased` },
          { label: "Est. cash flow / mo", value: formatCurrency(m.monthly_cash_flow), tone: m.monthly_cash_flow < 0 ? "negative" : undefined, sub: m.cap_rate !== null ? `${formatPct(m.cap_rate, 1)} cap rate` : undefined },
        ]
      : [{ label: "Carrying cost / mo", value: formatCurrency(m.monthly_operating_expenses + m.monthly_debt_service), sub: "Tax, insurance, HOA, loans" }]),
    { label: "Insurance", value: missingInsurance ? "Missing" : "Active", tone: missingInsurance ? "negative" : "positive" },
  ] : [];

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: "1.5rem" }}>
        <button className="btn btn-secondary btn-sm" onClick={() => router.push("/properties")} style={{ marginBottom: "1rem" }}>
          <ArrowLeft size={14} /> Properties
        </button>
        <div className="page-header" style={{ marginBottom: 0, alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">{property.name}</h1>
            <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#6b6b6b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
              <MapPin size={14} />
              {property.address}, {property.city}, {property.state} {property.zip}
            </div>
            <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap", marginTop: "0.625rem" }}>
              <span className="badge badge-neutral">{USAGE_LABELS[property.usage] ?? "Investment"}</span>
              <span className="badge badge-neutral">{humanize(property.property_type)}</span>
              {property.units > 0 && <span className="badge badge-neutral">{property.units} {property.units === 1 ? "unit" : "units"}</span>}
              {property.entity_name && <span className="badge badge-neutral">{property.entity_name}</span>}
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowEditModal(true)}>
              <Pencil size={14} /> Edit
            </button>
            <button className="btn btn-danger btn-sm" onClick={handleDeleteProperty}>
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>

      {/* Key figures */}
      {m && (
        <div className="card" style={{ marginBottom: "1rem" }}>
          <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
            {stats.map((s) => (
              <div key={s.label}>
                <p className="eyebrow">{s.label}</p>
                <p className={`kpi-value ${s.tone ?? ""}`} style={{ fontSize: "1.25rem" }}>{s.value}</p>
                {s.sub && <p className="kpi-sub">{s.sub}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* This property's checks */}
      {checks && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <h2 className="section-title" style={{ marginBottom: "0.875rem" }}>Checks for this property</h2>
          <FindingsList findings={propertyFindings} showProperty={false} emptyText="Everything checks out for this property." />
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        {tabs.map((tab) => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`tab ${activeTab === tab.key ? "active" : ""}`}>
            {tab.icon}
            {tab.label}
            {tab.count !== undefined && <span className="tab-count">{tab.count}</span>}
          </button>
        ))}
      </div>

      {activeTab === "value" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", marginBottom: "1rem", flexWrap: "wrap" }}>
              <div>
                <h2 className="section-title">Market value</h2>
                <p className="muted" style={{ fontSize: "0.75rem", marginTop: 2 }}>Purchase price and every recorded valuation</p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setShowValuationModal(true)}>
                <Plus size={14} /> Record value
              </button>
            </div>
            <ValueHistoryChart points={valuePoints} />
            {valuations.length === 0 ? (
              <p className="muted" style={{ fontSize: "0.875rem" }}>
                No valuations yet. Record an appraisal, broker opinion or online estimate to track appreciation and equity.
              </p>
            ) : (
              <div className="table-wrapper" style={{ marginTop: "0.75rem" }}>
                <table className="table">
                  <thead>
                    <tr><th>As of</th><th className="num">Value</th><th>Source</th><th>Notes</th><th></th></tr>
                  </thead>
                  <tbody>
                    {valuations.map((v) => (
                      <tr key={v.id}>
                        <td>{formatDate(v.as_of)}</td>
                        <td className="num" style={{ fontWeight: 600 }}>{formatCurrency(v.value)}</td>
                        <td>{VALUATION_SOURCE_LABELS[v.source] ?? humanize(v.source)}</td>
                        <td className="muted">{v.notes || "-"}</td>
                        <td style={{ textAlign: "right" }}>
                          <button className="btn btn-danger btn-sm" aria-label="Delete valuation" onClick={() => handleDeleteValuation(v.id)}><Trash2 size={12} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", marginBottom: "1rem", flexWrap: "wrap" }}>
              <div>
                <h2 className="section-title">Loans</h2>
                <p className="muted" style={{ fontSize: "0.75rem", marginTop: 2 }}>Balances are amortized forward from the last statement entered</p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => { setEditingLoan(null); setShowLoanModal(true); }}>
                <Plus size={14} /> Add loan
              </button>
            </div>
            {loans.length === 0 ? (
              <p className="muted" style={{ fontSize: "0.875rem" }}>No loans on file. Owned free and clear, or add a mortgage to track debt and maturities.</p>
            ) : (
              <div className="table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Lender</th><th className="num">Est. balance today</th><th className="num">Rate</th>
                      <th className="num">Payment / mo</th><th>Matures</th><th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan) => (
                      <tr key={loan.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{loan.lender}</div>
                          <div className="muted" style={{ fontSize: "0.75rem" }}>
                            {LOAN_TYPE_LABELS[loan.loan_type] ?? humanize(loan.loan_type)} · {RATE_TYPE_LABELS[loan.rate_type] ?? loan.rate_type}
                            {loan.rate_type === "adjustable" && loan.rate_adjust_date ? `, resets ${formatDate(loan.rate_adjust_date)}` : ""}
                          </div>
                        </td>
                        <td className="num">
                          {formatCurrency(estimateLoanBalance(loan, localToday()))}
                          <div className="muted" style={{ fontSize: "0.6875rem" }}>{formatCurrency(loan.current_balance)} on {formatDate(loan.balance_as_of)}</div>
                        </td>
                        <td className="num">{loan.interest_rate !== null ? `${loan.interest_rate}%` : "-"}</td>
                        <td className="num">{loan.monthly_payment ? formatCurrency(loan.monthly_payment) : "-"}</td>
                        <td style={{ whiteSpace: "nowrap" }}>{loan.maturity_date ? formatDate(loan.maturity_date) : "-"}</td>
                        <td>
                          <div style={{ display: "flex", gap: "0.25rem", justifyContent: "flex-end" }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => { setEditingLoan(loan); setShowLoanModal(true); }}>Edit</button>
                            <button className="btn btn-danger btn-sm" aria-label="Delete loan" onClick={() => handleDeleteLoan(loan.id)}><Trash2 size={12} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
              <h2 className="section-title">Carrying costs and ownership</h2>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowEditModal(true)}><Pencil size={14} /> Edit</button>
            </div>
            <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
              {[
                { label: "Annual property tax", value: property.annual_property_tax ? formatCurrency(property.annual_property_tax) : "Not set" },
                { label: "Next tax due", value: property.next_tax_due_date ? formatDate(property.next_tax_due_date) : "Not set" },
                { label: "HOA / month", value: property.hoa_monthly ? formatCurrency(property.hoa_monthly) : "None" },
                { label: "Your ownership", value: `${property.ownership_percentage ?? 100}%` },
                { label: "Purchased", value: property.purchase_date ? formatDate(property.purchase_date) : "Not set" },
                { label: "Purchase price", value: property.purchase_price ? formatCurrency(property.purchase_price) : "Not set" },
              ].map((r) => (
                <div key={r.label}>
                  <p className="eyebrow">{r.label}</p>
                  <p style={{ fontSize: "0.9375rem", fontWeight: 600, marginTop: "0.25rem" }}>{r.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
            <div style={{ background: "#fdecee", borderRadius: "0.5rem", padding: "0.75rem 1rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem", color: "#991b1b", fontSize: "0.875rem" }}>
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
      {showEditModal && (
        <PropertyEditModal
          property={property}
          onClose={() => setShowEditModal(false)}
          onSave={() => { setShowEditModal(false); fetchData(); }}
        />
      )}
      {showLoanModal && (
        <LoanModal
          propertyId={propertyId}
          loan={editingLoan}
          onClose={() => { setShowLoanModal(false); setEditingLoan(null); }}
          onSave={() => { setShowLoanModal(false); setEditingLoan(null); fetchData(); }}
        />
      )}
      {showValuationModal && (
        <ValuationModal
          propertyId={propertyId}
          onClose={() => setShowValuationModal(false)}
          onSave={() => { setShowValuationModal(false); fetchData(); }}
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
