"use client";

import { useActionState } from "react";
import type { FinanceCategory } from "@/lib/finance/types";
import {
  addGoalContribution,
  createBudget,
  createSavingsGoal,
  type FeatureActionState,
} from "./actions";
import styles from "./dashboard.module.css";

const initialState: FeatureActionState = { error: null, success: null };

export type BudgetProgress = {
  id: string;
  category_id: string;
  name: string;
  amount_limit: number | string;
  currency_code: string;
  period_start: string;
  period_end: string;
  spent: number;
};

export type SavingsGoalProgress = {
  id: string;
  name: string;
  description: string | null;
  target_amount: number | string;
  currency_code: string;
  target_date: string | null;
  contributed: number;
};

function formatCurrency(value: number, currencyCode: string) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(value);
}

function BudgetForm({
  categories,
  existingCategoryIds,
}: {
  categories: FinanceCategory[];
  existingCategoryIds: Set<string>;
}) {
  const [state, formAction, isPending] = useActionState(createBudget, initialState);
  const availableCategories = categories.filter(
    (category) => category.kind === "expense" && !existingCategoryIds.has(category.id),
  );

  return (
    <details className={styles.featureDetails}>
      <summary>Crear presupuesto mensual</summary>
      {availableCategories.length === 0 ? (
        <p className={styles.formHint}>Ya tienes un presupuesto para cada categoría de gasto.</p>
      ) : (
        <form className={styles.featureForm} action={formAction}>
          <label className={styles.field}>
            <span>Categoría de gasto</span>
            <select name="category_id" required>
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Límite para este mes</span>
            <input
              name="amount_limit"
              type="number"
              min="0.01"
              max="999999999999.99"
              step="0.01"
              placeholder="Ej. 500000"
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
            {isPending ? "Guardando..." : "Agregar presupuesto"}
          </button>
        </form>
      )}
    </details>
  );
}

function SavingsGoalForm() {
  const [state, formAction, isPending] = useActionState(createSavingsGoal, initialState);

  return (
    <details className={styles.featureDetails}>
      <summary>Crear una meta de ahorro</summary>
      <form className={styles.featureForm} action={formAction}>
        <label className={styles.field}>
          <span>¿Para qué estás ahorrando?</span>
          <input name="name" type="text" maxLength={80} required />
        </label>
        <label className={styles.field}>
          <span>Monto objetivo</span>
          <input
            name="target_amount"
            type="number"
            min="0.01"
            max="999999999999.99"
            step="0.01"
            required
          />
        </label>
        <label className={styles.field}>
          <span>Fecha objetivo (opcional)</span>
          <input name="target_date" type="date" />
        </label>
        <label className={styles.field}>
          <span>Nota (opcional)</span>
          <textarea name="description" maxLength={300} />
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
          {isPending ? "Guardando..." : "Crear meta"}
        </button>
      </form>
    </details>
  );
}

function GoalContributionForm({ goalId, today }: { goalId: string; today: string }) {
  const [state, formAction, isPending] = useActionState(addGoalContribution, initialState);
  return (
    <details className={styles.featureDetails}>
      <summary>Registrar aporte</summary>
      <form className={styles.contributionForm} action={formAction}>
        <input type="hidden" name="goal_id" value={goalId} />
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
        <label className={styles.field}>
          <span>Fecha</span>
          <input name="contribution_date" type="date" defaultValue={today} required />
        </label>
        <label className={styles.field}>
          <span>Nota (opcional)</span>
          <input name="note" type="text" maxLength={200} />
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
          {isPending ? "Guardando..." : "Guardar aporte"}
        </button>
      </form>
    </details>
  );
}

export function BudgetGoalPanel({
  budgets,
  goals,
  categories,
  today,
}: {
  budgets: BudgetProgress[];
  goals: SavingsGoalProgress[];
  categories: FinanceCategory[];
  today: string;
}) {
  const existingBudgetCategories = new Set(budgets.map((budget) => budget.category_id));

  return (
    <div className={styles.featureGrid}>
      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <div>
            <p className={styles.eyebrow}>CONTROLA TUS GASTOS</p>
            <h2>Presupuestos del periodo</h2>
          </div>
        </div>
        <BudgetForm categories={categories} existingCategoryIds={existingBudgetCategories} />
        {budgets.length === 0 ? (
          <p className={styles.featureEmpty}>Aún no tienes presupuestos vigentes.</p>
        ) : (
          <div className={styles.progressList}>
            {budgets.map((budget) => {
              const limit = Number(budget.amount_limit);
              const percentage = limit > 0 ? (budget.spent / limit) * 100 : 0;
              const exceeded = percentage >= 100;
              const nearLimit = percentage >= 80;
              const categoryName =
                categories.find((category) => category.id === budget.category_id)?.name ??
                budget.name;

              return (
                <article className={styles.progressCard} key={budget.id}>
                  <div className={styles.progressHeading}>
                    <strong>{categoryName}</strong>
                    <span className={exceeded ? styles.overLimitText : ""}>
                      {Math.round(percentage)}%
                    </span>
                  </div>
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={`Presupuesto de ${categoryName}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, Math.round(percentage))}
                  >
                    <span
                      className={exceeded ? styles.progressExceeded : ""}
                      style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
                    />
                  </div>
                  <div className={styles.progressFoot}>
                    <span>{formatCurrency(budget.spent, budget.currency_code)} gastados</span>
                    <span>de {formatCurrency(limit, budget.currency_code)}</span>
                  </div>
                  {nearLimit && (
                    <p className={exceeded ? styles.overLimitText : styles.warningText}>
                      {exceeded
                        ? "Superaste el límite de este presupuesto."
                        : "Vas cerca del límite de este presupuesto."}
                    </p>
                  )}
                  <small>
                    {budget.period_start} – {budget.period_end}
                  </small>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <div>
            <p className={styles.eyebrow}>AHORRA PASO A PASO</p>
            <h2>Metas de ahorro</h2>
          </div>
        </div>
        <SavingsGoalForm />
        {goals.length === 0 ? (
          <p className={styles.featureEmpty}>Crea una meta y registra tus aportes para seguir el progreso.</p>
        ) : (
          <div className={styles.progressList}>
            {goals.map((goal) => {
              const target = Number(goal.target_amount);
              const percentage = target > 0 ? (goal.contributed / target) * 100 : 0;
              const completed = percentage >= 100;
              const overdue = Boolean(goal.target_date && goal.target_date < today && !completed);

              return (
                <article className={styles.progressCard} key={goal.id}>
                  <div className={styles.progressHeading}>
                    <strong>{goal.name}</strong>
                    <span>{Math.round(percentage)}%</span>
                  </div>
                  {goal.description && <p className={styles.goalDescription}>{goal.description}</p>}
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={`Progreso de la meta ${goal.name}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, Math.round(percentage))}
                  >
                    <span style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }} />
                  </div>
                  <div className={styles.progressFoot}>
                    <span>{formatCurrency(goal.contributed, goal.currency_code)} ahorrados</span>
                    <span>de {formatCurrency(target, goal.currency_code)}</span>
                  </div>
                  {completed && <p className={styles.goalSuccess}>¡Meta alcanzada!</p>}
                  {overdue && <p className={styles.overLimitText}>La fecha objetivo ya pasó.</p>}
                  {goal.target_date && <small>Fecha objetivo: {goal.target_date}</small>}
                  {!completed && <GoalContributionForm goalId={goal.id} today={today} />}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
