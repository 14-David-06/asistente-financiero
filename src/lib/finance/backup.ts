import type { MovementType } from "./types";

type Numeric = string | number;

export type FinanceBackup = {
  format: "finora-backup";
  version: 1;
  userId: string;
  exportedAt: string;
  data: {
    profile: { id: string; full_name: string | null; currency_code: string };
    accounts: Array<{
      id: string;
      name: string;
      account_type: string;
      institution: string | null;
      currency_code: string;
      opening_balance: Numeric;
      is_archived: boolean;
    }>;
    categories: Array<{
      id: string;
      name: string;
      kind: MovementType;
      color: string;
      icon: string | null;
    }>;
    transactions: Array<{
      id: string;
      account_id: string;
      destination_account_id: string | null;
      category_id: string | null;
      transaction_type: MovementType | "transfer";
      description: string;
      amount: Numeric;
      currency_code: string;
      transaction_date: string;
      notes: string | null;
      recurring_rule_id: string | null;
      recurrence_due_date: string | null;
    }>;
    recurring_transactions: Array<{
      id: string;
      account_id: string;
      category_id: string;
      transaction_type: MovementType;
      description: string;
      amount: Numeric;
      currency_code: string;
      frequency: "weekly" | "monthly" | "yearly";
      start_date: string;
      next_due_date: string;
      notes: string | null;
      is_active: boolean;
    }>;
    budgets: Array<{
      id: string;
      category_id: string;
      name: string;
      amount_limit: Numeric;
      currency_code: string;
      period_type: string;
      period_start: string;
      period_end: string;
    }>;
    savings_goals: Array<{
      id: string;
      name: string;
      description: string | null;
      target_amount: Numeric;
      currency_code: string;
      target_date: string | null;
      status: string;
    }>;
    goal_contributions: Array<{
      id: string;
      goal_id: string;
      amount: Numeric;
      contribution_date: string;
      note: string | null;
    }>;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isCurrency(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function decimal(value: unknown, allowNegative = false): Numeric | null {
  const text = typeof value === "number" ? String(value) : value;
  if (
    typeof text !== "string" ||
    !(allowNegative ? /^-?\d+(?:\.\d{1,2})?$/ : /^\d+(?:\.\d{1,2})?$/).test(text)
  ) {
    return null;
  }
  const number = Number(text);
  if (!Number.isFinite(number) || Math.abs(number) > 999999999999.99) return null;
  if (!allowNegative && number <= 0) return null;
  return text;
}

function nullableText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function rows<T>(
  value: unknown,
  parse: (row: Record<string, unknown>) => T | null,
): T[] | null {
  if (!Array.isArray(value)) return null;
  const result: T[] = [];
  const ids = new Set<string>();

  for (const item of value) {
    if (!isRecord(item) || !isUuid(item.id) || ids.has(item.id)) return null;
    const parsed = parse(item);
    if (!parsed) return null;
    ids.add(item.id);
    result.push(parsed);
  }
  return result;
}

export function parseFinanceBackup(
  value: unknown,
  userId: string,
): { backup: FinanceBackup; error: null } | { backup: null; error: string } {
  if (
    !isRecord(value) ||
    value.format !== "finora-backup" ||
    value.version !== 1 ||
    value.userId !== userId ||
    !isRecord(value.data) ||
    typeof value.exportedAt !== "string" ||
    Number.isNaN(Date.parse(value.exportedAt))
  ) {
    return {
      backup: null,
      error: "El archivo no es un respaldo válido de esta cuenta.",
    };
  }

  const data = value.data;
  const profile =
    isRecord(data.profile) &&
    data.profile.id === userId &&
    nullableText(data.profile.full_name) &&
    isCurrency(data.profile.currency_code)
      ? {
          id: userId,
          full_name: data.profile.full_name,
          currency_code: data.profile.currency_code,
        }
      : null;
  const accounts = rows(data.accounts, (row) => {
    if (
      !isUuid(row.id) ||
      typeof row.name !== "string" ||
      !row.name.trim() ||
      !["cash", "checking", "savings", "credit_card", "investment", "other"].includes(
        String(row.account_type),
      ) ||
      !nullableText(row.institution) ||
      !isCurrency(row.currency_code) ||
      typeof row.is_archived !== "boolean"
    ) {
      return null;
    }
    const openingBalance = decimal(row.opening_balance, true);
    if (openingBalance === null) return null;
    return {
      id: row.id,
      name: row.name,
      account_type: row.account_type as string,
      institution: row.institution,
      currency_code: row.currency_code,
      opening_balance: openingBalance,
      is_archived: row.is_archived,
    };
  });
  const categories = rows(data.categories, (row) => {
    if (
      !isUuid(row.id) ||
      typeof row.name !== "string" ||
      !row.name.trim() ||
      (row.kind !== "income" && row.kind !== "expense") ||
      typeof row.color !== "string" ||
      !/^#[\da-f]{6}$/i.test(row.color) ||
      !nullableText(row.icon)
    ) {
      return null;
    }
    return {
      id: row.id,
      name: row.name,
      kind: row.kind as MovementType,
      color: row.color,
      icon: row.icon,
    };
  });
  const transactions = rows(data.transactions, (row) => {
    if (
      !isUuid(row.id) ||
      !isUuid(row.account_id) ||
      !(row.destination_account_id === null || isUuid(row.destination_account_id)) ||
      !(row.category_id === null || isUuid(row.category_id)) ||
      !["income", "expense", "transfer"].includes(String(row.transaction_type)) ||
      typeof row.description !== "string" ||
      !row.description.trim() ||
      !isCurrency(row.currency_code) ||
      !isDate(row.transaction_date) ||
      !nullableText(row.notes) ||
      !(row.recurring_rule_id === null || row.recurring_rule_id === undefined ||
        isUuid(row.recurring_rule_id)) ||
      !(row.recurrence_due_date === null || row.recurrence_due_date === undefined ||
        isDate(row.recurrence_due_date))
    ) {
      return null;
    }
    const amount = decimal(row.amount);
    if (amount === null) return null;
    return {
      id: row.id,
      account_id: row.account_id,
      destination_account_id: row.destination_account_id,
      category_id: row.category_id,
      transaction_type: row.transaction_type as MovementType | "transfer",
      description: row.description,
      amount,
      currency_code: row.currency_code,
      transaction_date: row.transaction_date,
      notes: row.notes,
      recurring_rule_id: row.recurring_rule_id == null ? null : row.recurring_rule_id,
      recurrence_due_date: row.recurrence_due_date == null ? null : row.recurrence_due_date,
    };
  });
  const recurringTransactions = rows(
    data.recurring_transactions === undefined ? [] : data.recurring_transactions,
    (row) => {
      if (
        !isUuid(row.id) ||
        !isUuid(row.account_id) ||
        !isUuid(row.category_id) ||
        (row.transaction_type !== "income" && row.transaction_type !== "expense") ||
        typeof row.description !== "string" ||
        !row.description.trim() ||
        !isCurrency(row.currency_code) ||
        !["weekly", "monthly", "yearly"].includes(String(row.frequency)) ||
        !isDate(row.start_date) ||
        !isDate(row.next_due_date) ||
        row.next_due_date < row.start_date ||
        !nullableText(row.notes) ||
        typeof row.is_active !== "boolean"
      ) {
        return null;
      }
      const amount = decimal(row.amount);
      if (amount === null) return null;
      return {
        id: row.id,
        account_id: row.account_id,
        category_id: row.category_id,
        transaction_type: row.transaction_type as MovementType,
        description: row.description,
        amount,
        currency_code: row.currency_code,
        frequency: row.frequency as "weekly" | "monthly" | "yearly",
        start_date: row.start_date,
        next_due_date: row.next_due_date,
        notes: row.notes,
        is_active: row.is_active,
      };
    },
  );
  const budgets = rows(data.budgets, (row) => {
    if (
      !isUuid(row.id) ||
      !isUuid(row.category_id) ||
      typeof row.name !== "string" ||
      !row.name.trim() ||
      !isCurrency(row.currency_code) ||
      !["weekly", "monthly", "quarterly", "yearly", "custom"].includes(
        String(row.period_type),
      ) ||
      !isDate(row.period_start) ||
      !isDate(row.period_end) ||
      row.period_start > row.period_end
    ) {
      return null;
    }
    const amountLimit = decimal(row.amount_limit);
    if (amountLimit === null) return null;
    return {
      id: row.id,
      category_id: row.category_id,
      name: row.name,
      amount_limit: amountLimit,
      currency_code: row.currency_code,
      period_type: row.period_type as string,
      period_start: row.period_start,
      period_end: row.period_end,
    };
  });
  const savingsGoals = rows(data.savings_goals, (row) => {
    if (
      !isUuid(row.id) ||
      typeof row.name !== "string" ||
      !row.name.trim() ||
      !nullableText(row.description) ||
      !isCurrency(row.currency_code) ||
      !(row.target_date === null || isDate(row.target_date)) ||
      !["active", "paused", "completed", "archived"].includes(String(row.status))
    ) {
      return null;
    }
    const targetAmount = decimal(row.target_amount);
    if (targetAmount === null) return null;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      target_amount: targetAmount,
      currency_code: row.currency_code,
      target_date: row.target_date,
      status: row.status as string,
    };
  });
  const goalContributions = rows(data.goal_contributions, (row) => {
    if (
      !isUuid(row.id) ||
      !isUuid(row.goal_id) ||
      !isDate(row.contribution_date) ||
      !nullableText(row.note)
    ) {
      return null;
    }
    const amount = decimal(row.amount);
    if (amount === null) return null;
    return {
      id: row.id,
      goal_id: row.goal_id,
      amount,
      contribution_date: row.contribution_date,
      note: row.note,
    };
  });

  if (
    !profile ||
    !accounts ||
    !categories ||
    !transactions ||
    !recurringTransactions ||
    !budgets ||
    !savingsGoals ||
    !goalContributions
  ) {
    return {
      backup: null,
      error: "El respaldo está incompleto o contiene datos con formato inválido.",
    };
  }

  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const goalIds = new Set(savingsGoals.map((goal) => goal.id));
  const recurringById = new Map(
    recurringTransactions.map((rule) => [rule.id, rule]),
  );
  const categoryKeys = new Set(
    categories.map((category) => `${category.kind}:${category.name}`),
  );
  const budgetKeys = new Set(
    budgets.map((budget) => `${budget.category_id}:${budget.period_start}`),
  );
  const hasInvalidTransaction = transactions.some((transaction) => {
    const account = accountById.get(transaction.account_id);
    const category = transaction.category_id
      ? categoryById.get(transaction.category_id)
      : null;
    return (
      !account ||
      account.currency_code !== transaction.currency_code ||
      (transaction.recurring_rule_id !== null &&
        (!recurringById.has(transaction.recurring_rule_id) ||
          transaction.recurrence_due_date === null)) ||
      (transaction.transaction_type === "transfer"
        ? !transaction.destination_account_id ||
          transaction.destination_account_id === transaction.account_id ||
          transaction.category_id !== null ||
          accountById.get(transaction.destination_account_id)?.currency_code !==
            transaction.currency_code
        : transaction.destination_account_id !== null ||
          (transaction.category_id !== null &&
            category?.kind !== transaction.transaction_type))
    );
  });
  const hasInvalidRecurringTransaction = recurringTransactions.some((rule) => {
    const account = accountById.get(rule.account_id);
    const category = categoryById.get(rule.category_id);
    return (
      !account ||
      account.currency_code !== rule.currency_code ||
      category?.kind !== rule.transaction_type
    );
  });
  const hasInvalidRelations =
    hasInvalidTransaction ||
    hasInvalidRecurringTransaction ||
    categoryKeys.size !== categories.length ||
    budgetKeys.size !== budgets.length ||
    budgets.some((budget) => categoryById.get(budget.category_id)?.kind !== "expense") ||
    goalContributions.some((contribution) => !goalIds.has(contribution.goal_id));

  if (hasInvalidRelations) {
    return {
      backup: null,
      error: "El respaldo contiene movimientos o relaciones que no son válidos.",
    };
  }

  return {
    backup: {
      format: "finora-backup",
      version: 1,
      userId,
      exportedAt: value.exportedAt,
      data: {
        profile,
        accounts,
        categories,
        transactions,
        recurring_transactions: recurringTransactions,
        budgets,
        savings_goals: savingsGoals,
        goal_contributions: goalContributions,
      },
    },
    error: null,
  };
}
