"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import styles from "./dashboard.module.css";

type RestoreResult = {
  success?: boolean;
  counts?: Record<string, number>;
  error?: string;
};

export function BackupPanel() {
  const router = useRouter();
  const [isRestoring, setIsRestoring] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function restoreBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = fileInput.current?.files?.[0];
    if (!file) {
      setMessage("Selecciona un archivo de respaldo.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage("El archivo supera el límite de 10 MB.");
      return;
    }

    setIsRestoring(true);
    setMessage(null);

    try {
      const response = await fetch("/dashboard/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: await file.text(),
      });
      const result = (await response.json()) as RestoreResult;
      if (!response.ok || !result.success || !result.counts) {
        setMessage(result.error ?? "No se pudo restaurar el respaldo.");
        return;
      }

      const {
        transactions,
        accounts,
        categories,
        budgets,
        savings_goals: goals,
        goal_contributions: contributions,
        recurring_transactions: recurring,
      } = result.counts;
      setMessage(
        `Se añadieron ${transactions} movimientos, ${accounts} cuentas, ${categories} categorías, ${budgets} presupuestos, ${goals} metas, ${contributions} aportes y ${recurring ?? 0} reglas recurrentes. Los registros existentes se conservaron.`,
      );
      form.reset();
      router.refresh();
    } catch {
      setMessage("No se pudo leer o enviar el archivo. Inténtalo de nuevo.");
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <section className={`${styles.panel} ${styles.backupPanel}`}>
      <div>
        <p className={styles.eyebrow}>PROTEGE TUS DATOS</p>
        <h2>Respaldo de tu información</h2>
        <p className={styles.backupDescription}>
          Descarga una copia de tus cuentas, movimientos, categorías, presupuestos, metas y
          recurrencias. Guárdala en un lugar seguro.
        </p>
      </div>
      <div className={styles.backupActions}>
        <a className={styles.backupButton} href="/dashboard/backup">
          Descargar respaldo
        </a>
        <details className={styles.restoreDetails}>
          <summary>Restaurar un respaldo</summary>
          <form className={styles.restoreForm} onSubmit={restoreBackup}>
            <label className={styles.field}>
              <span>Archivo JSON de esta cuenta (máximo 10 MB)</span>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                required
              />
            </label>
            <p className={styles.backupDescription}>
              La restauración combina la copia con tus datos actuales; no elimina movimientos
              ni otros registros.
            </p>
            <button className={styles.backupButton} type="submit" disabled={isRestoring}>
              {isRestoring ? "Restaurando..." : "Restaurar respaldo"}
            </button>
          </form>
        </details>
      </div>
      {message && (
        <p className={styles.formMessage} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
