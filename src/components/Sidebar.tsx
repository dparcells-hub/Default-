"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2, LayoutDashboard, Plus, Wrench, Users,
  FileText, BarChart3, ScrollText, ShieldCheck, Menu, X,
} from "lucide-react";
import BrandLogo from "./BrandLogo";

const navItems = [
  { href: "/", label: "Portfolio", icon: LayoutDashboard },
  { href: "/checks", label: "Checks", icon: ShieldCheck },
  { href: "/properties", label: "Properties", icon: Building2 },
  { href: "/properties/new", label: "Add Property", icon: Plus },
  { href: "/vendors", label: "Vendors", icon: Wrench },
  { href: "/investors", label: "Investors", icon: Users },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/operating-agreements", label: "Operating Agreements", icon: ScrollText },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/properties") return pathname.startsWith("/properties") && pathname !== "/properties/new";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [urgent, setUrgent] = useState<{ critical: number; warning: number } | null>(null);

  // Close the drawer and refresh the checks badge on every navigation.
  useEffect(() => {
    setOpen(false);
    let cancelled = false;
    fetch("/api/checks")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d?.summary) setUrgent(d.summary); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [pathname]);

  const brand = (
    <Link href="/" style={{ textDecoration: "none", color: "white", display: "flex", alignItems: "center", gap: "0.75rem" }}>
      <BrandLogo height={26} />
      <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#d4d4d4", lineHeight: 1.2 }}>
        Real Estate<br />Portfolio
      </span>
    </Link>
  );

  return (
    <>
      <header className="mobile-topbar">
        {brand}
        <button
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
          style={{ background: "none", border: "none", color: "white", cursor: "pointer", padding: "0.5rem", position: "relative" }}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
          {!open && urgent && urgent.critical > 0 && (
            <span style={{ position: "absolute", top: 6, right: 4, width: 9, height: 9, borderRadius: 9, background: "var(--jll-red)" }} />
          )}
        </button>
      </header>

      <div className={`sidebar-scrim ${open ? "open" : ""}`} onClick={() => setOpen(false)} />

      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div style={{ padding: "1.5rem 1.5rem 1.25rem" }}>{brand}</div>
        <nav style={{ padding: "0.5rem 0", flex: 1 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            const showBadge = item.href === "/checks" && urgent && urgent.critical + urgent.warning > 0;
            return (
              <Link key={item.href} href={item.href} className={`sidebar-link ${active ? "active" : ""}`}>
                <Icon size={18} />
                <span style={{ flex: 1 }}>{item.label}</span>
                {showBadge && (
                  <span
                    title={`${urgent.critical} critical, ${urgent.warning} warnings`}
                    style={{
                      background: urgent.critical > 0 ? "var(--jll-red)" : "#e39b00",
                      color: "white", fontSize: "0.6875rem", fontWeight: 700,
                      borderRadius: 999, padding: "0.0625rem 0.4375rem", minWidth: 20, textAlign: "center",
                    }}
                  >
                    {urgent.critical > 0 ? urgent.critical : urgent.warning}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div style={{ padding: "1rem 1.5rem 1.25rem", fontSize: "0.6875rem", color: "#737373" }}>
          Portfolio tracker v3.0
        </div>
      </aside>
    </>
  );
}
