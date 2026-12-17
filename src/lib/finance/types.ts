export type MovementType = "income" | "expense";
export type FinanceTransactionType = MovementType | "transfer";

export type FinanceAccount = {
  id: string;
  name: string;
  currency_code: string;
  opening_balance?: number | string;
};

export type FinanceCategory = {
  id: string;
  name: string;
  kind: MovementType;
  color: string;
};

export type FinanceTransaction = {
  id: string;
  account_id: string;
  destination_account_id?: string | null;
  category_id: string | null;
  transaction_type: FinanceTransactionType;
  description: string;
  amount: number | string;
  currency_code: string;
  transaction_date: string;
  notes: string | null;
  recurring_rule_id?: string | null;
  recurrence_due_date?: string | null;
};
