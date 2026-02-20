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
    UPDATE expenses SET
      category = COALESCE(?, category),
      description = COALESCE(?, description),
      amount = COALESCE(?, amount),
      date = COALESCE(?, date),
      recurring = COALESCE(?, recurring),
      recurring_frequency = ?,
      vendor = ?,
      due_date = ?,
      paid = COALESCE(?, paid),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    body.category, body.description, body.amount,
    body.date, body.recurring ? 1 : 0,
    body.recurring_frequency ?? null, body.vendor ?? null,
    body.due_date ?? null, body.paid ? 1 : 0, id
  );

  const expense = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id);
  return NextResponse.json(expense);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
