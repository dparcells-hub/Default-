import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "property-mgmt.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initializeSchema(db);
  }
  return db;
}

function initializeSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      zip TEXT NOT NULL,
      property_type TEXT NOT NULL DEFAULT 'residential',
      units INTEGER NOT NULL DEFAULT 1,
      purchase_price REAL,
      purchase_date TEXT,
      square_footage REAL,
      year_built INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leases (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      tenant_name TEXT NOT NULL,
      unit_number TEXT,
      monthly_rent REAL NOT NULL,
      security_deposit REAL,
      lease_start TEXT NOT NULL,
      lease_end TEXT NOT NULL,
      rent_due_day INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      escalation_rate REAL DEFAULT 0,
      notes TEXT,
      original_filename TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      recurring INTEGER NOT NULL DEFAULT 0,
      recurring_frequency TEXT,
      vendor TEXT,
      due_date TEXT,
      paid INTEGER NOT NULL DEFAULT 0,
      original_filename TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS insurance_certificates (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      policy_number TEXT NOT NULL,
      coverage_type TEXT NOT NULL,
      coverage_amount REAL,
      premium REAL,
      effective_date TEXT NOT NULL,
      expiration_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      insured_name TEXT,
      original_filename TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      document_type TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact_name TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      zip TEXT,
      category TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS investors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      company TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      zip TEXT,
      investor_type TEXT NOT NULL DEFAULT 'individual',
      tax_id TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_investors (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      investor_id TEXT NOT NULL,
      ownership_percentage REAL NOT NULL DEFAULT 0,
      investment_amount REAL,
      investment_date TEXT,
      role TEXT DEFAULT 'member',
      distribution_preference TEXT DEFAULT 'pro_rata',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(property_id, investor_id),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (investor_id) REFERENCES investors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS operating_agreements (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_data BLOB,
      entity_name TEXT,
      entity_type TEXT,
      formation_date TEXT,
      formation_state TEXT,
      managing_member TEXT,
      parsed_data TEXT,
      notes TEXT,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS uploaded_documents (
      id TEXT PRIMARY KEY,
      property_id TEXT,
      document_type TEXT NOT NULL,
      document_category TEXT,
      filename TEXT NOT NULL,
      file_data BLOB,
      file_size INTEGER,
      mime_type TEXT,
      parsed_data TEXT,
      ai_summary TEXT,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS financial_transactions (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      type TEXT NOT NULL,
      category TEXT,
      description TEXT,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      investor_id TEXT,
      vendor_id TEXT,
      reference_number TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (investor_id) REFERENCES investors(id) ON DELETE SET NULL,
      FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS loans (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      lender TEXT NOT NULL,
      loan_type TEXT NOT NULL DEFAULT 'mortgage',
      original_amount REAL,
      current_balance REAL NOT NULL DEFAULT 0,
      balance_as_of TEXT NOT NULL,
      interest_rate REAL,
      rate_type TEXT NOT NULL DEFAULT 'fixed',
      rate_adjust_date TEXT,
      monthly_payment REAL,
      origination_date TEXT,
      maturity_date TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS valuations (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      value REAL NOT NULL,
      as_of TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'estimate',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_loans_property ON loans(property_id);
    CREATE INDEX IF NOT EXISTS idx_valuations_property ON valuations(property_id, as_of);
  `);

  runSafeMigrations(db);
}

function runSafeMigrations(db: Database.Database) {
  const migrations = [
    "ALTER TABLE documents ADD COLUMN file_data BLOB",
    "ALTER TABLE documents ADD COLUMN file_size INTEGER",
    "ALTER TABLE documents ADD COLUMN mime_type TEXT",
    "ALTER TABLE documents ADD COLUMN category TEXT DEFAULT 'other'",
    "ALTER TABLE documents ADD COLUMN description TEXT",
    "ALTER TABLE documents ADD COLUMN ai_extracted_data TEXT",
    "ALTER TABLE documents ADD COLUMN investor_id TEXT REFERENCES investors(id)",
    "ALTER TABLE documents ADD COLUMN vendor_id TEXT REFERENCES vendors(id)",
    "ALTER TABLE documents ADD COLUMN operating_agreement_id TEXT REFERENCES operating_agreements(id)",
    "ALTER TABLE investor_properties ADD COLUMN investment_date TEXT",
    "ALTER TABLE investor_properties ADD COLUMN distribution_preference TEXT DEFAULT 'check'",
    // Portfolio tracking fields
    "ALTER TABLE properties ADD COLUMN usage TEXT NOT NULL DEFAULT 'investment'",
    "ALTER TABLE properties ADD COLUMN ownership_percentage REAL NOT NULL DEFAULT 100",
    "ALTER TABLE properties ADD COLUMN entity_name TEXT",
    "ALTER TABLE properties ADD COLUMN annual_property_tax REAL",
    "ALTER TABLE properties ADD COLUMN next_tax_due_date TEXT",
    "ALTER TABLE properties ADD COLUMN hoa_monthly REAL",
  ];
  for (const sql of migrations) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }
}
