import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();

    const agreement = db.prepare(`
      SELECT oa.*, p.name as property_name
      FROM operating_agreements oa
      LEFT JOIN properties p ON oa.property_id = p.id
      WHERE oa.id = ?
    `).get(id) as any;

    if (!agreement) {
      return NextResponse.json({ error: "Operating agreement not found" }, { status: 404 });
    }

    // Convert file_data BLOB to base64
    if (agreement.file_data) {
      agreement.file_data = Buffer.from(agreement.file_data).toString("base64");
    }

    // Parse the parsed_data JSON string
    if (agreement.parsed_data) {
      try {
        agreement.parsed_data = JSON.parse(agreement.parsed_data);
      } catch {
        // Leave as string if parsing fails
      }
    }

    // Get associated investors via property_investors
    const investors = db.prepare(`
      SELECT pi.*, i.name as investor_name, i.email, i.phone, i.company
      FROM property_investors pi
      JOIN investors i ON pi.investor_id = i.id
      WHERE pi.property_id = ?
    `).all(agreement.property_id);

    agreement.investors = investors;

    return NextResponse.json(agreement);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();

    const agreement = db.prepare("SELECT id FROM operating_agreements WHERE id = ?").get(id);
    if (!agreement) {
      return NextResponse.json({ error: "Operating agreement not found" }, { status: 404 });
    }

    db.prepare("DELETE FROM operating_agreements WHERE id = ?").run(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
