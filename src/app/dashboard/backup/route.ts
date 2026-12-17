import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseFinanceBackup, type FinanceBackup } from "@/lib/finance/backup";

const MAX_BACKUP_SIZE = 10 * 1024 * 1024;
const PAGE_SIZE = 500;

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error && error.name !== "AuthSessionMissingError") {
    return { supabase, user: null, error: "No se pudo verificar la sesión." };
  }
  if (!user) return { supabase, user: null, error: "Inicia sesión para continuar." };
  return { supabase, user, error: null };
}

async function fetchAll<T>(
  load: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: { code?: string; message: string } | null;
  }>,
) {
  const result: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await load(from, from + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    result.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return { data: result, error: null };
}

function isMissingRecurringTable(error: { code?: string; message: string } | null) {
  return error?.code === "PGRST205" && error.message.includes("recurring_transactions");
}

export async function GET() {
  const { supabase, user, error } = await getAuthenticatedUser();
  if (!user) return Response.json({ error }, { status: 401 });

  const [
    { data: profile, error: profileError },
    accounts,
    categories,
    transactions,
    recurringTransactions,
    budgets,
    savingsGoals,
    goalContributions,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id,full_name,currency_code")
      .eq("id", user.id)
      .maybeSingle(),
    fetchAll((from, to) =>
      supabase.from("accounts").select("*").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("categories").select("*").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("transactions").select("*").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("recurring_transactions").select("*").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("budgets").select("*").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("savings_goals").select("*").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("goal_contributions").select("*").order("id").range(from, to),
    ),
  ]);
  const recurringMigrationMissing = isMissingRecurringTable(recurringTransactions.error);
  const recurringRows = recurringMigrationMissing
    ? []
    : recurringTransactions.data;
  const errors = [
    profileError?.message,
    accounts.error?.message,
    categories.error?.message,
    transactions.error?.message,
    recurringMigrationMissing ? null : recurringTransactions.error?.message,
    budgets.error?.message,
    savingsGoals.error?.message,
    goalContributions.error?.message,
  ].filter((message): message is string => Boolean(message));

  if (errors.length || !profile || !accounts.data || !categories.data ||
    !transactions.data || !recurringRows || !budgets.data || !savingsGoals.data ||
    !goalContributions.data) {
    console.error("No se pudo crear el respaldo financiero.", errors);
    return Response.json(
      { error: "No se pudo crear el respaldo. Inténtalo de nuevo más tarde." },
      { status: 500 },
    );
  }

  const backup: FinanceBackup = {
    format: "finora-backup",
    version: 1,
    userId: user.id,
    exportedAt: new Date().toISOString(),
    data: {
      profile,
      accounts: accounts.data,
      categories: categories.data,
      transactions: transactions.data,
      recurring_transactions: recurringRows,
      budgets: budgets.data,
      savings_goals: savingsGoals.data,
      goal_contributions: goalContributions.data,
    },
  };
  const date = new Date().toISOString().slice(0, 10);

  return new Response(JSON.stringify(backup), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="finora-respaldo-${date}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "La solicitud no es válida." }, { status: 403 });
  }

  const { supabase, user, error } = await getAuthenticatedUser();
  if (!user) return Response.json({ error }, { status: 401 });
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ error: "Envía un archivo de respaldo JSON válido." }, { status: 415 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (contentLength > MAX_BACKUP_SIZE) {
    return Response.json({ error: "El archivo supera el límite de 10 MB." }, { status: 413 });
  }

  const content = await request.text();
  if (new TextEncoder().encode(content).byteLength > MAX_BACKUP_SIZE) {
    return Response.json({ error: "El archivo supera el límite de 10 MB." }, { status: 413 });
  }

  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    return Response.json({ error: "El archivo no contiene JSON válido." }, { status: 400 });
  }

  const { backup, error: validationError } = parseFinanceBackup(value, user.id);
  if (!backup) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  const { data } = backup;
  const [
    { data: profiles, error: profilesError },
    accounts,
    categories,
    transactions,
    recurringTransactions,
    budgets,
    savingsGoals,
    goalContributions,
  ] = await Promise.all([
    supabase.from("profiles").select("id").eq("id", user.id),
    fetchAll((from, to) =>
      supabase
        .from("accounts")
        .select("id,name,account_type,currency_code")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("categories").select("id,name,kind").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("transactions").select("id").order("id").range(from, to),
    ),
    data.recurring_transactions.length === 0
      ? Promise.resolve({ data: [], error: null })
      : fetchAll((from, to) =>
          supabase.from("recurring_transactions").select("id").order("id").range(from, to),
        ),
    fetchAll((from, to) =>
      supabase
        .from("budgets")
        .select("id,category_id,period_start")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("savings_goals").select("id").order("id").range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from("goal_contributions").select("id").order("id").range(from, to),
    ),
  ]);
  const lookupErrors = [
    profilesError?.message,
    accounts.error?.message,
    categories.error?.message,
    transactions.error?.message,
    recurringTransactions.error?.message,
    budgets.error?.message,
    savingsGoals.error?.message,
    goalContributions.error?.message,
  ].filter((message): message is string => Boolean(message));

  if (
    data.recurring_transactions.length > 0 &&
    isMissingRecurringTable(recurringTransactions.error)
  ) {
    return Response.json(
      {
        error:
          "Aplica primero la migración 20261213000000_financial_planning_and_recurring_transactions.sql en Supabase para restaurar las recurrencias.",
      },
      { status: 409 },
    );
  }

  if (
    lookupErrors.length ||
    !profiles ||
    !accounts.data ||
    !categories.data ||
    !transactions.data ||
    !recurringTransactions.data ||
    !budgets.data ||
    !savingsGoals.data ||
    !goalContributions.data
  ) {
    console.error("No se pudieron verificar los datos antes de restaurar.", lookupErrors);
    return Response.json(
      { error: "No se pudo verificar tu información antes de restaurar." },
      { status: 500 },
    );
  }

  const existingAccountIds = new Set(accounts.data.map((account) => account.id));
  const existingCategoryIds = new Set(categories.data.map((category) => category.id));
  const existingCategoryKeys = new Set(
    categories.data.map((category) => `${category.kind}:${category.name}`),
  );
  const existingTransactionIds = new Set(transactions.data.map((row) => row.id));
  const existingRecurringIds = new Set(recurringTransactions.data.map((row) => row.id));
  const existingBudgetIds = new Set(budgets.data.map((row) => row.id));
  const existingGoalIds = new Set(savingsGoals.data.map((row) => row.id));
  const existingContributionIds = new Set(goalContributions.data.map((row) => row.id));
  const accountIds = new Map<string, string>();
  const categoryIds = new Map<string, string>();

  for (const account of data.accounts) {
    const sameId = accounts.data.find((current) => current.id === account.id);
    const defaultAccountMatches =
      account.name === "Efectivo" && account.account_type === "cash"
        ? accounts.data.filter(
            (current) =>
              current.name === account.name &&
              current.account_type === account.account_type &&
              current.currency_code === account.currency_code,
          )
        : [];
    accountIds.set(
      account.id,
      sameId?.id ?? (defaultAccountMatches.length === 1 ? defaultAccountMatches[0].id : account.id),
    );
  }

  for (const category of data.categories) {
    const sameId = categories.data.find((current) => current.id === category.id);
    const sameName = categories.data.find(
      (current) => current.name === category.name && current.kind === category.kind,
    );
    categoryIds.set(category.id, sameId?.id ?? sameName?.id ?? category.id);
  }

  const currencyByAccountId = new Map(
    accounts.data.map((account) => [account.id, account.currency_code]),
  );
  const kindByCategoryId = new Map(
    categories.data.map((category) => [category.id, category.kind]),
  );
  for (const account of data.accounts) {
    const mappedId = accountIds.get(account.id) ?? account.id;
    if (!currencyByAccountId.has(mappedId)) {
      currencyByAccountId.set(mappedId, account.currency_code);
    }
  }
  for (const category of data.categories) {
    const mappedId = categoryIds.get(category.id) ?? category.id;
    if (!kindByCategoryId.has(mappedId)) {
      kindByCategoryId.set(mappedId, category.kind);
    }
  }
  const incompatibleMovement = data.transactions.some((transaction) => {
    const accountId = accountIds.get(transaction.account_id);
    const destinationAccountId = transaction.destination_account_id
      ? accountIds.get(transaction.destination_account_id)
      : null;
    const categoryId = transaction.category_id
      ? categoryIds.get(transaction.category_id)
      : null;
    return (
      currencyByAccountId.get(accountId ?? "") !== transaction.currency_code ||
      (destinationAccountId !== null &&
        currencyByAccountId.get(destinationAccountId ?? "") !== transaction.currency_code) ||
      (categoryId !== null &&
        kindByCategoryId.get(categoryId ?? "") !== transaction.transaction_type)
    );
  });

  if (incompatibleMovement) {
    return Response.json(
      {
        error:
          "Algunas cuentas o categorías actuales no coinciden con el respaldo. No se modificó ningún dato.",
      },
      { status: 409 },
    );
  }

  const categoryRows = data.categories
    .filter(
      (category) =>
        !existingCategoryIds.has(category.id) &&
        !existingCategoryKeys.has(`${category.kind}:${category.name}`),
    )
    .map((row) => ({ ...row, user_id: user.id }));
  const budgetKeys = new Set(
    budgets.data.map((budget) => `${budget.category_id}:${budget.period_start}`),
  );
  const importedCounts = {
    accounts: 0,
    categories: 0,
    transactions: 0,
    recurring_transactions: 0,
    budgets: 0,
    savings_goals: 0,
    goal_contributions: 0,
  };
  const steps: Array<{
    table: string;
    rows: Array<Record<string, unknown>>;
    countKey: keyof typeof importedCounts;
  }> = [
    {
      table: "accounts",
      rows: data.accounts
        .filter((row) => !existingAccountIds.has(row.id) && accountIds.get(row.id) === row.id)
        .map((row) => ({ ...row, user_id: user.id })),
      countKey: "accounts",
    },
    { table: "categories", rows: categoryRows, countKey: "categories" },
    {
      table: "recurring_transactions",
      rows: data.recurring_transactions
        .filter((row) => !existingRecurringIds.has(row.id))
        .map((row) => ({
          ...row,
          account_id: accountIds.get(row.account_id) ?? row.account_id,
          category_id: categoryIds.get(row.category_id) ?? row.category_id,
          user_id: user.id,
        })),
      countKey: "recurring_transactions",
    },
    {
      table: "transactions",
      rows: data.transactions
        .filter((row) => !existingTransactionIds.has(row.id))
        .map((row) => ({
          ...row,
          account_id: accountIds.get(row.account_id) ?? row.account_id,
          destination_account_id: row.destination_account_id
            ? accountIds.get(row.destination_account_id) ?? row.destination_account_id
            : null,
          category_id: row.category_id
            ? categoryIds.get(row.category_id) ?? row.category_id
            : null,
          ...(row.recurring_rule_id
            ? {
                recurring_rule_id: row.recurring_rule_id,
                recurrence_due_date: row.recurrence_due_date,
              }
            : {}),
          user_id: user.id,
        })),
      countKey: "transactions",
    },
    {
      table: "budgets",
      rows: data.budgets
        .filter(
          (row) =>
            !existingBudgetIds.has(row.id) &&
            !budgetKeys.has(
              `${categoryIds.get(row.category_id) ?? row.category_id}:${row.period_start}`,
            ),
        )
        .map((row) => ({
          ...row,
          category_id: categoryIds.get(row.category_id) ?? row.category_id,
          user_id: user.id,
        })),
      countKey: "budgets",
    },
    {
      table: "savings_goals",
      rows: data.savings_goals
        .filter((row) => !existingGoalIds.has(row.id))
        .map((row) => ({ ...row, user_id: user.id })),
      countKey: "savings_goals",
    },
    {
      table: "goal_contributions",
      rows: data.goal_contributions
        .filter((row) => !existingContributionIds.has(row.id))
        .map((row) => ({ ...row, user_id: user.id })),
      countKey: "goal_contributions",
    },
  ];

  if (profiles.length === 0) {
    const { error: profileInsertError } = await supabase.from("profiles").insert(data.profile);
    if (profileInsertError) {
      console.error("Falló la restauración del perfil.", profileInsertError);
      return Response.json(
        { error: "No se pudo restaurar el perfil. Inténtalo de nuevo." },
        { status: 500 },
      );
    }
  }

  for (const step of steps) {
    if (step.rows.length === 0) continue;
    const { error: restoreError } = await supabase.from(step.table).insert(step.rows);
    if (restoreError) {
      console.error(`Falló la restauración de ${step.table}.`, restoreError);
      return Response.json(
        {
          error:
            "La restauración se detuvo al guardar algunos datos. Puedes volver a intentarlo; los registros existentes no se sobrescriben.",
        },
        { status: 500 },
      );
    }
    importedCounts[step.countKey] = step.rows.length;
  }

  revalidatePath("/dashboard");
  return Response.json({
    success: true,
    counts: importedCounts,
  });
}
