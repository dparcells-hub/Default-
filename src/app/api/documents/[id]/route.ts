import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();

    const document = db.prepare(`
      SELECT d.*, p.name as property_name
      FROM uploaded_documents d
      LEFT JOIN properties p ON d.property_id = p.id
      WHERE d.id = ?
    `).get(id) as any;

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Convert file_data BLOB to base64 for download
    if (document.file_data) {
      document.file_data = Buffer.from(document.file_data).toString("base64");
    }

    return NextResponse.json(document);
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

    const document = db.prepare("SELECT id FROM uploaded_documents WHERE id = ?").get(id);
    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    db.prepare("DELETE FROM uploaded_documents WHERE id = ?").run(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
