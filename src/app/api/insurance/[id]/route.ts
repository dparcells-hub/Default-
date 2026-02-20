import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();

  db.prepare(`
    UPDATE insurance_certificates SET
      provider = COALESCE(?, provider),
      policy_number = COALESCE(?, policy_number),
      coverage_type = COALESCE(?, coverage_type),
      coverage_amount = ?,
      premium = ?,
      effective_date = COALESCE(?, effective_date),
      expiration_date = COALESCE(?, expiration_date),
      status = COALESCE(?, status),
      insured_name = ?,
      notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    body.provider, body.policy_number, body.coverage_type,
    body.coverage_amount ?? null, body.premium ?? null,
    body.effective_date, body.expiration_date,
    body.status, body.insured_name ?? null,
    body.notes ?? null, id
  );

  const cert = db.prepare("SELECT * FROM insurance_certificates WHERE id = ?").get(id);
  return NextResponse.json(cert);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM insurance_certificates WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
