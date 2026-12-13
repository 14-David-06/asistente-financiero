import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/login/actions";
import { createClient } from "@/lib/supabase/server";
import styles from "./dashboard.module.css";

async function AuthenticatedDashboard() {
  const supabase = await createClient();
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

  const fullName = user.user_metadata?.full_name;
  const displayName =
    typeof fullName === "string" && fullName.trim()
      ? fullName.trim()
      : user.email ?? "tu cuenta";

  return (
    <>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark} aria-hidden="true">
            ↗
          </span>
          finora
        </Link>
        <form action={signOut}>
          <button className={styles.signOutButton} type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>

      <section className={styles.welcome}>
        <p className={styles.eyebrow}>TU ESPACIO FINANCIERO</p>
        <h1>
          Hola, <span>{displayName}</span>
        </h1>
        <p className={styles.description}>
          Tu sesión está activa. Aquí construiremos tu panel de finanzas
          personales.
        </p>
        <div className={styles.placeholder}>
          <span className={styles.placeholderIcon} aria-hidden="true">
            ✳
          </span>
          <div>
            <h2>Tu camino financiero empieza aquí</h2>
            <p>
              El siguiente paso será conectar tus cuentas y registrar tus
              movimientos.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

function DashboardLoading() {
  return (
    <section className={styles.welcome} aria-live="polite">
      <p className={styles.eyebrow}>TU ESPACIO FINANCIERO</p>
      <h1>Cargando tu espacio...</h1>
    </section>
  );
}

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<DashboardLoading />}>
        <AuthenticatedDashboard />
      </Suspense>
    </main>
  );
}
