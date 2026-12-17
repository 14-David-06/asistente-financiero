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
  const selectedAccount = accounts.find((account) => account.id === accountId);
  const dateLabel =
    transactionDate === today
      ? "Hoy"
      : new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" }).format(
          new Date(`${transactionDate}T12:00:00`),
        );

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
        <input type="hidden" name="transaction_type" value={type} />
        <div>
          <span className={styles.fieldCaption}>Tipo</span>
          <div
            className={styles.movementTypeGroup}
            role="group"
            aria-label="Tipo de movimiento"
          >
            <button
              className={`${styles.typeSegment} ${
                type === "expense" ? styles.expenseSegmentActive : ""
              }`}
              type="button"
              aria-pressed={type === "expense"}
              onClick={() => changeType("expense")}
            >
              Gasto
            </button>
            <button
              className={`${styles.typeSegment} ${
                type === "income" ? styles.incomeSegmentActive : ""
              }`}
              type="button"
              aria-pressed={type === "income"}
              onClick={() => changeType("income")}
            >
              Ingreso
            </button>
          </div>
        </div>

        <label className={`${styles.field} ${styles.amountField}`}>
          <span>¿Cuánto?</span>
          <div className={styles.amountControl}>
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
            <span>{selectedAccount?.currency_code ?? "COP"}</span>
          </div>
        </label>

        <label className={styles.field}>
          <span>¿En qué fue?</span>
          <input
            ref={descriptionInput}
            name="description"
            type="text"
            maxLength={120}
            placeholder={type === "expense" ? "Ej. Mercado o gasolina" : "Ej. Salario"}
            required
          />
        </label>

        <div className={styles.categoryField}>
          <span className={styles.fieldCaption}>Categoría</span>
          <input type="hidden" name="category_id" value={categoryId} />
          {filteredCategories.length > 0 ? (
            <div className={styles.categoryChips} role="group" aria-label="Categoría">
              {filteredCategories.map((category) => (
                <button
                  className={`${styles.categoryChip} ${
                    categoryId === category.id ? styles.categoryChipSelected : ""
                  }`}
                  type="button"
                  key={category.id}
                  aria-pressed={categoryId === category.id}
                  onClick={() => setCategoryId(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          ) : (
            <p className={styles.setupNotice}>No hay categorías para este tipo.</p>
          )}
        </div>

        <details className={styles.movementDetails}>
          <summary>
            <span>Más opciones</span>
            <span className={styles.detailsPreview}>
              {selectedAccount?.name ?? "Cuenta"} · {dateLabel}
            </span>
          </summary>
          <div className={styles.detailsFields}>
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
              <span>Fecha</span>
              <input
                name="transaction_date"
                type="date"
                value={transactionDate}
                onChange={(event) => setTransactionDate(event.target.value)}
                required
              />
            </label>
            <label className={styles.field}>
              <span>Nota (opcional)</span>
              <textarea
                ref={notesInput}
                name="notes"
                rows={2}
                maxLength={500}
                placeholder="Un detalle extra, si hace falta"
              />
            </label>
          </div>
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
          {isPending ? "Guardando..." : `Guardar ${type === "expense" ? "gasto" : "ingreso"}`}
        </button>
      </form>
    </>
  );
}
