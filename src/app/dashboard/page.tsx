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
import { DeleteTransactionButton } from "./delete-transaction-button";
import { AccountForm } from "./account-form";
import { BackupPanel } from "./backup-panel";
import { TransactionForm } from "./transaction-form";
import styles from "./dashboard.module.css";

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

async function AuthenticatedDashboard() {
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

  const [
    { data: profile, error: profileError },
    { data: accountData, error: accountsError },
    { data: categoryData, error: categoriesError },
    { data: transactionData, error: transactionsError },
    { data: monthData, error: monthError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency_code")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("accounts")
      .select("id,name,currency_code")
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("categories")
      .select("id,name,kind,color")
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select(
        "id,account_id,category_id,transaction_type,description,amount,currency_code,transaction_date,notes",
      )
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("transactions")
      .select("transaction_type,amount,currency_code")
      .gte("transaction_date", monthStart)
      .lt("transaction_date", monthEnd),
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
  if (!profile) {
    throw new Error("No se encontró el perfil de finanzas asociado a esta cuenta.");
  }

  const accounts = (accountData ?? []) as FinanceAccount[];
  const categories = (categoryData ?? []) as FinanceCategory[];
  const transactions = (transactionData ?? []) as FinanceTransaction[];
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
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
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

        <BackupPanel />

        <div className={styles.contentGrid}>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <p className={styles.eyebrow}>REGISTRO MANUAL</p>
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

          <section className={`${styles.panel} ${styles.historyPanel}`}>
            <div className={styles.panelHeading}>
              <div>
                <p className={styles.eyebrow}>TU ACTIVIDAD</p>
                <h2>Movimientos recientes</h2>
              </div>
              <span className={styles.transactionCount}>{transactions.length}</span>
            </div>
            {transactions.length === 0 ? (
              <div className={styles.emptyState}>
                <span aria-hidden="true">✳</span>
                <h3>Aún no hay movimientos</h3>
                <p>Cuando registres un ingreso o un gasto, aparecerá aquí.</p>
              </div>
            ) : (
              <ul className={styles.transactionList}>
                {transactions.map((transaction) => {
                  const isIncome = transaction.transaction_type === "income";
                  const formattedDate = new Date(
                    `${transaction.transaction_date}T12:00:00`,
                  ).toLocaleDateString("es-CO", {
                    day: "numeric",
                    month: "short",
                  });

                  return (
                    <li className={styles.transaction} key={transaction.id}>
                      <span
                        className={`${styles.transactionIcon} ${
                          isIncome ? styles.incomeIcon : styles.expenseIcon
                        }`}
                        aria-hidden="true"
                      >
                        {isIncome ? "↙" : "↗"}
                      </span>
                      <div className={styles.transactionDetails}>
                        <strong>{transaction.description}</strong>
                        <span>
                          {categoryNames.get(transaction.category_id ?? "") ?? "Sin categoría"}
                          {" · "}
                          {accountNames.get(transaction.account_id) ?? "Cuenta"}
                          {" · "}
                          {formattedDate}
                        </span>
                      </div>
                      <strong
                        className={
                          isIncome ? styles.incomeAmount : styles.expenseAmount
                        }
                      >
                        {isIncome ? "+" : "−"}
                        {formatCurrency(Number(transaction.amount), transaction.currency_code)}
                      </strong>
                      <DeleteTransactionButton
                        transactionId={transaction.id}
                        description={transaction.description}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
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

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<DashboardLoading />}>
        <AuthenticatedDashboard />
      </Suspense>
    </main>
  );
}
