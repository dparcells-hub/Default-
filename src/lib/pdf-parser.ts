export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  // Dynamic import to avoid pdf-parse trying to read a test file at module load time
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdf = require("pdf-parse/lib/pdf-parse.js");
  const data = await pdf(buffer);
  return data.text;
}

export function parseLeaseFromText(text: string): Partial<ParsedLease> {
  const result: Partial<ParsedLease> = {};

  // Try to extract tenant name
  const tenantPatterns = [
    /(?:tenant|lessee|renter)[:\s]+([A-Z][a-zA-Z\s]+)/i,
    /(?:between|and)\s+([A-Z][a-zA-Z\s]+?)(?:\s*\(|,|\s+hereinafter)/i,
  ];
  for (const pattern of tenantPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.tenant_name = match[1].trim();
      break;
    }
  }

  // Try to extract monthly rent
  const rentPatterns = [
    /(?:monthly\s+rent|rent\s+amount|monthly\s+payment)[:\s]*\$?([\d,]+(?:\.\d{2})?)/i,
    /\$\s*([\d,]+(?:\.\d{2})?)\s*(?:per\s+month|\/\s*month|monthly)/i,
  ];
  for (const pattern of rentPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.monthly_rent = parseFloat(match[1].replace(/,/g, ""));
      break;
    }
  }

  // Try to extract security deposit
  const depositPatterns = [
    /(?:security\s+deposit|deposit)[:\s]*\$?([\d,]+(?:\.\d{2})?)/i,
  ];
  for (const pattern of depositPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.security_deposit = parseFloat(match[1].replace(/,/g, ""));
      break;
    }
  }

  // Try to extract dates
  const datePattern = /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/g;
  const dates: string[] = [];
  let dateMatch;
  while ((dateMatch = datePattern.exec(text)) !== null) {
    const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
    dates.push(`${year}-${dateMatch[1].padStart(2, "0")}-${dateMatch[2].padStart(2, "0")}`);
  }

  // Also try written date formats
  const writtenDatePattern = /(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/gi;
  let writtenMatch;
  while ((writtenMatch = writtenDatePattern.exec(text)) !== null) {
    const d = new Date(writtenMatch[0]);
    if (!isNaN(d.getTime())) {
      dates.push(d.toISOString().split("T")[0]);
    }
  }

  if (dates.length >= 2) {
    dates.sort();
    result.lease_start = dates[0];
    result.lease_end = dates[dates.length - 1];
  } else if (dates.length === 1) {
    result.lease_start = dates[0];
  }

  // Try to extract unit number
  const unitPatterns = [
    /(?:unit|apt|apartment|suite)[:\s#]*(\w+)/i,
  ];
  for (const pattern of unitPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.unit_number = match[1].trim();
      break;
    }
  }

  return result;
}

export function parseExpenseFromText(text: string): Partial<ParsedExpense> {
  const result: Partial<ParsedExpense> = {};

  // Try to extract amount
  const amountPatterns = [
    /(?:total|amount\s+due|balance\s+due|grand\s+total)[:\s]*\$?([\d,]+(?:\.\d{2})?)/i,
    /\$\s*([\d,]+(?:\.\d{2}))/,
  ];
  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.amount = parseFloat(match[1].replace(/,/g, ""));
      break;
    }
  }

  // Try to extract vendor
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length > 0) {
    result.vendor = lines[0].trim().substring(0, 100);
  }

  // Try to extract date
  const datePattern = /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/;
  const dateMatch = text.match(datePattern);
  if (dateMatch) {
    const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
    result.date = `${year}-${dateMatch[1].padStart(2, "0")}-${dateMatch[2].padStart(2, "0")}`;
  }

  // Try to categorize
  const categoryKeywords: Record<string, string[]> = {
    mortgage: ["mortgage", "loan", "principal", "interest"],
    insurance: ["insurance", "premium", "policy"],
    tax: ["tax", "property tax", "assessment"],
    utilities: ["electric", "gas", "water", "sewer", "utility", "utilities"],
    maintenance: ["repair", "maintenance", "plumbing", "hvac", "electrical"],
    management: ["management", "property management"],
    landscaping: ["landscaping", "lawn", "garden"],
    legal: ["legal", "attorney", "lawyer"],
    hoa: ["hoa", "association", "condo fee"],
  };

  const lowerText = text.toLowerCase();
  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some((kw) => lowerText.includes(kw))) {
      result.category = category;
      break;
    }
  }

  // Try to extract description
  const descPatterns = [
    /(?:description|memo|for|re)[:\s]+(.+)/i,
    /(?:invoice|bill)\s+(?:for\s+)?(.+)/i,
  ];
  for (const pattern of descPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.description = match[1].trim().substring(0, 200);
      break;
    }
  }

  return result;
}

export function parseInsuranceFromText(text: string): Partial<ParsedInsurance> {
  const result: Partial<ParsedInsurance> = {};

  // Provider
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length > 0) {
    result.provider = lines[0].trim().substring(0, 100);
  }

  // Policy number
  const policyPatterns = [
    /(?:policy\s*(?:number|no|#)?)[:\s]*([A-Z0-9\-]+)/i,
  ];
  for (const pattern of policyPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.policy_number = match[1].trim();
      break;
    }
  }

  // Coverage amount
  const coveragePatterns = [
    /(?:coverage|limit|amount)[:\s]*\$?([\d,]+(?:\.\d{2})?)/i,
  ];
  for (const pattern of coveragePatterns) {
    const match = text.match(pattern);
    if (match) {
      result.coverage_amount = parseFloat(match[1].replace(/,/g, ""));
      break;
    }
  }

  // Premium
  const premiumPatterns = [
    /(?:premium|annual\s+premium)[:\s]*\$?([\d,]+(?:\.\d{2})?)/i,
  ];
  for (const pattern of premiumPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.premium = parseFloat(match[1].replace(/,/g, ""));
      break;
    }
  }

  // Dates
  const datePattern = /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/g;
  const dates: string[] = [];
  let dateMatch;
  while ((dateMatch = datePattern.exec(text)) !== null) {
    const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
    dates.push(`${year}-${dateMatch[1].padStart(2, "0")}-${dateMatch[2].padStart(2, "0")}`);
  }
  if (dates.length >= 2) {
    dates.sort();
    result.effective_date = dates[0];
    result.expiration_date = dates[dates.length - 1];
  }

  // Coverage type
  const coverageTypes: Record<string, string[]> = {
    "general_liability": ["general liability", "gl"],
    "property": ["property", "dwelling", "building"],
    "flood": ["flood"],
    "earthquake": ["earthquake"],
    "umbrella": ["umbrella", "excess"],
    "workers_comp": ["workers compensation", "workers comp"],
    "landlord": ["landlord", "rental property"],
  };

  const lowerText = text.toLowerCase();
  for (const [type, keywords] of Object.entries(coverageTypes)) {
    if (keywords.some((kw) => lowerText.includes(kw))) {
      result.coverage_type = type;
      break;
    }
  }

  return result;
}

export interface ParsedLease {
  tenant_name: string;
  unit_number: string;
  monthly_rent: number;
  security_deposit: number;
  lease_start: string;
  lease_end: string;
}

export interface ParsedExpense {
  category: string;
  description: string;
  amount: number;
  date: string;
  vendor: string;
}

export interface ParsedInsurance {
  provider: string;
  policy_number: string;
  coverage_type: string;
  coverage_amount: number;
  premium: number;
  effective_date: string;
  expiration_date: string;
}
