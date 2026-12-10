# Tech Stack

App Angular 21 + Express: el portfolio público (`ai-with-ai/personal-page`). La contabilidad está en otro repo (`ai-with-ai/accounting`).

Fuente original: `package.json` y `src/server.ts`. Las versiones son los rangos declarados, no lo instalado. Para decisiones y estado, ver `CONTEXT.md`.

## Frontend

| Pieza | Tecnología | Notas |
|-------|-----------|-------|
| Framework | Angular 21 (`^21.2`) | Standalone, SSR con `@angular/ssr` |
| Lenguaje | TypeScript `~5.9` | |
| Estilos | Tailwind CSS v4 (`^4.2`) | Compilado con `@tailwindcss/cli` a `src/tailwind.output.css` |
| i18n | `@ngx-translate` v17 | Textos en `public/i18n/{en,es}.json` |
| Animación | GSAP `^3.15` | |
| Editor del blog | TipTap v3 + `tiptap-markdown` | Tablas y alineación de texto; guarda markdown |
| Reactividad | RxJS `~7.8` + Signals | |

## Backend

| Pieza | Tecnología | Notas |
|-------|-----------|-------|
| Servidor | Express 5 (`^5.1`) | Un único `src/server.ts` sirve la API y el SSR de Angular |
| Runtime | Node.js | `@types/node` 20; versión exacta en Hostinger **por confirmar** |
| IA | `@anthropic-ai/sdk` `^0.90` | Modelo `claude-haiku-4-5-20251001` |
| Logging | `pino` 10 + `pino-pretty` | Buffer circular de 500 entradas en memoria |
| Config | `dotenv` | Cargado desde `src/env.ts`; en producción, variables del panel de Hostinger |
| Auth | Propia (`src/auth/token.ts`) | Token firmado con `JWT_SECRET`; login solo del admin por variables de entorno |
| Rate limit | Propio, en memoria | Solo en login |

Sin base de datos.

## Contenido

| Pieza | Tecnología |
|-------|-----------|
| Blog | Archivos `.md` en `content/blog/{en,es}/` |
| Parseo | `gray-matter` (front matter) + `marked` |
| Build | `scripts/build-blog.mjs` (se ejecuta en `npm start` y `npm run build`) |

No hay MDX real: no existe dependencia de MDX, solo Markdown.

## Testing y calidad

- Vitest 4 + jsdom, lanzado con `ng test`.
- Prettier 3 para formato. No hay ESLint declarado en `package.json`.

## Scripts

| Comando | Qué hace |
|---------|----------|
| `npm start` | Construye el blog y arranca Tailwind en watch + `ng serve` (puerto 4200) |
| `npm run build` | Blog + Tailwind + `ng build` |
| `npm run blog:build` | Solo el blog |
| `npm test` | Tests |
| `npm run serve:ssr:portfolio` | Ejecuta el build SSR (`dist/portfolio/server/server.mjs`, puerto `PORT` o 4000) |

## Hosting

| Entorno | Estado |
|---------|--------|
| Local | `npm start` en el puerto 4200 |
| Hostinger | Producción en `wittybuilder.com`. Despliegue automático desde GitHub (rama `main`). Build `npm run build`; entry file `dist/portfolio/server/server.mjs`, tipo Node.js, runtime Node 22 (el panel autodetectó Bun y modo `publish`, que no arrancan el servidor). **[confirmar]** las opciones exactas del panel |

Pendiente de limpiar tras migrar: `vercel.json`, `api/index.mjs` y la comprobación de `VERCEL` en `src/server.ts` (ver `CONTEXT.md` §2).

No hay Docker ni CI propio en el repo. `.agents/workflows/` tiene plantillas de CI, pero no hay `.github/workflows` activo.

## Discrepancias pendientes

- "Semantic search" figura como objetivo, pero no hay endpoint ni dependencia que lo implemente.
- El contenido de los skills `claude-api-portfolio` y `mdx-blog-angular` puede seguir describiendo RAG, semantic search y MDX: el chat inyecta el CV completo en el prompt y el blog es Markdown plano. No se han revisado por dentro.
- `.agents/CONCEPTS.md` usa como ejemplos nombres de piezas ya eliminadas (`java-spring-ddd`, `backend-ddd-lead`, `ddd-layer-rules`); es una guía genérica y no se tocó.

## Otras apps del ecosistema

| App | Stack | Dónde |
|-----|-------|-------|
| Accounting | Angular 21 + Express + MySQL | Repo `ai-with-ai/accounting`, subdominio propio |
| StatsForBetting | Spring 4 MVC, Spring Security, Hibernate, jQuery, MySQL, Maven (según el CV) | www.statsforbetting.com |
