"use client";

import { useActionState } from "react";
import { deleteTransaction } from "./actions";
import styles from "./dashboard.module.css";

export function DeleteTransactionButton({
  transactionId,
  description,
}: {
  transactionId: string;
  description: string;
}) {
  const [state, formAction, isPending] = useActionState(deleteTransaction, {
    error: null,
  });

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`¿Eliminar el movimiento "${description}"?`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="transaction_id" value={transactionId} />
      <button
        className={styles.deleteButton}
        type="submit"
        aria-label={`Eliminar ${description}`}
        disabled={isPending}
        title="Eliminar movimiento"
      >
        {isPending ? "…" : "×"}
      </button>
      {state.error && (
        <span className={styles.deleteError} role="alert">
          {state.error}
        </span>
      )}
    </form>
  );
}
