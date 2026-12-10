export interface Property {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  property_type: string;
  units: number;
  purchase_price: number | null;
  purchase_date: string | null;
  square_footage: number | null;
  year_built: number | null;
  notes: string | null;
  usage: PropertyUsage;
  ownership_percentage: number;
  entity_name: string | null;
  annual_property_tax: number | null;
  next_tax_due_date: string | null;
  hoa_monthly: number | null;
  created_at: string;
  updated_at: string;
}

export type PropertyUsage = "investment" | "primary_residence" | "second_home" | "land_hold";

export const PROPERTY_USAGE_LABELS: Record<PropertyUsage, string> = {
  investment: "Investment / rental",
  primary_residence: "Primary residence",
  second_home: "Second home",
  land_hold: "Land hold",
};

export interface Loan {
  id: string;
  property_id: string;
  lender: string;
  loan_type: string;
  original_amount: number | null;
  current_balance: number;
  balance_as_of: string;
  interest_rate: number | null;
  rate_type: "fixed" | "adjustable" | "interest_only";
  rate_adjust_date: string | null;
  monthly_payment: number | null;
  origination_date: string | null;
  maturity_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Valuation {
  id: string;
  property_id: string;
  value: number;
  as_of: string;
  source: string;
  notes: string | null;
  created_at: string;
}

export interface Lease {
  id: string;
  property_id: string;
  tenant_name: string;
  unit_number: string | null;
  monthly_rent: number;
  security_deposit: number | null;
  lease_start: string;
  lease_end: string;
  rent_due_day: number;
  status: string;
  escalation_rate: number;
  notes: string | null;
  original_filename: string | null;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  property_id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
  recurring: number;
  recurring_frequency: string | null;
  vendor: string | null;
  due_date: string | null;
  paid: number;
  original_filename: string | null;
  created_at: string;
  updated_at: string;
}

export interface InsuranceCertificate {
  id: string;
  property_id: string;
  provider: string;
  policy_number: string;
  coverage_type: string;
  coverage_amount: number | null;
  premium: number | null;
  effective_date: string;
  expiration_date: string;
  status: string;
  insured_name: string | null;
  original_filename: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Vendor {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  category: string;
  notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Investor {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  investor_type: string;
  tax_id: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface PropertyInvestor {
  id: string;
  property_id: string;
  investor_id: string;
  ownership_percentage: number;
  investment_amount: number | null;
  investment_date: string | null;
  role: string;
  distribution_preference: string;
  notes: string | null;
  created_at: string;
  investor_name?: string;
  property_name?: string;
}

export interface OperatingAgreement {
  id: string;
  property_id: string;
  filename: string;
  entity_name: string | null;
  entity_type: string | null;
  formation_date: string | null;
  formation_state: string | null;
  managing_member: string | null;
  parsed_data: string | null;
  notes: string | null;
  uploaded_at: string;
  property_name?: string;
}

export interface UploadedDocument {
  id: string;
  property_id: string | null;
  document_type: string;
  document_category: string | null;
  filename: string;
  file_size: number | null;
  mime_type: string | null;
  parsed_data: string | null;
  ai_summary: string | null;
  uploaded_at: string;
  property_name?: string;
}

export interface FinancialTransaction {
  id: string;
  property_id: string;
  type: string;
  category: string | null;
  description: string | null;
  amount: number;
  date: string;
  investor_id: string | null;
  vendor_id: string | null;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
  property_name?: string;
  investor_name?: string;
  vendor_name?: string;
}

export interface Document {
  id: string;
  property_id: string;
  document_type: string;
  filename: string;
  file_path: string;
  file_data: Buffer | null;
  file_size: number | null;
  mime_type: string | null;
  category: string;
  description: string | null;
  ai_extracted_data: string | null;
  investor_id: string | null;
  vendor_id: string | null;
  operating_agreement_id: string | null;
  uploaded_at: string;
}

export interface FinancialReport {
  property_id: string;
  property_name: string;
  total_income: number;
  total_expenses: number;
  noi: number;
  expense_breakdown: Record<string, number>;
  monthly_data: Array<{
    month: string;
    income: number;
    expenses: number;
    net: number;
  }>;
}

export interface CashFlowEntry {
  month: string;
  total_income: number;
  total_expenses: number;
  net_cash_flow: number;
}

export interface InvestmentMetrics {
  total_income: number;
  total_expenses: number;
  noi: number;
  cap_rate: number | null;
  cash_on_cash: number | null;
  monthly_cash_flow: number;
  occupancy_rate: number;
  expense_ratio: number;
}

export interface DashboardData {
  upcoming_lease_expirations: (Lease & { property_name: string })[];
  upcoming_bills: (Expense & { property_name: string })[];
  insurance_alerts: (InsuranceCertificate & { property_name: string })[];
  total_properties: number;
  total_units: number;
  total_monthly_income: number;
  total_monthly_expenses: number;
  occupancy_rate: number;
}
