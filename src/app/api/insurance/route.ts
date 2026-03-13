import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { extractTextFromPdf, parseInsuranceFromText } from "@/lib/pdf-parser";

export async function GET(req: NextRequest) {
  const db = getDb();
  const propertyId = req.nextUrl.searchParams.get("property_id");

  let query = "SELECT * FROM insurance_certificates";
  const queryParams: string[] = [];

  if (propertyId) {
    query += " WHERE property_id = ?";
    queryParams.push(propertyId);
  }
  query += " ORDER BY expiration_date ASC";

  const insurance = db.prepare(query).all(...queryParams);
  return NextResponse.json(insurance);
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
    const parsed = parseInsuranceFromText(text);

    const id = uuidv4();
    const today = new Date().toISOString().split("T")[0];
    const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const insuranceData = {
      id,
      property_id: propertyId,
      provider: parsed.provider || "Unknown Provider",
      policy_number: parsed.policy_number || "Unknown",
      coverage_type: parsed.coverage_type || "general_liability",
      coverage_amount: parsed.coverage_amount || null,
      premium: parsed.premium || null,
      effective_date: parsed.effective_date || today,
      expiration_date: parsed.expiration_date || nextYear,
      status: "active",
      insured_name: null,
      original_filename: file.name,
      notes: null,
    };

    db.prepare(`
      INSERT INTO insurance_certificates (id, property_id, provider, policy_number, coverage_type, coverage_amount, premium, effective_date, expiration_date, status, insured_name, original_filename, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      insuranceData.id, insuranceData.property_id, insuranceData.provider,
      insuranceData.policy_number, insuranceData.coverage_type,
      insuranceData.coverage_amount, insuranceData.premium,
      insuranceData.effective_date, insuranceData.expiration_date,
      insuranceData.status, insuranceData.insured_name,
      insuranceData.original_filename, insuranceData.notes
    );

    const cert = db.prepare("SELECT * FROM insurance_certificates WHERE id = ?").get(id);
    return NextResponse.json({ insurance: cert, parsed, extracted_text: text.substring(0, 500) }, { status: 201 });
  }

  const body = await req.json();

  if (!body.property_id || !body.provider || !body.policy_number || !body.effective_date || !body.expiration_date) {
    return NextResponse.json({ error: "Missing required fields: property_id, provider, policy_number, effective_date, expiration_date" }, { status: 400 });
  }

  const id = uuidv4();

  db.prepare(`
    INSERT INTO insurance_certificates (id, property_id, provider, policy_number, coverage_type, coverage_amount, premium, effective_date, expiration_date, status, insured_name, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, body.property_id, body.provider, body.policy_number,
    body.coverage_type, body.coverage_amount || null,
    body.premium || null, body.effective_date, body.expiration_date,
    body.status || "active", body.insured_name || null, body.notes || null
  );

  const cert = db.prepare("SELECT * FROM insurance_certificates WHERE id = ?").get(id);
  return NextResponse.json(cert, { status: 201 });
}
