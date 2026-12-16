"use server";

import type { AuthError } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type AuthActionState = {
  error: string | null;
  notice: string | null;
};

function getAuthErrorMessage(error: AuthError) {
  switch (error.code) {
    case "invalid_credentials":
      return "El correo o la contraseña no son correctos.";
    case "email_not_confirmed":
      return "Confirma tu correo electrónico antes de iniciar sesión.";
    case "user_already_exists":
    case "email_exists":
      return "Ya existe una cuenta con ese correo.";
    case "weak_password":
      return "La contraseña no cumple los requisitos de seguridad.";
    default:
      return error.message;
  }
}

function readCredentials(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    password.length < 8
  ) {
    return null;
  }

  return { email: email.trim(), password };
}

export async function signIn(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const credentials = readCredentials(formData);
  if (!credentials) {
    return {
      error: "Ingresa un correo válido y una contraseña de al menos 8 caracteres.",
      notice: null,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(credentials);

  if (error) {
    return { error: getAuthErrorMessage(error), notice: null };
  }

  redirect("/dashboard");
}

export async function signUp(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const credentials = readCredentials(formData);
  const fullName = formData.get("name");

  if (!credentials || typeof fullName !== "string" || !fullName.trim()) {
    return {
      error: "Completa tu nombre, un correo válido y una contraseña de al menos 8 caracteres.",
      notice: null,
    };
  }

  const supabase = await createClient();
  const requestHeaders = await headers();
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    requestHeaders.get("x-forwarded-protocol") ??
    "https";
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host");
  const emailRedirectTo = host
    ? `${protocol}://${host}/auth/callback`
    : undefined;
  const { data, error } = await supabase.auth.signUp({
    ...credentials,
    options: {
      data: { full_name: fullName.trim() },
      emailRedirectTo,
    },
  });

  if (error) {
    return { error: getAuthErrorMessage(error), notice: null };
  }

  if (data.session) {
    redirect("/dashboard");
  }

  return {
    error: null,
    notice: "Revisa tu correo para confirmar la cuenta y luego inicia sesión.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(`No se pudo cerrar la sesión: ${error.message}`);
  }

  redirect("/login");
}
