import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { extractTextFromPdf } from "@/lib/pdf-parser";

function detectDocumentType(text: string): { type: string; category: string; summary: string } {
  const lower = text.toLowerCase();

  if (lower.includes('operating agreement') || lower.includes('articles of organization') || lower.includes('limited liability')) {
    return { type: 'operating_agreement', category: 'legal', summary: 'Operating agreement document' };
  }
  if (lower.includes('lease agreement') || lower.includes('rental agreement') || (lower.includes('tenant') && lower.includes('landlord'))) {
    return { type: 'lease', category: 'legal', summary: 'Lease/rental agreement' };
  }
  if (lower.includes('invoice') || lower.includes('bill to') || lower.includes('amount due') || lower.includes('payment due')) {
    return { type: 'invoice', category: 'financial', summary: 'Invoice/bill document' };
  }
  if (lower.includes('insurance') || lower.includes('policy number') || lower.includes('certificate of insurance')) {
    return { type: 'insurance', category: 'insurance', summary: 'Insurance document' };
  }
  if ((lower.includes('profit') && lower.includes('loss')) || lower.includes('income statement') || lower.includes('balance sheet')) {
    return { type: 'financial', category: 'financial', summary: 'Financial statement' };
  }
  if (lower.includes('tax return') || lower.includes('form 1099') || lower.includes('schedule k-1') || lower.includes('w-9')) {
    return { type: 'tax', category: 'tax', summary: 'Tax document' };
  }
  if (lower.includes('vendor agreement') || lower.includes('service contract') || lower.includes('contractor agreement')) {
    return { type: 'vendor_contract', category: 'legal', summary: 'Vendor/service contract' };
  }
  return { type: 'other', category: 'general', summary: 'Uploaded document' };
}

function enhanceSummary(baseSummary: string, text: string): string {
  const details: string[] = [];

  // Extract all dollar amounts and find the largest (likely the total)
  const amountMatches = text.match(/\$\s*([\d,]+(?:\.\d{2})?)/g);
  if (amountMatches && amountMatches.length > 0) {
    const amounts = amountMatches.map(m => parseFloat(m.replace(/[$,\s]/g, '')));
    const maxAmount = Math.max(...amounts);
    details.push(`Amount: $${maxAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
    if (amounts.length > 1) {
      details.push(`${amounts.length} line items`);
    }
  }

  // Extract dates
  const dateMatches = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/g);
  if (dateMatches && dateMatches.length > 0) {
    details.push(`Date: ${dateMatches[0]}`);
    if (dateMatches.length > 1) {
      details.push(`thru ${dateMatches[dateMatches.length - 1]}`);
    }
  }

  // Extract names (first capitalized multi-word sequence)
  const nameMatch = text.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
  if (nameMatch) {
    details.push(`Name: ${nameMatch[1]}`);
  }

  // Extract addresses
  const addressMatch = text.match(/(\d+\s+[A-Z][a-zA-Z\s]+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Drive|Ln|Lane|Way|Ct|Court)\.?)/i);
  if (addressMatch) {
    details.push(`Address: ${addressMatch[1].trim()}`);
  }

  // Extract policy/account numbers
  const policyMatch = text.match(/(?:policy|account|invoice|reference)\s*(?:#|no|number)?[:\s]*([A-Z0-9\-]{4,})/i);
  if (policyMatch) {
    details.push(`Ref: ${policyMatch[1]}`);
  }

  if (details.length > 0) {
    return `${baseSummary}. ${details.join('; ')}`;
  }
  return baseSummary;
}

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const propertyId = request.nextUrl.searchParams.get("property_id");
    const documentType = request.nextUrl.searchParams.get("document_type");

    let query = `
      SELECT d.id, d.property_id, d.document_type, d.document_category,
             d.filename, d.file_size, d.mime_type, d.parsed_data,
             d.ai_summary, d.uploaded_at,
             p.name as property_name
      FROM uploaded_documents d
      LEFT JOIN properties p ON d.property_id = p.id
    `;
    const conditions: string[] = [];
    const params: string[] = [];

    if (propertyId) {
      conditions.push("d.property_id = ?");
      params.push(propertyId);
    }
    if (documentType) {
      conditions.push("d.document_type = ?");
      params.push(documentType);
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }
    query += " ORDER BY d.uploaded_at DESC";

    const documents = db.prepare(query).all(...params);
    return NextResponse.json(documents);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const formData = await request.formData();

    const file = formData.get("file") as File;
    if (!file) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const propertyId = formData.get("property_id") as string | null;
    const documentType = formData.get("document_type") as string | null;
    const documentCategory = formData.get("document_category") as string | null;

    const buffer = Buffer.from(await file.arrayBuffer());
    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";

    let extractedText = "";
    const shouldAutoDetect = !documentType || documentType === "auto";
    let detected = { type: shouldAutoDetect ? "other" : documentType, category: documentCategory || "general", summary: "Uploaded document" };

    if (isPdf) {
      try {
        extractedText = await extractTextFromPdf(buffer);
        const autoDetected = detectDocumentType(extractedText);
        if (shouldAutoDetect) {
          detected.type = autoDetected.type;
        }
        if (!documentCategory) {
          detected.category = autoDetected.category;
        }
        detected.summary = enhanceSummary(autoDetected.summary, extractedText);
      } catch {
        // PDF parsing failed; continue with defaults
      }
    } else {
      // For non-PDF files, derive type from filename
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!shouldAutoDetect) {
        // keep user-specified type
      } else if (ext === 'csv' || ext === 'xls' || ext === 'xlsx') {
        detected.type = 'financial';
        detected.category = 'financial';
        detected.summary = `Financial spreadsheet: ${file.name}`;
      } else if (ext === 'doc' || ext === 'docx') {
        detected.type = 'legal';
        detected.category = 'legal';
        detected.summary = `Document: ${file.name}`;
      } else if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
        detected.type = 'other';
        detected.category = 'general';
        detected.summary = `Image: ${file.name}`;
      }
    }

    const id = uuidv4();
    const parsedData = JSON.stringify({
      detected_type: detected.type,
      detected_category: detected.category,
      extracted_text_preview: extractedText.substring(0, 1000),
    });

    db.prepare(`
      INSERT INTO uploaded_documents (id, property_id, document_type, document_category, filename, file_data, file_size, mime_type, parsed_data, ai_summary)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      propertyId || null,
      detected.type,
      detected.category,
      file.name,
      buffer,
      buffer.length,
      file.type || "application/octet-stream",
      parsedData,
      detected.summary
    );

    const document = db.prepare(`
      SELECT id, property_id, document_type, document_category, filename, file_size, mime_type,
             parsed_data, ai_summary, uploaded_at
      FROM uploaded_documents WHERE id = ?
    `).get(id);

    return NextResponse.json(document, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
