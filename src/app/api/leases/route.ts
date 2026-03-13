import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { extractTextFromPdf, parseLeaseFromText } from "@/lib/pdf-parser";

export async function GET(req: NextRequest) {
  const db = getDb();
  const propertyId = req.nextUrl.searchParams.get("property_id");

  let query = "SELECT * FROM leases";
  const queryParams: string[] = [];

  if (propertyId) {
    query += " WHERE property_id = ?";
    queryParams.push(propertyId);
  }
  query += " ORDER BY lease_start DESC";

  const leases = db.prepare(query).all(...queryParams);
  return NextResponse.json(leases);
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const propertyId = formData.get("property_id") as string;

    if (!file || !propertyId) {
      return NextResponse.json(
        { error: "File and property_id are required" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractTextFromPdf(buffer);
    const parsed = parseLeaseFromText(text);

    const id = uuidv4();
    const leaseData = {
      id,
      property_id: propertyId,
      tenant_name: parsed.tenant_name || "Unknown Tenant",
      unit_number: parsed.unit_number || null,
      monthly_rent: parsed.monthly_rent || 0,
      security_deposit: parsed.security_deposit || null,
      lease_start: parsed.lease_start || new Date().toISOString().split("T")[0],
      lease_end: parsed.lease_end || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      rent_due_day: 1,
      status: "active",
      escalation_rate: 0,
      notes: null,
      original_filename: file.name,
    };

    db.prepare(`
      INSERT INTO leases (id, property_id, tenant_name, unit_number, monthly_rent, security_deposit, lease_start, lease_end, rent_due_day, status, escalation_rate, notes, original_filename)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      leaseData.id, leaseData.property_id, leaseData.tenant_name,
      leaseData.unit_number, leaseData.monthly_rent, leaseData.security_deposit,
      leaseData.lease_start, leaseData.lease_end, leaseData.rent_due_day,
      leaseData.status, leaseData.escalation_rate, leaseData.notes,
      leaseData.original_filename
    );

    const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(id);
    return NextResponse.json({ lease, parsed, extracted_text: text.substring(0, 500) }, { status: 201 });
  }

  const body = await req.json();

  if (!body.property_id || !body.tenant_name || !body.monthly_rent || !body.lease_start || !body.lease_end) {
    return NextResponse.json({ error: "Missing required fields: property_id, tenant_name, monthly_rent, lease_start, lease_end" }, { status: 400 });
  }

  const id = uuidv4();

  db.prepare(`
    INSERT INTO leases (id, property_id, tenant_name, unit_number, monthly_rent, security_deposit, lease_start, lease_end, rent_due_day, status, escalation_rate, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, body.property_id, body.tenant_name, body.unit_number || null,
    body.monthly_rent, body.security_deposit || null,
    body.lease_start, body.lease_end, body.rent_due_day || 1,
    body.status || "active", body.escalation_rate || 0, body.notes || null
  );

  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(id);
  return NextResponse.json(lease, { status: 201 });
}
