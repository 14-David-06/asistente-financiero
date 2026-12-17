import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOut } from "@/app/login/actions";
import { createClient } from "@/lib/supabase/server";
import type {
  FinanceAccount,
  FinanceCategory,
  FinanceTransaction,
} from "@/lib/finance/types";
import { AccountBalances, type AccountBalance } from "./account-balances";
import { AccountForm } from "./account-form";
import { BackupPanel } from "./backup-panel";
import {
  BudgetGoalPanel,
  type BudgetProgress,
  type SavingsGoalProgress,
} from "./budget-goal-panel";
import {
  RecurringTransactionsPanel,
  type RecurringTransaction,
} from "./recurring-transactions-panel";
import { TransactionForm } from "./transaction-form";
import { TransactionsPanel } from "./transactions-panel";
import styles from "./dashboard.module.css";

type DashboardSearchParams = Promise<Record<string, string | string[] | undefined>>;
const HISTORY_PAGE_SIZE = 50;

function dateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCurrency(value: number, currencyCode: string) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(value);
}

function singleParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

function validDateParam(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? value
    : "";
}

function isMissingRecurringTable(error: { code?: string; message: string } | null) {
  return error?.code === "PGRST205" && error.message.includes("recurring_transactions");
}

async function loadBalanceTransactions(supabase: Awaited<ReturnType<typeof createClient>>) {
  const rows: Array<{
    account_id: string;
    destination_account_id: string | null;
    category_id: string | null;
    transaction_type: string;
    amount: number | string;
    currency_code: string;
    transaction_date: string;
  }> = [];
  const pageSize = 1000;

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("transactions")
      .select(
        "account_id,destination_account_id,category_id,transaction_type,amount,currency_code,transaction_date",
      )
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`No se pudieron calcular los saldos: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

async function loadGoalContributions(supabase: Awaited<ReturnType<typeof createClient>>) {
  const rows: Array<{ goal_id: string; amount: number | string }> = [];
  const pageSize = 1000;

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("goal_contributions")
      .select("goal_id,amount")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`No se pudieron cargar los aportes: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

async function AuthenticatedDashboard({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && authError.name !== "AuthSessionMissingError") {
    throw new Error(`No se pudo verificar la sesión: ${authError.message}`);
  }
  if (!user) {
    redirect("/login");
  }

  const now = new Date();
  const today = dateValue(now);
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthEnd = dateValue(new Date(now.getFullYear(), now.getMonth() + 1, 1));
  const params = await searchParams;
  const rawPage = Number(singleParam(params.page));
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100000) : 1;
  const filters = {
    q: singleParam(params.q).trim().slice(0, 100),
    type: ["income", "expense", "transfer"].includes(singleParam(params.type))
      ? singleParam(params.type)
      : "",
    account: /^[\da-f-]{36}$/i.test(singleParam(params.account))
      ? singleParam(params.account)
      : "",
    category: /^[\da-f-]{36}$/i.test(singleParam(params.category))
      ? singleParam(params.category)
      : "",
    from: validDateParam(singleParam(params.from)),
    to: validDateParam(singleParam(params.to)),
  };

  let historyQuery = supabase
    .from("transactions")
    .select(
      "id,account_id,destination_account_id,category_id,transaction_type,description,amount,currency_code,transaction_date,notes",
      { count: "exact" },
    )
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (filters.q) historyQuery = historyQuery.ilike("description", `%${filters.q}%`);
  if (filters.type) {
    historyQuery = historyQuery.eq(
      "transaction_type",
      filters.type as FinanceTransaction["transaction_type"],
    );
  }
  if (filters.account) {
    historyQuery = historyQuery.or(
      `account_id.eq.${filters.account},destination_account_id.eq.${filters.account}`,
    );
  }
  if (filters.category) historyQuery = historyQuery.eq("category_id", filters.category);
  if (filters.from) historyQuery = historyQuery.gte("transaction_date", filters.from);
  if (filters.to) historyQuery = historyQuery.lte("transaction_date", filters.to);
  const historyRequest = historyQuery.range(
    (page - 1) * HISTORY_PAGE_SIZE,
    page * HISTORY_PAGE_SIZE - 1,
  );

  const [
    { data: profile, error: profileError },
    { data: accountData, error: accountsError },
    { data: categoryData, error: categoriesError },
    { data: transactionData, error: transactionsError, count: transactionCount },
    { data: monthData, error: monthError },
    balanceTransactions,
    { data: budgetData, error: budgetsError },
    { data: goalData, error: goalsError },
    goalContributions,
    { data: recurringData, error: recurringError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency_code")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("accounts")
      .select("id,name,currency_code,opening_balance")
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("categories")
      .select("id,name,kind,color")
      .order("name", { ascending: true }),
    historyRequest,
    supabase
      .from("transactions")
      .select("transaction_type,amount,currency_code")
      .gte("transaction_date", monthStart)
      .lt("transaction_date", monthEnd),
    loadBalanceTransactions(supabase),
    supabase
      .from("budgets")
      .select("id,category_id,name,amount_limit,currency_code,period_start,period_end")
      .lte("period_start", today)
      .gte("period_end", today)
      .order("period_start", { ascending: false }),
    supabase
      .from("savings_goals")
      .select("id,name,description,target_amount,currency_code,target_date")
      .eq("status", "active")
      .order("created_at", { ascending: false }),
    loadGoalContributions(supabase),
    supabase
      .from("recurring_transactions")
      .select(
        "id,account_id,category_id,transaction_type,description,amount,currency_code,frequency,start_date,next_due_date,notes,is_active",
      )
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (profileError) throw new Error(`No se pudo cargar tu perfil: ${profileError.message}`);
  if (accountsError) throw new Error(`No se pudieron cargar las cuentas: ${accountsError.message}`);
  if (categoriesError) throw new Error(`No se pudieron cargar las categorías: ${categoriesError.message}`);
  if (transactionsError) {
    throw new Error(`No se pudieron cargar los movimientos: ${transactionsError.message}`);
  }
  if (monthError) {
    throw new Error(`No se pudo calcular el resumen mensual: ${monthError.message}`);
  }
  if (budgetsError) throw new Error(`No se pudieron cargar los presupuestos: ${budgetsError.message}`);
  if (goalsError) throw new Error(`No se pudieron cargar las metas: ${goalsError.message}`);
  const recurringMigrationMissing = isMissingRecurringTable(recurringError);
  if (recurringError && !recurringMigrationMissing) {
    throw new Error(`No se pudieron cargar los movimientos recurrentes: ${recurringError.message}`);
  }
  if (!profile) {
    throw new Error("No se encontró el perfil de finanzas asociado a esta cuenta.");
  }

  const accounts = (accountData ?? []) as FinanceAccount[];
  const categories = (categoryData ?? []) as FinanceCategory[];
  const transactions = (transactionData ?? []) as FinanceTransaction[];
  const balances = new Map(accounts.map((account) => [account.id, Number(account.opening_balance ?? 0)]));
  for (const transaction of balanceTransactions) {
    const amount = Number(transaction.amount);
    const currentBalance = balances.get(transaction.account_id);
    if (currentBalance !== undefined) {
      balances.set(
        transaction.account_id,
        currentBalance + (transaction.transaction_type === "income" ? amount : -amount),
      );
    }
    if (transaction.transaction_type === "transfer" && transaction.destination_account_id) {
      const destinationBalance = balances.get(transaction.destination_account_id);
      if (destinationBalance !== undefined) {
        balances.set(transaction.destination_account_id, destinationBalance + amount);
      }
    }
  }
  const accountBalances: AccountBalance[] = accounts.map((account) => ({
    ...account,
    balance: balances.get(account.id) ?? Number(account.opening_balance ?? 0),
  }));
  const budgets: BudgetProgress[] = (budgetData ?? []).map((budget) => ({
    ...budget,
    spent: balanceTransactions.reduce((sum, transaction) => {
      if (
        transaction.transaction_type === "expense" &&
        transaction.category_id === budget.category_id &&
        transaction.currency_code === budget.currency_code &&
        transaction.transaction_date >= budget.period_start &&
        transaction.transaction_date <= budget.period_end
      ) {
        return sum + Number(transaction.amount);
      }
      return sum;
    }, 0),
  }));
  const contributionTotals = new Map<string, number>();
  for (const contribution of goalContributions) {
    contributionTotals.set(
      contribution.goal_id,
      (contributionTotals.get(contribution.goal_id) ?? 0) + Number(contribution.amount),
    );
  }
  const goals: SavingsGoalProgress[] = (goalData ?? []).map((goal) => ({
    ...goal,
    contributed: contributionTotals.get(goal.id) ?? 0,
  }));
  const recurringRules = (recurringData ?? []) as RecurringTransaction[];
  const currencyCode = profile.currency_code;
  const monthTransactions = monthData ?? [];
  const income = monthTransactions.reduce(
    (total, transaction) =>
      transaction.transaction_type === "income" &&
      transaction.currency_code === currencyCode
        ? total + Number(transaction.amount)
        : total,
    0,
  );
  const expenses = monthTransactions.reduce(
    (total, transaction) =>
      transaction.transaction_type === "expense" &&
      transaction.currency_code === currencyCode
        ? total + Number(transaction.amount)
        : total,
    0,
  );
  const displayName = user.user_metadata?.full_name;
  const name =
    typeof displayName === "string" && displayName.trim()
      ? displayName.trim()
      : user.email ?? "tu cuenta";
  const monthLabel = new Intl.DateTimeFormat("es-CO", {
    month: "long",
    year: "numeric",
  }).format(now);

  return (
    <>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark} aria-hidden="true">
            ↗
          </span>
          finora
        </Link>
        <form action={signOut}>
          <button className={styles.signOutButton} type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>

      <div className={styles.dashboard}>
        <section className={styles.welcome}>
          <p className={styles.eyebrow}>TU ESPACIO FINANCIERO</p>
          <h1>
            Hola, <span>{name}</span>
          </h1>
          <p className={styles.description}>
            Lleva el control de tus ingresos y gastos, movimiento a movimiento.
          </p>
        </section>

        <section className={styles.summary} aria-label={`Resumen de ${monthLabel}`}>
          <div className={styles.summaryHeading}>
            <h2>Resumen</h2>
            <span>{monthLabel}</span>
          </div>
          <div className={styles.summaryCards}>
            <article className={styles.summaryCard}>
              <span>Ingresos</span>
              <strong className={styles.incomeAmount}>
                {formatCurrency(income, currencyCode)}
              </strong>
            </article>
            <article className={styles.summaryCard}>
              <span>Gastos</span>
              <strong className={styles.expenseAmount}>
                {formatCurrency(expenses, currencyCode)}
              </strong>
            </article>
            <article className={styles.summaryCard}>
              <span>Balance del mes</span>
              <strong>{formatCurrency(income - expenses, currencyCode)}</strong>
            </article>
          </div>
        </section>

        <AccountBalances accounts={accountBalances} />

        <BackupPanel />

        <div className={styles.contentGrid}>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <p className={styles.eyebrow}>CAPTURA RÁPIDA</p>
                <h2>Nuevo movimiento</h2>
              </div>
            </div>
            {accounts.length === 0 ? (
              <p className={styles.setupNotice} role="alert">
                Aún no tienes cuentas para registrar movimientos. Agrega una cuenta para
                empezar.
              </p>
            ) : (
              <TransactionForm accounts={accounts} categories={categories} today={today} />
            )}
            <AccountForm currencyCode={currencyCode} />
          </section>

          <TransactionsPanel
            transactions={transactions}
            accounts={accounts}
            categories={categories}
            total={transactionCount ?? 0}
            page={page}
            pageSize={HISTORY_PAGE_SIZE}
            filters={filters}
          />
        </div>

        <BudgetGoalPanel
          budgets={budgets}
          goals={goals}
          categories={categories}
          today={today}
        />
        <RecurringTransactionsPanel
          rules={recurringRules}
          accounts={accounts}
          categories={categories}
          today={today}
          migrationMissing={recurringMigrationMissing}
        />
      </div>
    </>
  );
}

function DashboardLoading() {
  return (
    <section className={styles.loading} aria-live="polite">
      <p className={styles.eyebrow}>TU ESPACIO FINANCIERO</p>
      <h1>Cargando tus movimientos...</h1>
    </section>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: DashboardSearchParams }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<DashboardLoading />}>
        <AuthenticatedDashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
