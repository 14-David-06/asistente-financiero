# Asistente Financiero

Aplicacion web construida con Next.js, React, TypeScript y Node.js.

## Requisitos

- Node.js 20.9 o posterior
- npm

## Desarrollo

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Comandos

```bash
npm run dev    # Servidor de desarrollo
npm run lint   # Revisa el codigo con ESLint
npm run build  # Genera la version de produccion
npm start      # Sirve la version de produccion
```

## Estructura

```text
src/
  app/          Paginas, layouts, estilos y rutas API de Next.js
  components/   Componentes reutilizables de interfaz (crear al necesitarlos)
  lib/          Utilidades y logica compartida (crear al necesitarlas)
  types/        Tipos compartidos (crear al necesitarlos)
public/         Recursos estaticos
```

Las rutas web se definen dentro de `src/app`. Los endpoints del servidor se
implementan con Route Handlers, por ejemplo `src/app/api/health/route.ts`.
El alias `@/*` apunta a `src/*`.

Las variables de entorno locales deben guardarse en `.env.local`; no incluyas
secretos en el repositorio.

## Base de datos Supabase

El esquema inicial está en
[`supabase/migrations/20261212220000_initial_finora_schema.sql`](./supabase/migrations/20261212220000_initial_finora_schema.sql).
Puedes ejecutarlo en **Supabase → SQL Editor → New query**. Crea perfiles,
cuentas, categorías, movimientos, presupuestos y metas de ahorro; activa RLS
para que cada usuario solo pueda acceder a sus propios datos. Al registrarse
un usuario de Supabase Auth, también se crea su perfil y sus categorías
iniciales. La moneda predeterminada es `COP`.

Ejecuta este esquema una sola vez por proyecto Supabase. La aplicación usa
Supabase Auth y guarda los movimientos desde el panel con la sesión del usuario.

Si ya ejecutaste el esquema inicial, aplica también
[`supabase/migrations/20261212230000_fix_category_color_constraint.sql`](./supabase/migrations/20261212230000_fix_category_color_constraint.sql)
en SQL Editor. Corrige la validación del color de las categorías para que el
trigger de registro pueda crear las categorías iniciales.

Para registrar movimientos desde el panel, aplica además
[`supabase/migrations/20261212230500_seed_default_cash_accounts.sql`](./supabase/migrations/20261212230500_seed_default_cash_accounts.sql).
Añade una cuenta manual “Efectivo” a los perfiles existentes que aún no tengan
cuentas y la crea automáticamente para perfiles nuevos.

Después de aplicar las migraciones, el panel permite guardar ingresos y gastos
con descripción, importe, fecha, cuenta, categoría y nota opcional. También
muestra el resumen del mes y los 50 movimientos recientes; cada movimiento se
puede eliminar desde la lista.

El panel permite descargar un respaldo JSON de todos los datos financieros y
restaurarlo en la misma cuenta. La restauración combina los registros sin
eliminar datos existentes; guarda las copias descargadas en un lugar seguro.
También puedes añadir cuentas desde el formulario de movimientos. Para llenar
un movimiento por voz, di una frase como “Gasto 36 mil en gasolina, categoría
Transporte, cuenta Efectivo, ayer” y revisa los campos antes de guardarlo. La
transcripción usa el reconocimiento del navegador si está disponible; en
iPhone puedes dictar en el campo de texto con el micrófono del teclado. Finora
no envía audio a su servidor ni usa IA generativa, pero la disponibilidad y el
procesamiento del dictado dependen de Safari, del teclado, de la configuración
del dispositivo y, en algunos casos, de una conexión a internet.

## Autenticación

El inicio y la creación de cuentas usan Supabase Auth mediante Server Actions y
sesiones en cookies. El servidor lee `SUPABASE_URL` y
`SUPABASE_PUBLISHABLE_KEY` desde `.env.local`; reinicia `npm run dev` después
de cambiarlas. `SUPABASE_SECRET_KEY` no se usa en el navegador y no debe
publicarse. Para iniciar sesión, utiliza el correo electrónico de la cuenta.

Cuando el registro requiere confirmación por correo, configura en Supabase
Authentication → URL Configuration la URL pública de la aplicación como Site
URL y añade `https://<tu-dominio>/auth/callback` a Redirect URLs.
