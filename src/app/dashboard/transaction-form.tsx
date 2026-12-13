"use client";

import { useActionState, useState } from "react";
import { createTransaction } from "./actions";
import type { FinanceAccount, FinanceCategory, MovementType } from "@/lib/finance/types";
import styles from "./dashboard.module.css";

const initialState = { error: null, success: null };

type TransactionFormProps = {
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  today: string;
};

export function TransactionForm({
  accounts,
  categories,
  today,
}: TransactionFormProps) {
  const [type, setType] = useState<MovementType>("expense");
  const [state, formAction, isPending] = useActionState(
    createTransaction,
    initialState,
  );
  const filteredCategories = categories.filter((category) => category.kind === type);

  return (
    <form className={styles.movementForm} action={formAction}>
      <label className={styles.field}>
        <span>Tipo de movimiento</span>
        <select
          name="transaction_type"
          value={type}
          onChange={(event) => {
            if (event.target.value === "income" || event.target.value === "expense") {
              setType(event.target.value);
            }
          }}
        >
          <option value="expense">Gasto</option>
          <option value="income">Ingreso</option>
        </select>
      </label>

      <label className={styles.field}>
        <span>Descripción</span>
        <input
          name="description"
          type="text"
          maxLength={120}
          placeholder={type === "expense" ? "Ej. Mercado" : "Ej. Salario"}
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
            step="0.01"
            inputMode="decimal"
            placeholder="0"
            required
          />
        </label>
        <label className={styles.field}>
          <span>Fecha</span>
          <input name="transaction_date" type="date" defaultValue={today} required />
        </label>
      </div>

      <label className={styles.field}>
        <span>Cuenta</span>
        <select name="account_id" defaultValue={accounts[0]?.id ?? ""} required>
          {accounts.map((account) => (
            <option value={account.id} key={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>

      <label className={styles.field}>
        <span>Categoría</span>
        <select name="category_id" key={type} required>
          {filteredCategories.length === 0 ? (
            <option value="" disabled>
              No hay categorías para este tipo
            </option>
          ) : (
            filteredCategories.map((category) => (
              <option value={category.id} key={category.id}>
                {category.name}
              </option>
            ))
          )}
        </select>
      </label>

      <label className={styles.field}>
        <span>Nota (opcional)</span>
        <textarea
          name="notes"
          rows={2}
          maxLength={500}
          placeholder="Agrega un detalle si lo necesitas"
        />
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

      <button className={styles.saveButton} type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : "Guardar movimiento"}
      </button>
    </form>
  );
}
