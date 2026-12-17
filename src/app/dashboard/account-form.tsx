"use client";

import { useActionState, useEffect, useRef } from "react";
import { createAccount } from "./actions";
import styles from "./dashboard.module.css";

const initialState = { error: null, success: null };

export function AccountForm({ currencyCode }: { currencyCode: string }) {
  const [state, formAction, isPending] = useActionState(createAccount, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <details className={styles.accountDetails}>
      <summary>Agregar otra cuenta</summary>
      <form ref={formRef} className={styles.accountForm} action={formAction}>
        <label className={styles.field}>
          <span>Nombre de la cuenta</span>
          <input
            name="name"
            type="text"
            maxLength={80}
            placeholder="Ej. Bancolombia, Nequi o Ahorros"
            required
          />
        </label>
        <div className={styles.formRow}>
          <label className={styles.field}>
            <span>Tipo</span>
            <select name="account_type" defaultValue="checking" required>
              <option value="cash">Efectivo</option>
              <option value="checking">Cuenta corriente</option>
              <option value="savings">Ahorros</option>
              <option value="credit_card">Tarjeta de crédito</option>
              <option value="investment">Inversión</option>
              <option value="other">Otra</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Moneda</span>
            <input
              name="currency_code"
              type="text"
              minLength={3}
              maxLength={3}
              pattern="[A-Za-z]{3}"
              defaultValue={currencyCode}
              autoCapitalize="characters"
              required
            />
          </label>
        </div>
        <label className={styles.field}>
          <span>Saldo inicial (puede ser negativo para una deuda)</span>
          <input
            name="opening_balance"
            type="number"
            min="-999999999999.99"
            max="999999999999.99"
            step="0.01"
            defaultValue="0"
            required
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
        <button className={styles.accountButton} type="submit" disabled={isPending}>
          {isPending ? "Creando..." : "Crear cuenta"}
        </button>
      </form>
    </details>
  );
}
