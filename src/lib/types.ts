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
  created_at: string;
  updated_at: string;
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
