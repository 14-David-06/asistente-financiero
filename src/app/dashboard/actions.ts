"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type MovementActionState = {
  error: string | null;
  success: string | null;
};

export type AccountActionState = {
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

  if (!name || name.length > 80) {
    return { error: "Escribe un nombre de cuenta de hasta 80 caracteres.", success: null };
  }
  if (!isAccountType(accountType)) {
    return { error: "Selecciona un tipo de cuenta válido.", success: null };
  }
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    return { error: "Escribe un código de moneda de tres letras, como COP.", success: null };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { error } = await supabase.from("accounts").insert({
    user_id: user.id,
    name,
    account_type: accountType,
    currency_code: currencyCode,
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

  if (!description || description.length > 120) {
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

export async function deleteTransaction(
  _previousState: { error: string | null },
  formData: FormData,
): Promise<{ error: string | null }> {
  const transactionId = getValue(formData, "transaction_id");
  if (!transactionId) {
    return { error: "No se encontró el movimiento que quieres eliminar." };
  }

  const supabase = await createClient();
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`No se pudo eliminar el movimiento: ${error.message}`);
  }
  if (!data) {
    return { error: "El movimiento ya no existe o no tienes permiso para eliminarlo." };
  }

  revalidatePath("/dashboard");
  return { error: null };
}
