"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  DollarSign,
  TrendingUp,
  Users,
  AlertTriangle,
  Calendar,
  FileWarning,
  Shield,
  ChevronRight,
} from "lucide-react";

interface LeaseAlert {
  id: string;
  tenant_name: string;
  lease_end: string;
  monthly_rent: number;
  property_name: string;
  property_id: string;
}

interface BillAlert {
  id: string;
  description: string;
  amount: number;
  due_date: string | null;
  date: string;
  category: string;
  property_name: string;
  property_id: string;
  paid: number;
}

interface InsuranceAlert {
  id: string;
  provider: string;
  policy_number: string;
  coverage_type: string;
  expiration_date: string;
  property_name: string;
  property_id: string;
}

interface MissingInsurance {
  id: string;
  name: string;
  address: string;
}

interface DashboardData {
  upcoming_lease_expirations: LeaseAlert[];
  upcoming_bills: BillAlert[];
  insurance_alerts: InsuranceAlert[];
  properties_missing_insurance: MissingInsurance[];
  total_properties: number;
  total_units: number;
  total_monthly_income: number;
  total_monthly_expenses: number;
  occupancy_rate: number;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function daysUntil(d: string) {
  const diff = Math.ceil((new Date(d + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return diff;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading dashboard...</p>
      </div>
    );
  }

  if (!data) return null;

  const netCashFlow = data.total_monthly_income - data.total_monthly_expenses;

  return (
    <div>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Dashboard</h1>
        <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
          Overview of your property portfolio
        </p>
      </div>

      {/* Summary Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
        <StatCard icon={<Building2 size={20} />} label="Properties" value={String(data.total_properties)} color="#2563eb" />
        <StatCard icon={<Users size={20} />} label="Total Units" value={String(data.total_units)} color="#7c3aed" />
        <StatCard icon={<DollarSign size={20} />} label="Monthly Income" value={formatCurrency(data.total_monthly_income)} color="#16a34a" />
        <StatCard icon={<TrendingUp size={20} />} label="Net Cash Flow" value={formatCurrency(netCashFlow)} color={netCashFlow >= 0 ? "#16a34a" : "#dc2626"} />
        <StatCard icon={<Users size={20} />} label="Occupancy" value={`${data.occupancy_rate.toFixed(0)}%`} color="#0891b2" />
      </div>

      {/* Alerts Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))", gap: "1.5rem" }}>
        {/* Lease Expirations */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <Calendar size={18} style={{ color: "#f59e0b" }} />
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Upcoming Lease Expirations</h2>
          </div>
          {data.upcoming_lease_expirations.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No lease expirations in the next 90 days</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {data.upcoming_lease_expirations.map((lease) => {
                const days = daysUntil(lease.lease_end);
                return (
                  <Link key={lease.id} href={`/properties/${lease.property_id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #e2e8f0" }}>
                      <div>
                        <p style={{ fontWeight: 500, fontSize: "0.875rem" }}>{lease.tenant_name}</p>
                        <p style={{ fontSize: "0.75rem", color: "#64748b" }}>{lease.property_name} - {formatCurrency(lease.monthly_rent)}/mo</p>
                      </div>
                      <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <div>
                          <span className={`badge ${days <= 14 ? "badge-danger" : days <= 30 ? "badge-warning" : "badge-info"}`}>
                            {days <= 0 ? "Expired" : `${days}d left`}
                          </span>
                          <p style={{ fontSize: "0.7rem", color: "#64748b", marginTop: "0.125rem" }}>{formatDate(lease.lease_end)}</p>
                        </div>
                        <ChevronRight size={14} style={{ color: "#94a3b8" }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Unpaid Bills */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <FileWarning size={18} style={{ color: "#ef4444" }} />
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Unpaid Bills</h2>
          </div>
          {data.upcoming_bills.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No unpaid bills</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {data.upcoming_bills.map((bill) => {
                const dueDate = bill.due_date || bill.date;
                const days = daysUntil(dueDate);
                return (
                  <Link key={bill.id} href={`/properties/${bill.property_id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #e2e8f0" }}>
                      <div>
                        <p style={{ fontWeight: 500, fontSize: "0.875rem" }}>{bill.description}</p>
                        <p style={{ fontSize: "0.75rem", color: "#64748b" }}>{bill.property_name} - {bill.category}</p>
                      </div>
                      <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <div>
                          <p style={{ fontWeight: 600, fontSize: "0.875rem" }}>{formatCurrency(bill.amount)}</p>
                          <span className={`badge ${days < 0 ? "badge-danger" : days <= 7 ? "badge-warning" : "badge-neutral"}`}>
                            {days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Due today" : `Due in ${days}d`}
                          </span>
                        </div>
                        <ChevronRight size={14} style={{ color: "#94a3b8" }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Insurance Alerts */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <Shield size={18} style={{ color: "#ef4444" }} />
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Insurance Alerts</h2>
          </div>
          {data.insurance_alerts.length === 0 && data.properties_missing_insurance.length === 0 ? (
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#16a34a", fontSize: "0.875rem" }}>
              <Shield size={16} />
              All insurance certificates are current
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {data.insurance_alerts.map((cert) => {
                const days = daysUntil(cert.expiration_date);
                return (
                  <Link key={cert.id} href={`/properties/${cert.property_id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #fee2e2", background: "#fef2f2" }}>
                      <div>
                        <p style={{ fontWeight: 500, fontSize: "0.875rem" }}>{cert.provider}</p>
                        <p style={{ fontSize: "0.75rem", color: "#64748b" }}>{cert.property_name} - {cert.coverage_type.replace(/_/g, " ")}</p>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <span className={`badge ${days <= 0 ? "badge-danger" : "badge-warning"}`}>
                          {days <= 0 ? "Expired" : `Expires in ${days}d`}
                        </span>
                        <p style={{ fontSize: "0.7rem", color: "#64748b", marginTop: "0.125rem" }}>{formatDate(cert.expiration_date)}</p>
                      </div>
                    </div>
                  </Link>
                );
              })}
              {data.properties_missing_insurance.map((prop) => (
                <Link key={prop.id} href={`/properties/${prop.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #fee2e2", background: "#fef2f2" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <AlertTriangle size={16} style={{ color: "#ef4444" }} />
                      <div>
                        <p style={{ fontWeight: 500, fontSize: "0.875rem" }}>{prop.name}</p>
                        <p style={{ fontSize: "0.75rem", color: "#64748b" }}>No active insurance on file</p>
                      </div>
                    </div>
                    <span className="badge badge-danger">Missing</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="card" style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
      <div style={{ width: "40px", height: "40px", borderRadius: "0.5rem", background: `${color}15`, color, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {icon}
      </div>
      <div>
        <p style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 500 }}>{label}</p>
        <p style={{ fontSize: "1.25rem", fontWeight: 700 }}>{value}</p>
      </div>
    </div>
  );
}
