import { NextRequest, NextResponse } from "next/server";
import { extractTextFromPdf } from "@/lib/pdf-parser";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File;

  if (!file) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const text = await extractTextFromPdf(buffer);

  // Try to parse property details from the text
  const parsed: Record<string, string | null> = {
    name: null,
    address: null,
    city: null,
    state: null,
    zip: null,
  };

  // Try to find address patterns
  const addressPattern = /(\d+\s+[A-Za-z\s]+(?:St(?:reet)?|Ave(?:nue)?|Blvd|Rd|Road|Dr(?:ive)?|Ln|Lane|Way|Ct|Court|Pl|Place|Cir|Circle)[.,]?\s*(?:#?\s*\d+)?)/i;
  const addressMatch = text.match(addressPattern);
  if (addressMatch) {
    parsed.address = addressMatch[1].trim();
  }

  // City, State ZIP
  const cityStateZipPattern = /([A-Z][a-zA-Z\s]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)/;
  const cszMatch = text.match(cityStateZipPattern);
  if (cszMatch) {
    parsed.city = cszMatch[1].trim();
    parsed.state = cszMatch[2];
    parsed.zip = cszMatch[3];
  }

  // Use first non-empty line as name if nothing better
  const lines = text.split("\n").filter((l) => l.trim().length > 3);
  if (lines.length > 0 && !parsed.name) {
    parsed.name = lines[0].trim().substring(0, 100);
  }

  return NextResponse.json({
    parsed,
    extracted_text: text.substring(0, 1000),
  });
}
