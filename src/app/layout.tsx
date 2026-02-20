import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "PropManager - Property Management",
  description: "Track properties, leases, expenses, and investment metrics",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div style={{ display: "flex", minHeight: "100vh" }}>
          <Sidebar />
          <main style={{ flex: 1, padding: "1.5rem", marginLeft: "240px", maxWidth: "calc(100vw - 240px)" }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
