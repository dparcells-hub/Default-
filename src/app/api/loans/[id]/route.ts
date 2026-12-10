import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { parseLoan } from "@/lib/portfolio-data";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const existing = db.prepare("SELECT id FROM loans WHERE id = ?").get(params.id);
  if (!existing) return NextResponse.json({ error: "Loan not found" }, { status: 404 });

  const parsed = parseLoan(await req.json());
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const v = parsed.values;
  db.prepare(`
    UPDATE loans SET lender = ?, loan_type = ?, original_amount = ?, current_balance = ?, balance_as_of = ?,
      interest_rate = ?, rate_type = ?, rate_adjust_date = ?, monthly_payment = ?, origination_date = ?,
      maturity_date = ?, notes = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(v.lender, v.loan_type, v.original_amount, v.current_balance, v.balance_as_of, v.interest_rate,
    v.rate_type, v.rate_adjust_date, v.monthly_payment, v.origination_date, v.maturity_date, v.notes, params.id);

  return NextResponse.json(db.prepare("SELECT * FROM loans WHERE id = ?").get(params.id));
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  getDb().prepare("DELETE FROM loans WHERE id = ?").run(params.id);
  return NextResponse.json({ success: true });
}
