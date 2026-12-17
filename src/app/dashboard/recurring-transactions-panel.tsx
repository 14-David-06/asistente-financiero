"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import type { FinanceAccount, FinanceCategory, MovementType } from "@/lib/finance/types";
import {
  createRecurringTransaction,
  registerDueRecurringTransactions,
  stopRecurringTransaction,
  type FeatureActionState,
} from "./actions";
import styles from "./dashboard.module.css";

const initialState: FeatureActionState = { error: null, success: null };
const frequencyNames: Record<string, string> = {
  weekly: "Cada semana",
  monthly: "Cada mes",
  yearly: "Cada año",
};

export type RecurringTransaction = {
  id: string;
  account_id: string;
  category_id: string | null;
  transaction_type: MovementType;
  description: string;
  amount: number | string;
  currency_code: string;
  frequency: "weekly" | "monthly" | "yearly";
  start_date: string;
  next_due_date: string;
  notes: string | null;
  is_active: boolean;
};

function formatCurrency(value: number, currencyCode: string) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(value);
}

function RecurringForm({
  accounts,
  categories,
  today,
}: {
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  today: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createRecurringTransaction,
    initialState,
  );
  const [transactionType, setTransactionType] = useState<MovementType>("expense");
  const matchingCategories = categories.filter(
    (category) => category.kind === transactionType,
  );

  return (
    <details className={styles.featureDetails}>
      <summary>Programar un movimiento</summary>
      <form className={styles.featureForm} action={formAction}>
        <label className={styles.field}>
          <span>Descripción</span>
          <input name="description" type="text" maxLength={120} required />
        </label>
        <div className={styles.formRow}>
          <label className={styles.field}>
            <span>Tipo</span>
            <select
              name="transaction_type"
              value={transactionType}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (value === "income" || value === "expense") setTransactionType(value);
              }}
            >
              <option value="expense">Gasto</option>
              <option value="income">Ingreso</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Monto</span>
            <input
              name="amount"
              type="number"
              min="0.01"
              max="999999999999.99"
              step="0.01"
              required
            />
          </label>
        </div>
        <label className={styles.field}>
          <span>Cuenta</span>
          <select name="account_id" required>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} · {account.currency_code}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Categoría</span>
          <select name="category_id" required>
            {matchingCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.formRow}>
          <label className={styles.field}>
            <span>Frecuencia</span>
            <select name="frequency" defaultValue="monthly">
              <option value="weekly">Cada semana</option>
              <option value="monthly">Cada mes</option>
              <option value="yearly">Cada año</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Primera fecha</span>
            <input name="start_date" type="date" defaultValue={today} required />
          </label>
        </div>
        <label className={styles.field}>
          <span>Nota (opcional)</span>
          <textarea name="notes" maxLength={500} />
        </label>
        {state.error && (
          <p className={`${styles.formMessage} ${styles.formError}`} role="alert">
            {state.error}
          </p>
        )}
        {state.success && (
          <p className={styles.formMessage} role="status">
            {state.success}
          </p>
        )}
        <button
          className={styles.accountButton}
          type="submit"
          disabled={isPending || accounts.length === 0 || matchingCategories.length === 0}
        >
          {isPending ? "Programando..." : "Guardar recurrencia"}
        </button>
      </form>
    </details>
  );
}

export function RecurringTransactionsPanel({
  rules,
  accounts,
  categories,
  today,
  migrationMissing,
}: {
  rules: RecurringTransaction[];
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  today: string;
  migrationMissing: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stoppingId, setStoppingId] = useState<string | null>(null);
  const attemptedAutomaticRun = useRef(false);
  const dueCount = rules.filter((rule) => rule.is_active && rule.next_due_date <= today).length;

  const processDue = useCallback(async () => {
    setError(null);
    setMessage(null);
    try {
      const result = await registerDueRecurringTransactions();
      setMessage(
        result.count === 0
          ? "No hay movimientos vencidos por registrar."
          : `Se registraron ${result.count} movimiento${result.count === 1 ? "" : "s"} recurrente${result.count === 1 ? "" : "s"}.`,
      );
      router.refresh();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "No se pudieron registrar los movimientos vencidos.",
      );
    }
  }, [router]);

  useEffect(() => {
    if (dueCount === 0 || attemptedAutomaticRun.current) return;
    attemptedAutomaticRun.current = true;
    startTransition(async () => {
      await processDue();
    });
  }, [dueCount, processDue, startTransition]);

  function stopRule(ruleId: string) {
    setError(null);
    setStoppingId(ruleId);
    startTransition(async () => {
      try {
        const result = await stopRecurringTransaction(ruleId);
        if (result.error) {
          setError(result.error);
          return;
        }
        setMessage("La recurrencia se detuvo. Los movimientos ya registrados se conservaron.");
        router.refresh();
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo detener la recurrencia.",
        );
      } finally {
        setStoppingId(null);
      }
    });
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeading}>
        <div>
          <p className={styles.eyebrow}>AUTOMATIZA LO REPETITIVO</p>
          <h2>Movimientos recurrentes</h2>
        </div>
        <span className={styles.transactionCount}>{rules.length}</span>
      </div>
      {migrationMissing ? (
        <p className={styles.setupNotice} role="status">
          Para habilitar recurrencias, aplica la migración{" "}
          <code>20261213000000_financial_planning_and_recurring_transactions.sql</code> en el SQL
          Editor de Supabase y vuelve a cargar esta página.
        </p>
      ) : (
        <>
      <p className={styles.formHint}>
        Los vencimientos se registran al abrir el panel. Si no entras a la aplicación, se
        procesarán la próxima vez que regreses.
      </p>
      {dueCount > 0 && (
        <button
          className={styles.accountButton}
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              await processDue();
            })
          }
        >
          {isPending ? "Registrando vencimientos..." : `Registrar ${dueCount} regla(s) vencida(s)`}
        </button>
      )}
      {error && (
        <p className={`${styles.formMessage} ${styles.formError}`} role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className={styles.formMessage} role="status">
          {message}
        </p>
      )}
      {accounts.length === 0 ? (
        <p className={styles.featureEmpty}>Agrega una cuenta antes de programar movimientos.</p>
      ) : (
        <RecurringForm accounts={accounts} categories={categories} today={today} />
      )}
      {rules.length === 0 ? (
        <p className={styles.featureEmpty}>Aún no tienes movimientos programados.</p>
      ) : (
        <ul className={styles.recurringList}>
          {rules.map((rule) => {
            const categoryName =
              categories.find((category) => category.id === rule.category_id)?.name ??
              "Sin categoría";
            const accountName =
              accounts.find((account) => account.id === rule.account_id)?.name ?? "Cuenta";
            return (
              <li className={styles.recurringItem} key={rule.id}>
                <div className={styles.recurringDetails}>
                  <strong>{rule.description}</strong>
                  <span>
                    {categoryName} · {accountName} · {frequencyNames[rule.frequency]}
                  </span>
                  <small>
                    {rule.is_active ? `Próximo: ${rule.next_due_date}` : "Detenido"}
                  </small>
                </div>
                <strong className={rule.transaction_type === "income" ? styles.incomeAmount : ""}>
                  {rule.transaction_type === "income" ? "+" : "−"}
                  {formatCurrency(Number(rule.amount), rule.currency_code)}
                </strong>
                {rule.is_active && (
                  <button
                    className={styles.stopRecurringButton}
                    type="button"
                    disabled={isPending && stoppingId === rule.id}
                    onClick={() => stopRule(rule.id)}
                  >
                    {isPending && stoppingId === rule.id ? "..." : "Detener"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
        </>
      )}
    </section>
  );
}
