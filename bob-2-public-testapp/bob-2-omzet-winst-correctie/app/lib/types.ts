export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  business_name: string | null;
  legal_form: string | null;
  vat_number: string | null;
  kvk_number: string | null;
  iban: string | null;
  payment_term: number | null;
};

export type Receipt = {
  id: string;
  user_id: string;
  date: string;
  supplier: string;
  amount: number;
  vat: number;
  category: string;
  file_path: string | null;
  file_name: string | null;
  checked: boolean;
  created_at: string;
};

export type Invoice = {
  id: string;
  user_id: string;
  client: string;
  email: string | null;
  description: string;
  amount: number;
  vat_rate: number;
  customer_type: string;
  status: string;
  sent: boolean;
  source: string;
  file_path: string | null;
  file_name: string | null;
  checked: boolean;
  created_at: string;
};

export type Totals = {
  revenue: number;
  netRevenue: number;
  outputVat: number;
  costs: number;
  inputVat: number;
  profitBeforeTax: number;
  profitAfterTax: number;
  profit: number;
  vatDue: number;
  ibReserve: number;
  taxPot: number;
};
