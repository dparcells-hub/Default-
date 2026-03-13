"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2, LayoutDashboard, Plus, Wrench, Users,
  FileText, BarChart3, ScrollText,
} from "lucide-react";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/properties", label: "Properties", icon: Building2 },
  { href: "/properties/new", label: "Add Property", icon: Plus },
  { href: "/vendors", label: "Vendors", icon: Wrench },
  { href: "/investors", label: "Investors", icon: Users },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/operating-agreements", label: "Operating Agreements", icon: ScrollText },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      style={{
        width: "240px",
        background: "#0f172a",
        color: "white",
        position: "fixed",
        top: 0,
        left: 0,
        bottom: 0,
        display: "flex",
        flexDirection: "column",
        zIndex: 40,
        overflowY: "auto",
      }}
    >
      <div style={{ padding: "1.25rem 1.5rem", borderBottom: "1px solid #1e293b" }}>
        <Link href="/" style={{ textDecoration: "none", color: "white" }}>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Building2 size={24} />
            PropManager
          </h1>
        </Link>
      </div>
      <nav style={{ padding: "1rem 0", flex: 1 }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.625rem 1.5rem",
                color: isActive ? "white" : "#94a3b8",
                background: isActive ? "#1e293b" : "transparent",
                textDecoration: "none",
                fontSize: "0.875rem",
                fontWeight: isActive ? 600 : 400,
                borderLeft: isActive ? "3px solid #2563eb" : "3px solid transparent",
                transition: "all 0.15s ease",
              }}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div style={{ padding: "1rem 1.5rem", borderTop: "1px solid #1e293b", fontSize: "0.75rem", color: "#64748b" }}>
        Property Management v2.0
      </div>
    </aside>
  );
}
