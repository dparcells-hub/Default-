import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { extractTextFromPdf, parseExpenseFromText } from "@/lib/pdf-parser";

export async function GET(req: NextRequest) {
  const db = getDb();
  const propertyId = req.nextUrl.searchParams.get("property_id");

  let query = "SELECT * FROM expenses";
  const queryParams: string[] = [];

  if (propertyId) {
    query += " WHERE property_id = ?";
    queryParams.push(propertyId);
  }
  query += " ORDER BY date DESC";

  const expenses = db.prepare(query).all(...queryParams);
  return NextResponse.json(expenses);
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
    const parsed = parseExpenseFromText(text);

    const id = uuidv4();
    const expenseData = {
      id,
      property_id: propertyId,
      category: parsed.category || "other",
      description: parsed.description || file.name.replace(/\.pdf$/i, ""),
      amount: parsed.amount || 0,
      date: parsed.date || new Date().toISOString().split("T")[0],
      recurring: 0,
      recurring_frequency: null,
      vendor: parsed.vendor || null,
      due_date: null,
      paid: 0,
      original_filename: file.name,
    };

    db.prepare(`
      INSERT INTO expenses (id, property_id, category, description, amount, date, recurring, recurring_frequency, vendor, due_date, paid, original_filename)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      expenseData.id, expenseData.property_id, expenseData.category,
      expenseData.description, expenseData.amount, expenseData.date,
      expenseData.recurring, expenseData.recurring_frequency,
      expenseData.vendor, expenseData.due_date, expenseData.paid,
      expenseData.original_filename
    );

    const expense = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id);
    return NextResponse.json({ expense, parsed, extracted_text: text.substring(0, 500) }, { status: 201 });
  }

  const body = await req.json();

  if (!body.property_id || !body.description || body.amount == null || !body.date) {
    return NextResponse.json({ error: "Missing required fields: property_id, description, amount, date" }, { status: 400 });
  }

  const id = uuidv4();

  db.prepare(`
    INSERT INTO expenses (id, property_id, category, description, amount, date, recurring, recurring_frequency, vendor, due_date, paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, body.property_id, body.category, body.description,
    body.amount, body.date, body.recurring ? 1 : 0,
    body.recurring_frequency || null, body.vendor || null,
    body.due_date || null, body.paid ? 1 : 0
  );

  const expense = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id);
  return NextResponse.json(expense, { status: 201 });
}
