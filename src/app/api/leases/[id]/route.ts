import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const db = getDb();
  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(id);
  if (!lease) {
    return NextResponse.json({ error: "Lease not found" }, { status: 404 });
  }
  return NextResponse.json(lease);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const db = getDb();
  const body = await req.json();

  db.prepare(`
    UPDATE leases SET
      tenant_name = COALESCE(?, tenant_name),
      unit_number = ?,
      monthly_rent = COALESCE(?, monthly_rent),
      security_deposit = ?,
      lease_start = COALESCE(?, lease_start),
      lease_end = COALESCE(?, lease_end),
      rent_due_day = COALESCE(?, rent_due_day),
      status = COALESCE(?, status),
      escalation_rate = COALESCE(?, escalation_rate),
      notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    body.tenant_name, body.unit_number ?? null,
    body.monthly_rent, body.security_deposit ?? null,
    body.lease_start, body.lease_end,
    body.rent_due_day, body.status,
    body.escalation_rate, body.notes ?? null, id
  );

  const lease = db.prepare("SELECT * FROM leases WHERE id = ?").get(id);
  return NextResponse.json(lease);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const db = getDb();
  db.prepare("DELETE FROM leases WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
