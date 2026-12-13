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
