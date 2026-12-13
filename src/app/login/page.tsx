"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signUp } from "./actions";
import styles from "./login.module.css";

const initialActionState = { error: null, notice: null };

function BrandMark() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path
          d="M7 22.5 14.5 15l4.8 4.8L26 13"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20.5 13H26v5.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function LoginPage() {
  const [isRegistering, setIsRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [loginState, loginAction, isLoginPending] = useActionState(
    signIn,
    initialActionState,
  );
  const [registerState, registerAction, isRegisterPending] = useActionState(
    signUp,
    initialActionState,
  );
  const actionState = isRegistering ? registerState : loginState;
  const isPending = isRegistering ? isRegisterPending : isLoginPending;

  function switchMode() {
    setIsRegistering((registering) => !registering);
    setNotice("");
  }

  return (
    <main className={styles.page}>
      <section className={styles.visualPanel} aria-label="Bienvenida a Finora">
        <Link className={styles.brand} href="/" aria-label="Finora, inicio">
          <BrandMark />
          <span>finora</span>
        </Link>

        <div className={styles.visualContent}>
          <div className={styles.visualBadge}>
            <span />
            UN PASO MÁS CERCA DE TUS METAS
          </div>
          <h1>
            Lo que sueñas
            <br />
            también se
            <br />
            <span>puede planear.</span>
          </h1>
          <p>
            Un espacio tranquilo para entender tu dinero y darle dirección a lo
            que viene.
          </p>

          <div className={styles.miniChart}>
            <div className={styles.miniChartHeading}>
              <span>Tu progreso, a tu ritmo</span>
              <span className={styles.miniChartPeriod}>6 MESES</span>
            </div>
            <svg
              viewBox="0 0 440 130"
              role="img"
              aria-label="Gráfico ilustrativo de progreso ascendente"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="loginChartFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#d7e5cd" stopOpacity=".25" />
                  <stop offset="100%" stopColor="#d7e5cd" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 105 C35 98 50 76 88 84 S142 99 170 63 S220 72 252 54 S297 67 326 39 S369 51 398 26 S426 28 440 12 V130 H0Z"
                fill="url(#loginChartFill)"
              />
              <path
                d="M0 105 C35 98 50 76 88 84 S142 99 170 63 S220 72 252 54 S297 67 326 39 S369 51 398 26 S426 28 440 12"
                fill="none"
                stroke="#d7e5cd"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx="440" cy="12" r="4" fill="#d7e5cd" />
            </svg>
            <div className={styles.miniChartLabels} aria-hidden="true">
              <span>May</span>
              <span>Jun</span>
              <span>Jul</span>
              <span>Ago</span>
              <span>Sep</span>
              <span>Oct</span>
            </div>
          </div>
        </div>

        <div className={styles.panelFooter}>
          <span>Menos preocupación. Más posibilidades.</span>
          <span>© 2026 Finora</span>
        </div>
        <span className={styles.decorativeCircle} aria-hidden="true" />
      </section>

      <section className={styles.formPanel}>
        <Link className={styles.mobileBrand} href="/" aria-label="Finora, inicio">
          <BrandMark />
          <span>finora</span>
        </Link>
        <div className={styles.formWrap}>
          <div className={styles.formHeading}>
            <p className={styles.eyebrow}>
              {isRegistering ? "EMPIEZA CON BUEN PIE" : "QUÉ BUENO TENERTE AQUÍ"}
            </p>
            <h2>{isRegistering ? "Crea tu cuenta" : "Inicia sesión"}</h2>
            <p>
              {isRegistering
                ? "Un futuro más claro empieza con un primer paso."
                : "Ingresa tus datos para continuar con tus metas."}
            </p>
          </div>

          <form
            className={styles.form}
            action={isRegistering ? registerAction : loginAction}
          >
            {isRegistering && (
              <label className={styles.field}>
                <span>Tu nombre</span>
                <input
                  type="text"
                  name="name"
                  placeholder="¿Cómo te llamas?"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label className={styles.field}>
              <span>Correo electrónico</span>
              <input
                type="email"
                name="email"
                placeholder="tu@correo.com"
                autoComplete="email"
                required
              />
            </label>

            <label className={styles.field}>
              <span>Contraseña</span>
              <span className={styles.passwordWrap}>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Al menos 8 caracteres"
                  autoComplete={isRegistering ? "new-password" : "current-password"}
                  minLength={8}
                  required
                />
                <button
                  className={styles.passwordToggle}
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c5.2 0 8.5 5.3 8.5 5.3a14.5 14.5 0 0 1-3.1 3.5M6.2 6.2C4.4 7.4 3.5 10.3 3.5 10.3S6.8 17 12 17c.8 0 1.6-.2 2.3-.4"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M2.8 12s3.3-6.5 9.2-6.5 9.2 6.5 9.2 6.5-3.3 6.5-9.2 6.5S2.8 12 2.8 12Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r="2.7"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                  )}
                </button>
              </span>
            </label>

            {!isRegistering && (
              <div className={styles.formOptions}>
                <label className={styles.remember}>
                  <input type="checkbox" name="remember" />
                  <span>Recordarme</span>
                </label>
                <button
                  className={styles.forgotButton}
                  type="button"
                  onClick={() =>
                    setNotice("La recuperación de contraseña estará disponible pronto.")
                  }
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            )}

            {(actionState.error || actionState.notice || notice) && (
              <p
                className={`${styles.notice} ${actionState.error ? styles.errorNotice : ""}`}
                role={actionState.error ? "alert" : "status"}
              >
                {actionState.error || actionState.notice || notice}
              </p>
            )}

            <button className={styles.submitButton} type="submit" disabled={isPending}>
              {isPending
                ? "Un momento..."
                : isRegistering
                  ? "Crear cuenta"
                  : "Iniciar sesión"}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className={styles.switchMode}>
            {isRegistering ? "¿Ya tienes una cuenta?" : "¿Aún no tienes cuenta?"}{" "}
            <button type="button" onClick={switchMode}>
              {isRegistering ? "Inicia sesión" : "Crear una cuenta"}
            </button>
          </p>

          <div className={styles.secureNote}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 2.5 3.5 5v4.7c0 3.8 2.6 6.7 6.5 7.8 3.9-1.1 6.5-4 6.5-7.8V5L10 2.5Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="m7.5 9.9 1.7 1.7 3.5-3.7"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Tus datos siempre serán tuyos.
          </div>
          <Link className={styles.backLink} href="/">
            <span aria-hidden="true">←</span> Volver al inicio
          </Link>
        </div>
      </section>
    </main>
  );
}
