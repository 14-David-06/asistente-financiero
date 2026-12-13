export type MovementType = "income" | "expense";

export type FinanceAccount = {
  id: string;
  name: string;
  currency_code: string;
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
  category_id: string | null;
  transaction_type: MovementType;
  description: string;
  amount: number | string;
  currency_code: string;
  transaction_date: string;
  notes: string | null;
};
