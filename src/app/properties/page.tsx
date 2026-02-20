"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Plus, MapPin, DollarSign, Users } from "lucide-react";

interface PropertyRow {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  property_type: string;
  units: number;
  purchase_price: number | null;
  active_leases: number;
  monthly_income: number;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

export default function PropertiesPage() {
  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/properties")
      .then((r) => r.json())
      .then(setProperties)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <p style={{ color: "#64748b" }}>Loading properties...</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Properties</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
            {properties.length} {properties.length === 1 ? "property" : "properties"} in your portfolio
          </p>
        </div>
        <Link href="/properties/new" className="btn btn-primary">
          <Plus size={16} />
          Add Property
        </Link>
      </div>

      {properties.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
          <Building2 size={48} style={{ color: "#cbd5e1", margin: "0 auto 1rem" }} />
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No properties yet</h2>
          <p style={{ color: "#64748b", marginBottom: "1.5rem" }}>Get started by adding your first property</p>
          <Link href="/properties/new" className="btn btn-primary">
            <Plus size={16} />
            Add Your First Property
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "1rem" }}>
          {properties.map((property) => (
            <Link key={property.id} href={`/properties/${property.id}`} style={{ textDecoration: "none", color: "inherit" }}>
              <div className="card" style={{ cursor: "pointer", transition: "box-shadow 0.15s ease" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                  <div>
                    <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>{property.name}</h3>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#64748b", fontSize: "0.8125rem", marginTop: "0.125rem" }}>
                      <MapPin size={12} />
                      {property.address}, {property.city}, {property.state} {property.zip}
                    </div>
                  </div>
                  <span className="badge badge-info" style={{ textTransform: "capitalize" }}>
                    {property.property_type}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "1.5rem", marginTop: "1rem", paddingTop: "0.75rem", borderTop: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8125rem" }}>
                    <Users size={14} style={{ color: "#64748b" }} />
                    <span style={{ color: "#64748b" }}>{property.active_leases}/{property.units} occupied</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8125rem" }}>
                    <DollarSign size={14} style={{ color: "#16a34a" }} />
                    <span style={{ color: "#16a34a", fontWeight: 500 }}>{formatCurrency(property.monthly_income)}/mo</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
