"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { FinanceAccount, FinanceCategory, FinanceTransaction } from "@/lib/finance/types";
import { deleteTransaction, restoreTransaction } from "./actions";
import { TransactionEditForm } from "./transaction-edit-form";
import styles from "./dashboard.module.css";

type Filters = {
  q: string;
  type: string;
  account: string;
  category: string;
  from: string;
  to: string;
};

function formatCurrency(value: number, currencyCode: string) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(value);
}

function pageHref(filters: Filters, page: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/dashboard${query ? `?${query}` : ""}#historial`;
}

function TransactionRow({
  transaction,
  accounts,
  categories,
  onDelete,
  isDeleting,
}: {
  transaction: FinanceTransaction;
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  onDelete: (transactionId: string) => void;
  isDeleting: boolean;
}) {
  const isIncome = transaction.transaction_type === "income";
  const isTransfer = transaction.transaction_type === "transfer";
  const formattedDate = new Date(`${transaction.transaction_date}T12:00:00`).toLocaleDateString(
    "es-CO",
    { day: "numeric", month: "short", year: "numeric" },
  );
  const categoryName =
    categories.find((category) => category.id === transaction.category_id)?.name ??
    (isTransfer ? "Transferencia" : "Sin categoría");
  const accountName =
    accounts.find((account) => account.id === transaction.account_id)?.name ?? "Cuenta";
  const destinationAccountName = transaction.destination_account_id
    ? accounts.find((account) => account.id === transaction.destination_account_id)?.name ??
      "Cuenta destino"
    : null;

  return (
    <li className={styles.transaction}>
      <span
        className={`${styles.transactionIcon} ${
          isTransfer ? styles.transferIcon : isIncome ? styles.incomeIcon : styles.expenseIcon
        }`}
        aria-hidden="true"
      >
        {isTransfer ? "↔" : isIncome ? "↙" : "↗"}
      </span>
      <div className={styles.transactionDetails}>
        <strong>{transaction.description}</strong>
        <span>
          {categoryName}
          {" · "}
          {isTransfer && destinationAccountName
            ? `${accountName} → ${destinationAccountName}`
            : accountName}
          {" · "}
          {formattedDate}
        </span>
      </div>
      <strong className={isIncome ? styles.incomeAmount : isTransfer ? styles.transferAmount : ""}>
        {isIncome ? "+" : isTransfer ? "" : "−"}
        {formatCurrency(Number(transaction.amount), transaction.currency_code)}
      </strong>
      <div className={styles.transactionActions}>
        <details className={styles.editDetails}>
          <summary aria-label={`Editar ${transaction.description}`} title="Editar movimiento">
            ✎
          </summary>
          <TransactionEditForm
            transaction={transaction}
            accounts={accounts}
            categories={categories}
          />
        </details>
        <button
          className={styles.deleteButton}
          type="button"
          aria-label={`Eliminar ${transaction.description}`}
          title="Eliminar movimiento"
          disabled={isDeleting}
          onClick={() => onDelete(transaction.id)}
        >
          {isDeleting ? "…" : "×"}
        </button>
      </div>
    </li>
  );
}

export function TransactionsPanel({
  transactions,
  accounts,
  categories,
  total,
  page,
  pageSize,
  filters,
}: {
  transactions: FinanceTransaction[];
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  total: number;
  page: number;
  pageSize: number;
  filters: Filters;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [undoItem, setUndoItem] = useState<FinanceTransaction | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  function removeTransaction(transactionId: string) {
    setMessage(null);
    setDeletingId(transactionId);
    startTransition(async () => {
      try {
        const result = await deleteTransaction(transactionId);
        if (result.error || !result.deleted) {
          setMessage(result.error ?? "No se pudo eliminar el movimiento.");
          return;
        }
        setUndoItem(result.deleted);
        router.refresh();
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "No se pudo eliminar el movimiento.",
        );
      } finally {
        setDeletingId(null);
      }
    });
  }

  function undoDelete() {
    if (!undoItem) return;
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await restoreTransaction(undoItem);
        if (result.error) {
          setMessage(result.error);
          return;
        }
        setUndoItem(null);
        router.refresh();
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "No se pudo restaurar el movimiento.",
        );
      }
    });
  }

  return (
    <section className={`${styles.panel} ${styles.historyPanel}`} id="historial">
      <div className={styles.panelHeading}>
        <div>
          <p className={styles.eyebrow}>TU ACTIVIDAD</p>
          <h2>Historial de movimientos</h2>
        </div>
        <span className={styles.transactionCount}>{total}</span>
      </div>

      <form className={styles.historyFilters} method="get" action="/dashboard#historial">
        <label className={`${styles.field} ${styles.searchField}`}>
          <span>Buscar por descripción</span>
          <input name="q" type="search" maxLength={100} defaultValue={filters.q} />
        </label>
        <label className={styles.field}>
          <span>Tipo</span>
          <select name="type" defaultValue={filters.type}>
            <option value="">Todos</option>
            <option value="income">Ingresos</option>
            <option value="expense">Gastos</option>
            <option value="transfer">Transferencias</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Cuenta</span>
          <select name="account" defaultValue={filters.account}>
            <option value="">Todas</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Categoría</span>
          <select name="category" defaultValue={filters.category}>
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Desde</span>
          <input name="from" type="date" defaultValue={filters.from} />
        </label>
        <label className={styles.field}>
          <span>Hasta</span>
          <input name="to" type="date" defaultValue={filters.to} />
        </label>
        <div className={styles.filterActions}>
          <button className={styles.accountButton} type="submit">
            Aplicar filtros
          </button>
          <Link className={styles.clearFilters} href="/dashboard#historial">
            Limpiar
          </Link>
        </div>
      </form>

      {undoItem && (
        <div className={styles.undoNotice} role="status">
          <span>
            Se eliminó “{undoItem.description}”.
            {message && <span className={styles.formError}> {message}</span>}
          </span>
          <button type="button" onClick={undoDelete} disabled={isPending}>
            {isPending ? "Restaurando..." : "Deshacer"}
          </button>
        </div>
      )}
      {message && !undoItem && (
        <p className={`${styles.formMessage} ${styles.formError}`} role="alert">
          {message}
        </p>
      )}

      {transactions.length === 0 ? (
        <div className={styles.emptyState}>
          <span aria-hidden="true">✳</span>
          <h3>{total === 0 ? "Aún no hay movimientos" : "No hay resultados en esta página"}</h3>
          <p>
            {total === 0
              ? "Cuando registres un ingreso o un gasto, aparecerá aquí."
              : "Prueba con otros filtros o cambia de página."}
          </p>
        </div>
      ) : (
        <ul className={styles.transactionList}>
          {transactions.map((transaction) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              accounts={accounts}
              categories={categories}
              onDelete={removeTransaction}
              isDeleting={isPending && deletingId === transaction.id}
            />
          ))}
        </ul>
      )}

      {total > 0 && (
        <nav className={styles.pagination} aria-label="Páginas del historial">
          <span>
            Página {page} de {pageCount} · {total} movimientos
          </span>
          <div>
            {page > 1 && <Link href={pageHref(filters, page - 1)}>Anterior</Link>}
            {page < pageCount && <Link href={pageHref(filters, page + 1)}>Siguiente</Link>}
          </div>
        </nav>
      )}
    </section>
  );
}
