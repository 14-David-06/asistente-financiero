"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createTransaction } from "./actions";
import type { FinanceAccount, FinanceCategory, MovementType } from "@/lib/finance/types";
import type { VoiceMovementDraft } from "@/lib/finance/voice";
import { VoiceEntry } from "./voice-entry";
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
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(
    categories.find((category) => category.kind === "expense")?.id ?? "",
  );
  const [transactionDate, setTransactionDate] = useState(today);
  const [state, formAction, isPending] = useActionState(
    createTransaction,
    initialState,
  );
  const amountInput = useRef<HTMLInputElement>(null);
  const descriptionInput = useRef<HTMLInputElement>(null);
  const notesInput = useRef<HTMLTextAreaElement>(null);
  const filteredCategories = categories.filter((category) => category.kind === type);

  function applyVoiceDraft(draft: VoiceMovementDraft) {
    setType(draft.type);
    setAccountId(draft.accountId);
    setCategoryId(draft.categoryId);
    setTransactionDate(draft.transactionDate);
    if (amountInput.current) amountInput.current.value = draft.amount;
    if (descriptionInput.current) descriptionInput.current.value = draft.description;
  }

  function changeType(nextType: MovementType) {
    setType(nextType);
    if (!categories.some((category) => category.id === categoryId && category.kind === nextType)) {
      setCategoryId(categories.find((category) => category.kind === nextType)?.id ?? "");
    }
  }

  useEffect(() => {
    if (state.success) {
      if (amountInput.current) amountInput.current.value = "";
      if (descriptionInput.current) descriptionInput.current.value = "";
      if (notesInput.current) notesInput.current.value = "";
      amountInput.current?.focus();
    }
  }, [state]);

  return (
    <>
      <VoiceEntry
        accounts={accounts}
        categories={categories}
        today={today}
        selectedAccountId={accountId}
        selectedCategoryId={categoryId}
        onApply={applyVoiceDraft}
      />
      <form className={styles.movementForm} action={formAction}>
        <label className={styles.field}>
          <span>Tipo de movimiento</span>
          <select
            name="transaction_type"
            value={type}
            onChange={(event) => {
              if (event.target.value === "income" || event.target.value === "expense") {
                changeType(event.target.value);
              }
            }}
          >
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
        </label>

        <div className={styles.formRow}>
          <label className={styles.field}>
            <span>Valor</span>
            <input
              ref={amountInput}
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
            <input
              name="transaction_date"
              type="date"
              value={transactionDate}
              onChange={(event) => setTransactionDate(event.target.value)}
              required
            />
          </label>
        </div>

        <label className={styles.field}>
          <span>Descripción</span>
          <input
            ref={descriptionInput}
            name="description"
            type="text"
            maxLength={120}
            placeholder={type === "expense" ? "Ej. Mercado" : "Ej. Salario"}
            required
          />
        </label>

        <label className={styles.field}>
          <span>Cuenta</span>
          <select
            name="account_id"
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            required
          >
            {accounts.map((account) => (
              <option value={account.id} key={account.id}>
                {account.name} · {account.currency_code}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span>Categoría</span>
          <select
            name="category_id"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
          >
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

        <details className={styles.optionalFields}>
          <summary>Agregar nota (opcional)</summary>
          <label className={styles.field}>
            <span>Nota</span>
            <textarea
              ref={notesInput}
              name="notes"
              rows={2}
              maxLength={500}
              placeholder="Agrega un detalle si lo necesitas"
            />
          </label>
        </details>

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
    </>
  );
}
