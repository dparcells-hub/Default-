import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { extractTextFromPdf } from "@/lib/pdf-parser";

interface ParsedMember {
  name: string;
  ownership_percentage: number;
  role: string;
}

interface ParsedAgreement {
  entity_name: string | null;
  entity_type: string;
  formation_date: string | null;
  formation_state: string | null;
  managing_member: string | null;
  members: ParsedMember[];
  capital_contributions: string[];
  distribution_terms: string;
}

function parseOperatingAgreement(text: string): ParsedAgreement {
  const result: ParsedAgreement = {
    entity_name: null,
    entity_type: 'LLC',
    formation_date: null,
    formation_state: null,
    managing_member: null,
    members: [],
    capital_contributions: [],
    distribution_terms: '',
  };

  // Extract entity name
  const entityPatterns = [
    /(?:name|entity|company)[:\s]+([A-Z][A-Za-z\s,]+(?:LLC|L\.L\.C\.|LP|L\.P\.|Inc\.|Corp\.))/i,
    /([A-Z][A-Za-z\s,]+(?:LLC|L\.L\.C\.|LP|L\.P\.|Inc\.|Corp\.))/,
  ];
  for (const pattern of entityPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.entity_name = match[1].trim();
      break;
    }
  }

  // Determine entity type from entity name or text
  const lower = text.toLowerCase();
  if (lower.includes('limited partnership') || (result.entity_name && /L\.?P\.?$/i.test(result.entity_name))) {
    result.entity_type = 'LP';
  } else if (lower.includes('corporation') || lower.includes('incorporated') || (result.entity_name && /(?:Inc\.|Corp\.)$/i.test(result.entity_name))) {
    result.entity_type = 'Corporation';
  } else if (lower.includes('trust')) {
    result.entity_type = 'Trust';
  } else {
    result.entity_type = 'LLC';
  }

  // Extract members/partners with ownership percentages
  const memberPatterns = [
    /(?:member|partner)[:\s]+([A-Z][a-zA-Z\s]+?)[,\s]+(\d+(?:\.\d+)?)\s*%/gi,
    /([A-Z][a-zA-Z\s]+?)[,\s]+(?:owning|holding|with)\s+(\d+(?:\.\d+)?)\s*%/gi,
  ];
  const seenNames = new Set<string>();
  for (const pattern of memberPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const name = match[1].trim();
      if (!seenNames.has(name)) {
        seenNames.add(name);
        result.members.push({
          name,
          ownership_percentage: parseFloat(match[2]),
          role: 'Member',
        });
      }
    }
  }

  // Extract managing member
  const managingPatterns = [
    /(?:managing\s+member|manager|general\s+partner)[:\s]+([A-Z][a-zA-Z\s]+?)(?:[,.\n]|$)/i,
  ];
  for (const pattern of managingPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.managing_member = match[1].trim();
      // Update role for matching member
      for (const member of result.members) {
        if (member.name === result.managing_member) {
          member.role = 'Managing Member';
        }
      }
      break;
    }
  }

  // Extract formation state
  const statePatterns = [
    /(?:organized|formed|established)\s+(?:in|under)\s+(?:the\s+(?:state|laws)\s+of\s+)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/i,
  ];
  for (const pattern of statePatterns) {
    const match = text.match(pattern);
    if (match) {
      result.formation_state = match[1].trim();
      break;
    }
  }

  // Extract formation date
  const datePatterns = [
    /(?:formed|organized|established|effective)\s+(?:on|as of)\s+(\w+\s+\d{1,2},?\s+\d{4})/i,
    /(?:formation|effective)\s+date[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
  ];
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      const d = new Date(match[1]);
      if (!isNaN(d.getTime())) {
        result.formation_date = d.toISOString().split("T")[0];
      } else {
        result.formation_date = match[1].trim();
      }
      break;
    }
  }

  // Extract distribution terms
  const distributionPatterns = [
    /(?:distribution|profit|loss)s?\s*(?:shall\s+be|are|will\s+be)\s+(.+?)(?:\.\s|\n)/im,
  ];
  for (const pattern of distributionPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.distribution_terms = match[1].trim();
      break;
    }
  }

  // Extract capital contributions
  const capitalPattern = /(?:capital\s+contribution)[s]?\s*(?:of|:)\s*\$?([\d,]+(?:\.\d{2})?)/gi;
  let capitalMatch;
  while ((capitalMatch = capitalPattern.exec(text)) !== null) {
    result.capital_contributions.push(`$${capitalMatch[1]}`);
  }

  return result;
}

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const propertyId = request.nextUrl.searchParams.get("property_id");

    let query = `
      SELECT oa.id, oa.property_id, oa.filename, oa.entity_name, oa.entity_type,
             oa.formation_date, oa.formation_state, oa.managing_member,
             oa.parsed_data, oa.notes, oa.uploaded_at,
             p.name as property_name
      FROM operating_agreements oa
      LEFT JOIN properties p ON oa.property_id = p.id
    `;
    const params: string[] = [];

    if (propertyId) {
      query += " WHERE oa.property_id = ?";
      params.push(propertyId);
    }
    query += " ORDER BY oa.uploaded_at DESC";

    const agreements = db.prepare(query).all(...params);
    return NextResponse.json(agreements);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const formData = await request.formData();

    const file = formData.get("file") as File;
    const propertyId = formData.get("property_id") as string;

    if (!file || !propertyId) {
      return NextResponse.json({ error: "File and property_id are required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let extractedText = "";
    let parsed: ParsedAgreement = {
      entity_name: null,
      entity_type: 'LLC',
      formation_date: null,
      formation_state: null,
      managing_member: null,
      members: [],
      capital_contributions: [],
      distribution_terms: '',
    };

    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    if (isPdf) {
      try {
        extractedText = await extractTextFromPdf(buffer);
        parsed = parseOperatingAgreement(extractedText);
      } catch {
        // PDF parsing failed; continue with defaults
      }
    }

    const id = uuidv4();
    const parsedData = JSON.stringify({
      members: parsed.members,
      capital_contributions: parsed.capital_contributions,
      distribution_terms: parsed.distribution_terms,
    });

    db.prepare(`
      INSERT INTO operating_agreements (id, property_id, filename, file_data, entity_name, entity_type, formation_date, formation_state, managing_member, parsed_data, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      propertyId,
      file.name,
      buffer,
      parsed.entity_name || null,
      parsed.entity_type,
      parsed.formation_date || null,
      parsed.formation_state || null,
      parsed.managing_member || null,
      parsedData,
      null
    );

    // Auto-create investor records and property_investor relationships
    if (parsed.members.length > 0) {
      for (const member of parsed.members) {
        // Check if investor already exists by name
        let investor = db.prepare("SELECT id FROM investors WHERE name = ?").get(member.name) as any;

        if (!investor) {
          const investorId = uuidv4();
          db.prepare(`
            INSERT INTO investors (id, name)
            VALUES (?, ?)
          `).run(investorId, member.name);
          investor = { id: investorId };
        }

        // Check if property_investor relationship already exists
        const existing = db.prepare(
          "SELECT id FROM property_investors WHERE investor_id = ? AND property_id = ?"
        ).get(investor.id, propertyId);

        if (!existing) {
          const piId = uuidv4();
          db.prepare(`
            INSERT INTO property_investors (id, property_id, investor_id, ownership_percentage, role)
            VALUES (?, ?, ?, ?, ?)
          `).run(
            piId,
            propertyId,
            investor.id,
            member.ownership_percentage,
            member.role.toLowerCase().replace(/\s+/g, '_')
          );
        }
      }
    }

    const agreement = db.prepare(`
      SELECT oa.id, oa.property_id, oa.filename, oa.entity_name, oa.entity_type,
             oa.formation_date, oa.formation_state, oa.managing_member,
             oa.parsed_data, oa.notes, oa.uploaded_at,
             p.name as property_name
      FROM operating_agreements oa
      LEFT JOIN properties p ON oa.property_id = p.id
      WHERE oa.id = ?
    `).get(id);

    return NextResponse.json(agreement, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
