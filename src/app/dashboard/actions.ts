"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FinanceTransaction } from "@/lib/finance/types";

export type MovementActionState = {
  error: string | null;
  success: string | null;
};

export type AccountActionState = {
  error: string | null;
  success: string | null;
};

export type FeatureActionState = {
  error: string | null;
  success: string | null;
};

const accountTypes = [
  "cash",
  "checking",
  "savings",
  "credit_card",
  "investment",
  "other",
] as const;

function isAccountType(value: string): value is (typeof accountTypes)[number] {
  return accountTypes.some((accountType) => accountType === value);
}

function getValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
}

function validAmount(value: string) {
  const amount = Number(value);
  return /^\d+(?:\.\d{1,2})?$/.test(value) &&
    Number.isFinite(amount) &&
    amount > 0 &&
    amount <= 999999999999.99
    ? amount
    : null;
}

function validOpeningBalance(value: string) {
  const amount = Number(value);
  return /^-?\d+(?:\.\d{1,2})?$/.test(value) &&
    Number.isFinite(amount) &&
    Math.abs(amount) <= 999999999999.99
    ? amount
    : null;
}

function isMissingRecurringTable(error: { code?: string; message: string } | null) {
  return error?.code === "PGRST205" && error.message.includes("recurring_transactions");
}

async function requireUser(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error && error.name !== "AuthSessionMissingError") {
    throw new Error(`No se pudo verificar la sesión: ${error.message}`);
  }

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function createAccount(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const name = getValue(formData, "name");
  const accountType = getValue(formData, "account_type");
  const currencyCode = getValue(formData, "currency_code").toUpperCase();
  const openingBalance = validOpeningBalance(getValue(formData, "opening_balance"));

  if (!name || name.length > 80) {
    return { error: "Escribe un nombre de cuenta de hasta 80 caracteres.", success: null };
  }
  if (!isAccountType(accountType)) {
    return { error: "Selecciona un tipo de cuenta válido.", success: null };
  }
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    return { error: "Escribe un código de moneda de tres letras, como COP.", success: null };
  }
  if (openingBalance === null) {
    return { error: "Ingresa un saldo inicial válido, con máximo dos decimales.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { error } = await supabase.from("accounts").insert({
    user_id: user.id,
    name,
    account_type: accountType,
    currency_code: currencyCode,
    opening_balance: openingBalance,
  });

  if (error) {
    throw new Error(`No se pudo crear la cuenta: ${error.message}`);
  }

  revalidatePath("/dashboard");
  return { error: null, success: "Cuenta creada correctamente." };
}

export async function createTransaction(
  _previousState: MovementActionState,
  formData: FormData,
): Promise<MovementActionState> {
  const transactionType = getValue(formData, "transaction_type");
  const description = getValue(formData, "description");
  const amountValue = getValue(formData, "amount");
  const accountId = getValue(formData, "account_id");
  const categoryId = getValue(formData, "category_id");
  const transactionDate = getValue(formData, "transaction_date");
  const notes = getValue(formData, "notes");
  const amount = Number(amountValue);
  const parsedDate = new Date(`${transactionDate}T00:00:00.000Z`);

  if (transactionType !== "income" && transactionType !== "expense") {
    return { error: "Selecciona si el movimiento es un ingreso o un gasto.", success: null };
  }

  if (!description.trim() || description.length > 120) {
    return { error: "Escribe una descripción de hasta 120 caracteres.", success: null };
  }

  if (
    !/^\d+(?:\.\d{1,2})?$/.test(amountValue) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 999999999999.99
  ) {
    return { error: "Ingresa un valor mayor que cero y con máximo dos decimales.", success: null };
  }

  if (
    !accountId ||
    !categoryId ||
    !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== transactionDate
  ) {
    return { error: "Completa la cuenta, categoría y fecha del movimiento.", success: null };
  }
  if (notes.length > 500) {
    return { error: "La nota puede tener máximo 500 caracteres.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);

  const [{ data: account, error: accountError }, { data: category, error: categoryError }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id,currency_code")
        .eq("id", accountId)
        .eq("is_archived", false)
        .maybeSingle(),
      supabase
        .from("categories")
        .select("id,kind")
        .eq("id", categoryId)
        .maybeSingle(),
    ]);

  if (accountError) {
    throw new Error(`No se pudo verificar la cuenta: ${accountError.message}`);
  }
  if (categoryError) {
    throw new Error(`No se pudo verificar la categoría: ${categoryError.message}`);
  }
  if (!account) {
    return { error: "La cuenta seleccionada no está disponible.", success: null };
  }
  if (!category || category.kind !== transactionType) {
    return { error: "Selecciona una categoría del tipo de movimiento correcto.", success: null };
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    account_id: account.id,
    category_id: category.id,
    transaction_type: transactionType,
    description,
    amount,
    currency_code: account.currency_code,
    transaction_date: transactionDate,
    notes: notes || null,
  });

  if (error) {
    throw new Error(`No se pudo guardar el movimiento: ${error.message}`);
  }

  revalidatePath("/dashboard");
  return { error: null, success: "Movimiento guardado correctamente." };
}

export async function updateTransaction(
  _previousState: MovementActionState,
  formData: FormData,
): Promise<MovementActionState> {
  const transactionId = getValue(formData, "transaction_id");
  const transactionType = getValue(formData, "transaction_type");
  const description = getValue(formData, "description");
  const amountValue = getValue(formData, "amount");
  const accountId = getValue(formData, "account_id");
  const destinationAccountId = getValue(formData, "destination_account_id");
  const categoryId = getValue(formData, "category_id");
  const transactionDate = getValue(formData, "transaction_date");
  const notes = getValue(formData, "notes");
  const amount = Number(amountValue);
  const parsedDate = new Date(`${transactionDate}T00:00:00.000Z`);

  if (!/^[\da-f-]{36}$/i.test(transactionId)) {
    return { error: "No se encontró el movimiento que quieres editar.", success: null };
  }
  if (!["income", "expense", "transfer"].includes(transactionType)) {
    return { error: "Selecciona un tipo de movimiento válido.", success: null };
  }
  if (!description.trim() || description.length > 120) {
    return { error: "Escribe una descripción de hasta 120 caracteres.", success: null };
  }
  if (
    !/^\d+(?:\.\d{1,2})?$/.test(amountValue) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 999999999999.99
  ) {
    return { error: "Ingresa un valor mayor que cero y con máximo dos decimales.", success: null };
  }
  if (
    !accountId ||
    !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== transactionDate ||
    notes.length > 500
  ) {
    return { error: "Revisa la cuenta, fecha y nota del movimiento.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const [{ data: account, error: accountError }, { data: category, error: categoryError }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id,currency_code")
        .eq("id", accountId)
        .eq("is_archived", false)
        .maybeSingle(),
      transactionType === "transfer" || !categoryId
        ? Promise.resolve({ data: null, error: null })
        : supabase.from("categories").select("id,kind").eq("id", categoryId).maybeSingle(),
    ]);

  if (accountError) throw new Error(`No se pudo verificar la cuenta: ${accountError.message}`);
  if (categoryError) {
    throw new Error(`No se pudo verificar la categoría: ${categoryError.message}`);
  }
  if (!account) {
    return { error: "La cuenta seleccionada no está disponible.", success: null };
  }

  let destinationId: string | null = null;
  if (transactionType === "transfer") {
    if (!/^[\da-f-]{36}$/i.test(destinationAccountId) || destinationAccountId === accountId) {
      return { error: "Selecciona una cuenta de destino diferente.", success: null };
    }
    const { data: destination, error: destinationError } = await supabase
      .from("accounts")
      .select("id,currency_code")
      .eq("id", destinationAccountId)
      .eq("is_archived", false)
      .maybeSingle();
    if (destinationError) {
      throw new Error(`No se pudo verificar la cuenta de destino: ${destinationError.message}`);
    }
    if (!destination || destination.currency_code !== account.currency_code) {
      return {
        error: "La cuenta de destino debe estar disponible y usar la misma moneda.",
        success: null,
      };
    }
    destinationId = destination.id;
  } else if (categoryId && (!category || category.kind !== transactionType)) {
    return { error: "Selecciona una categoría del tipo de movimiento correcto.", success: null };
  }

  const { data, error } = await supabase
    .from("transactions")
    .update({
      account_id: account.id,
      destination_account_id: destinationId,
      category_id: transactionType === "transfer" ? null : category?.id ?? null,
      transaction_type: transactionType,
      description,
      amount,
      currency_code: account.currency_code,
      transaction_date: transactionDate,
      notes: notes || null,
    })
    .eq("id", transactionId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`No se pudo actualizar el movimiento: ${error.message}`);
  if (!data) {
    return { error: "El movimiento ya no existe o no tienes permiso para editarlo.", success: null };
  }

  revalidatePath("/dashboard");
  return { error: null, success: "Movimiento actualizado." };
}

export async function deleteTransaction(
  transactionId: string,
): Promise<{ deleted: FinanceTransaction | null; error: string | null }> {
  if (!/^[\da-f-]{36}$/i.test(transactionId)) {
    return { deleted: null, error: "No se encontró el movimiento que quieres eliminar." };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { error: recurringSchemaError } = await supabase
    .from("recurring_transactions")
    .select("id")
    .limit(1);
  const hasRecurringSchema = !isMissingRecurringTable(recurringSchemaError);
  if (recurringSchemaError && hasRecurringSchema) {
    throw new Error(
      `No se pudo verificar el esquema de recurrencias: ${recurringSchemaError.message}`,
    );
  }
  const deleteQuery = supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", user.id);
  const { data, error } = hasRecurringSchema
    ? await deleteQuery
        .select(
          "id,account_id,destination_account_id,category_id,transaction_type,description,amount,currency_code,transaction_date,notes,recurring_rule_id,recurrence_due_date",
        )
        .maybeSingle()
    : await deleteQuery
        .select(
          "id,account_id,destination_account_id,category_id,transaction_type,description,amount,currency_code,transaction_date,notes",
        )
        .maybeSingle();

  if (error) {
    throw new Error(`No se pudo eliminar el movimiento: ${error.message}`);
  }
  if (!data) {
    return {
      deleted: null,
      error: "El movimiento ya no existe o no tienes permiso para eliminarlo.",
    };
  }

  revalidatePath("/dashboard");
  return { deleted: data, error: null };
}

export async function restoreTransaction(
  transaction: FinanceTransaction,
): Promise<{ error: string | null }> {
  if (
    !/^[\da-f-]{36}$/i.test(transaction.id) ||
    !/^[\da-f-]{36}$/i.test(transaction.account_id) ||
    typeof transaction.description !== "string" ||
    !transaction.description.trim() ||
    transaction.description.length > 120 ||
    !["income", "expense", "transfer"].includes(transaction.transaction_type) ||
    typeof transaction.currency_code !== "string" ||
    !/^[A-Z]{3}$/.test(transaction.currency_code) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(transaction.transaction_date) ||
    (transaction.notes !== null && typeof transaction.notes !== "string") ||
    (typeof transaction.notes === "string" && transaction.notes.length > 500)
  ) {
    return { error: "No se pudo restaurar el movimiento eliminado." };
  }

  const amount = Number(transaction.amount);
  const parsedDate = new Date(`${transaction.transaction_date}T00:00:00.000Z`);
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 999999999999.99 ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== transaction.transaction_date
  ) {
    return { error: "Los datos del movimiento no son válidos." };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { error: recurringSchemaError } = await supabase
    .from("recurring_transactions")
    .select("id")
    .limit(1);
  const hasRecurringSchema = !isMissingRecurringTable(recurringSchemaError);
  if (recurringSchemaError && hasRecurringSchema) {
    throw new Error(
      `No se pudo verificar el esquema de recurrencias: ${recurringSchemaError.message}`,
    );
  }
  if (transaction.recurring_rule_id) {
    if (
      !/^[\da-f-]{36}$/i.test(transaction.recurring_rule_id) ||
      !hasRecurringSchema ||
      !transaction.recurrence_due_date ||
      !validDate(transaction.recurrence_due_date)
    ) {
      return { error: "La información de recurrencia del movimiento no es válida." };
    }
    const { data: rule, error: ruleError } = await supabase
      .from("recurring_transactions")
      .select("id")
      .eq("id", transaction.recurring_rule_id)
      .maybeSingle();
    if (ruleError) throw new Error(`No se pudo verificar la recurrencia: ${ruleError.message}`);
    if (!rule) return { error: "La regla recurrente ya no está disponible." };
  }
  const { error } = await supabase.from("transactions").insert({
    id: transaction.id,
    user_id: user.id,
    account_id: transaction.account_id,
    destination_account_id: transaction.destination_account_id ?? null,
    category_id: transaction.category_id,
    transaction_type: transaction.transaction_type,
    description: transaction.description,
    amount,
    currency_code: transaction.currency_code,
    transaction_date: transaction.transaction_date,
    notes: transaction.notes,
    ...(hasRecurringSchema
      ? {
          recurring_rule_id: transaction.recurring_rule_id ?? null,
          recurrence_due_date: transaction.recurrence_due_date ?? null,
        }
      : {}),
  });

  if (error) throw new Error(`No se pudo deshacer la eliminación: ${error.message}`);
  revalidatePath("/dashboard");
  return { error: null };
}

export async function createBudget(
  _previousState: FeatureActionState,
  formData: FormData,
): Promise<FeatureActionState> {
  const categoryId = getValue(formData, "category_id");
  const amountLimit = validAmount(getValue(formData, "amount_limit"));
  if (!/^[\da-f-]{36}$/i.test(categoryId) || amountLimit === null) {
    return { error: "Selecciona una categoría y un límite mensual válido.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const [{ data: category, error: categoryError }, { data: profile, error: profileError }] =
    await Promise.all([
      supabase.from("categories").select("id,name,kind").eq("id", categoryId).maybeSingle(),
      supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
    ]);
  if (categoryError) throw new Error(`No se pudo verificar la categoría: ${categoryError.message}`);
  if (profileError) throw new Error(`No se pudo cargar tu moneda: ${profileError.message}`);
  if (!category || category.kind !== "expense") {
    return { error: "Los presupuestos solo pueden usar categorías de gasto.", success: null };
  }
  if (!profile) throw new Error("No se encontró la moneda de tu perfil.");

  const now = new Date();
  const periodStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const periodEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const periodEnd = `${periodEndDate.getFullYear()}-${String(periodEndDate.getMonth() + 1).padStart(2, "0")}-${String(periodEndDate.getDate()).padStart(2, "0")}`;
  const { error } = await supabase.from("budgets").insert({
    user_id: user.id,
    category_id: category.id,
    name: category.name,
    amount_limit: amountLimit,
    currency_code: profile.currency_code,
    period_type: "monthly",
    period_start: periodStart,
    period_end: periodEnd,
  });
  if (error?.code === "23505") {
    return {
      error: "Ya tienes un presupuesto para esa categoría este mes.",
      success: null,
    };
  }
  if (error) throw new Error(`No se pudo crear el presupuesto: ${error.message}`);

  revalidatePath("/dashboard");
  return { error: null, success: "Presupuesto mensual creado." };
}

export async function createSavingsGoal(
  _previousState: FeatureActionState,
  formData: FormData,
): Promise<FeatureActionState> {
  const name = getValue(formData, "name");
  const description = getValue(formData, "description");
  const targetAmount = validAmount(getValue(formData, "target_amount"));
  const targetDate = getValue(formData, "target_date");
  if (!name || name.length > 80 || description.length > 300 || targetAmount === null) {
    return { error: "Completa un nombre y un monto objetivo válidos.", success: null };
  }
  if (targetDate && !validDate(targetDate)) {
    return { error: "La fecha objetivo no es válida.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("currency_code")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw new Error(`No se pudo cargar tu moneda: ${profileError.message}`);
  if (!profile) throw new Error("No se encontró la moneda de tu perfil.");

  const { error } = await supabase.from("savings_goals").insert({
    user_id: user.id,
    name,
    description: description || null,
    target_amount: targetAmount,
    currency_code: profile.currency_code,
    target_date: targetDate || null,
  });
  if (error) throw new Error(`No se pudo crear la meta: ${error.message}`);

  revalidatePath("/dashboard");
  return { error: null, success: "Meta de ahorro creada." };
}

export async function addGoalContribution(
  _previousState: FeatureActionState,
  formData: FormData,
): Promise<FeatureActionState> {
  const goalId = getValue(formData, "goal_id");
  const amount = validAmount(getValue(formData, "amount"));
  const contributionDate = getValue(formData, "contribution_date");
  const note = getValue(formData, "note");
  if (
    !/^[\da-f-]{36}$/i.test(goalId) ||
    amount === null ||
    !validDate(contributionDate) ||
    note.length > 200
  ) {
    return { error: "Revisa el monto, la fecha y la nota del aporte.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { data: goal, error: goalError } = await supabase
    .from("savings_goals")
    .select("id")
    .eq("id", goalId)
    .eq("status", "active")
    .maybeSingle();
  if (goalError) throw new Error(`No se pudo verificar la meta: ${goalError.message}`);
  if (!goal) return { error: "La meta no existe o no está activa.", success: null };

  const { error } = await supabase.from("goal_contributions").insert({
    user_id: user.id,
    goal_id: goal.id,
    amount,
    contribution_date: contributionDate,
    note: note || null,
  });
  if (error) throw new Error(`No se pudo guardar el aporte: ${error.message}`);

  revalidatePath("/dashboard");
  return { error: null, success: "Aporte registrado." };
}

export async function createRecurringTransaction(
  _previousState: FeatureActionState,
  formData: FormData,
): Promise<FeatureActionState> {
  const description = getValue(formData, "description");
  const transactionType = getValue(formData, "transaction_type");
  const amount = validAmount(getValue(formData, "amount"));
  const accountId = getValue(formData, "account_id");
  const categoryId = getValue(formData, "category_id");
  const frequency = getValue(formData, "frequency");
  const startDate = getValue(formData, "start_date");
  const notes = getValue(formData, "notes");
  if (
    !description ||
    description.length > 120 ||
    !["income", "expense"].includes(transactionType) ||
    amount === null ||
    !/^[\da-f-]{36}$/i.test(accountId) ||
    !/^[\da-f-]{36}$/i.test(categoryId) ||
    !["weekly", "monthly", "yearly"].includes(frequency) ||
    !validDate(startDate) ||
    notes.length > 500
  ) {
    return { error: "Revisa los datos de la recurrencia.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const [{ data: account, error: accountError }, { data: category, error: categoryError }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id,currency_code")
        .eq("id", accountId)
        .eq("is_archived", false)
        .maybeSingle(),
      supabase.from("categories").select("id,kind").eq("id", categoryId).maybeSingle(),
    ]);
  if (accountError) throw new Error(`No se pudo verificar la cuenta: ${accountError.message}`);
  if (categoryError) {
    throw new Error(`No se pudo verificar la categoría: ${categoryError.message}`);
  }
  if (!account || !category || category.kind !== transactionType) {
    return { error: "La cuenta o categoría seleccionada no es válida.", success: null };
  }

  const { error } = await supabase.from("recurring_transactions").insert({
    user_id: user.id,
    account_id: account.id,
    category_id: category.id,
    transaction_type: transactionType,
    description,
    amount,
    currency_code: account.currency_code,
    frequency,
    start_date: startDate,
    next_due_date: startDate,
    notes: notes || null,
    is_active: true,
  });
  if (error) throw new Error(`No se pudo crear la recurrencia: ${error.message}`);

  revalidatePath("/dashboard");
  return { error: null, success: "Movimiento recurrente programado." };
}

export async function stopRecurringTransaction(
  recurringId: string,
): Promise<{ error: string | null }> {
  if (!/^[\da-f-]{36}$/i.test(recurringId)) {
    return { error: "No se encontró la recurrencia." };
  }
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from("recurring_transactions")
    .update({ is_active: false })
    .eq("id", recurringId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`No se pudo detener la recurrencia: ${error.message}`);
  if (!data) return { error: "La recurrencia ya estaba detenida o no existe." };

  revalidatePath("/dashboard");
  return { error: null };
}

export async function registerDueRecurringTransactions(): Promise<{
  count: number;
  error: null;
}> {
  const supabase = await createClient();
  await requireUser(supabase);
  const { data, error } = await supabase.rpc("register_due_recurring_transactions");
  if (error) throw new Error(`No se pudieron registrar los movimientos vencidos: ${error.message}`);
  const count = Number(data);
  if (data === null || !Number.isSafeInteger(count) || count < 0) {
    throw new Error("La respuesta del proceso de recurrencias no es válida.");
  }
  if (count > 0) revalidatePath("/dashboard");
  return { count, error: null };
}
