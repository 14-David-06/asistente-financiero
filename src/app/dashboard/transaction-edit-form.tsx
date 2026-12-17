"use client";

import { useActionState } from "react";
import type { FinanceAccount, FinanceCategory, FinanceTransaction } from "@/lib/finance/types";
import { updateTransaction, type MovementActionState } from "./actions";
import styles from "./dashboard.module.css";

const initialState: MovementActionState = { error: null, success: null };

export function TransactionEditForm({
  transaction,
  accounts,
  categories,
}: {
  transaction: FinanceTransaction;
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
}) {
  const [state, formAction, isPending] = useActionState(updateTransaction, initialState);
  const availableCategories = categories.filter(
    (category) => category.kind === transaction.transaction_type,
  );

  return (
    <form className={styles.editTransactionForm} action={formAction}>
      <input type="hidden" name="transaction_id" value={transaction.id} />
      <input type="hidden" name="transaction_type" value={transaction.transaction_type} />
      <label className={styles.field}>
        <span>Descripción</span>
        <input
          name="description"
          type="text"
          maxLength={120}
          defaultValue={transaction.description}
          required
        />
      </label>
      <div className={styles.formRow}>
        <label className={styles.field}>
          <span>Valor</span>
          <input
            name="amount"
            type="number"
            min="0.01"
            max="999999999999.99"
            step="0.01"
            defaultValue={transaction.amount}
            required
          />
        </label>
        <label className={styles.field}>
          <span>Fecha</span>
          <input
            name="transaction_date"
            type="date"
            defaultValue={transaction.transaction_date}
            required
          />
        </label>
      </div>
      <div className={styles.formRow}>
        <label className={styles.field}>
          <span>{transaction.transaction_type === "transfer" ? "Desde" : "Cuenta"}</span>
          <select name="account_id" defaultValue={transaction.account_id} required>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} · {account.currency_code}
              </option>
            ))}
          </select>
        </label>
        {transaction.transaction_type === "transfer" ? (
          <label className={styles.field}>
            <span>Hacia</span>
            <select
              name="destination_account_id"
              defaultValue={transaction.destination_account_id ?? ""}
              required
            >
              <option value="" disabled>
                Elige una cuenta
              </option>
              {accounts
                .filter((account) => account.id !== transaction.account_id)
                .map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} · {account.currency_code}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <label className={styles.field}>
            <span>Categoría</span>
            <select name="category_id" defaultValue={transaction.category_id ?? ""}>
              <option value="">Sin categoría</option>
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className={styles.field}>
        <span>Nota</span>
        <textarea name="notes" maxLength={500} defaultValue={transaction.notes ?? ""} />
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
      <button className={styles.accountButton} type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : "Guardar cambios"}
      </button>
    </form>
  );
}
