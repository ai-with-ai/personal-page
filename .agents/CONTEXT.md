# Project Context — decisiones y estado

Qué hay en el proyecto y por qué, para no re-explicarlo en cada sesión. Si algo aquí contradice el código, manda el código: corrige este archivo.

Las marcas **[confirmar]** son cosas que se deducen del código o de lo que se espera de Hostinger, pero que no se han comprobado en el servicio real.

## 1. Alcance

Este repo (`ai-with-ai/personal-page`) es el **portfolio público**: home, CV, proyectos, blog bilingüe y chat IA sobre el CV. Edición solo para ADMIN. No usa base de datos ni guarda nada en disco que importe.

La contabilidad (facturas, modelos fiscales, usuarios, MySQL) es otra app en **su propio repo**, `ai-with-ai/accounting`. Antes vivían juntas en el monorepo `ai-with-ai/personal`, que ya no se usa.

| | Valor |
|---|---|
| Puerto dev / SSR | 4200 / 4000 (`PORT`) |
| Servidor | Express (`src/server.ts`): API + SSR de Angular |
| Hosting | Hostinger, despliegue automático desde GitHub |
| Necesita | Nada de BD ni disco persistente |

- La contabilidad va en un **subdominio** (`accounting.mi-nuevo-portfolio.com`, dominio provisional). El portfolio la enlaza como web externa (`ACCOUNTING_URL` en `src/app/site.ts`) y la contabilidad enlaza de vuelta.
- StatsForBetting (Java, `www.statsforbetting.com`) es una app aparte.
- **Esta app y `accounting` deben tener `JWT_SECRET` distintos.** Con el mismo, un token del admin del portfolio sería válido en contabilidad.

## 2. Despliegue y entornos

- **"Despliega" = local**: `npm start` en el puerto 4200. Producción solo si se pide explícitamente.
- **Producción: Hostinger, auto-deploy desde GitHub.** Procedimiento en `.agents/skills/deploy/SKILL.md` y `.agents/workflows/deploy-hostinger.md`. Resumen: el servicio de Hostinger se conecta a este repo y a una rama, ejecuta `npm install` + `npm run build` y debe **arrancar** `dist/personal-page/server/server.mjs`. Dominio actual: `wittybuilder.com`.
- **Primer despliegue (2026-12-10): 503.** El build iba bien, pero el log decía `Application type: not specified`, `Entry file: none`, `Mode: publish` y `Runtime: Bun`: Hostinger publicó `dist` como sitio estático y no arrancó ningún servidor. Hay que fijar tipo Node.js, entry file `dist/personal-page/server/server.mjs`, runtime Node 22 y un modo que ejecute la app. **[confirmar]** los nombres exactos de las opciones del panel.
- **Variables de entorno**: en producción se definen en el panel de Hostinger, no hay `.env`. Las que usa el código: `ANTHROPIC_API_KEY`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `PORT`, `LOG_LEVEL`, `NODE_ENV`.
- **Arranque**: `src/server.ts` solo hace `listen` si el archivo se ejecuta directamente (`isMainModule`) o existe `pm_id`. Hay que arrancarlo con `node dist/personal-page/server/server.mjs`; si Hostinger lo importa desde otro punto de entrada (verificado en local: al cargarlo con `import()` no abre el puerto), no escuchará. **Confirmado (2026-12-10):** Hostinger carga el entry file con su propio wrapper y da "App did not call listen() within 3 seconds". Solución: entry file `start.mjs`, que define `pm_id` y luego importa el bundle.
- **`allowedHosts` en `angular.json`** es `["localhost", "wittybuilder.com", "www.wittybuilder.com"]`. Cualquier otro host recibe un 400 del SSR (verificado en local). Al cambiar al dominio definitivo hay que añadirlo.
- **Escritura en disco (pendiente de decidir).** `READ_ONLY_FS` solo se activa con `process.env.VERCEL`, así que en Hostinger será `false` y los endpoints `/api/blog/save|delete|new` y `/api/cv/section` escribirían en disco. En cada despliegue el sitio se reconstruye desde Git, así que **lo editado en producción se pierde** si no se commitea. Recomendación: editar en local, hacer commit y dejar que el auto-deploy publique. Si se quiere seguir bloqueando la escritura en producción, hay que cambiar la condición de `READ_ONLY_FS` (p. ej. `NODE_ENV === 'production'`). **[confirmar]**
- `vercel.json` y `api/index.mjs` ya se han borrado. Queda la referencia a `VERCEL` en `src/env.ts` (comentario) y `src/server.ts` (`READ_ONLY_FS`, ver punto anterior).
- En dev se desactiva la verificación TLS (`NODE_TLS_REJECT_UNAUTHORIZED=0`) por el proxy corporativo. Nunca en producción.

## 3. Autenticación

- Login solo del admin, por variables de entorno (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`). No hay base de datos.
- Token propio (`src/auth/token.ts`) firmado con `JWT_SECRET`.
- Rate limit de login en memoria (se pierde al reiniciar).

## 4. Claude API

- Modelo en todos los endpoints: `claude-haiku-4-5-20251001` (chat y traducción). Decisión del dueño: Haiku "de momento"; se probó Sonnet y se revirtió. Si se cambia, hay 3 literales en `src/server.ts`.
- **El chat NO es RAG** pese a lo que dice el skill `claude-api-portfolio`: el CV entero se inyecta en el system prompt. Historial limitado a los últimos 10 mensajes. El prompt está en español y responde en el idioma del visitante.
- **Una sola fuente del CV**: `public/i18n/{en,es}.json`, sección `CV`. La página `/cv` y el chat leen lo mismo; el chat lo construye en cada petición con `src/chat/cv-context.ts`. `POST /api/chat` acepta `lang` (`en`/`es`, por defecto `es`, lista blanca). Editar el CV (`/api/cv/section` o a mano) actualiza también el chat. `CV.CONTACT` y `CV.OTHER_INFO` existen para el chat y la página no los usa.
- Pendiente menor: nombre, email y LinkedIn siguen escritos a mano en `cv.component.html`; podrían leerse de `CV.CONTACT`.

## 5. Blog

- Posts en `content/blog/{en,es}/YYYY-MM-DD-slug.md`. Cada post existe en **ambos idiomas** con el mismo slug.
- Tras guardar/crear/borrar se ejecuta `node scripts/build-blog.mjs` (síncrono con `execSync`). También corre en `npm start` y `npm run build`, así que el build de Hostinger regenera los índices.
- `translate` traduce el post entero; `translate-diff` traduce solo los bloques (separados por línea en blanco) que cambiaron y los fusiona en la otra versión.
- Editor TipTap en el cliente, guarda markdown.
- El post nuevo se crea con título vacío y `published: false` (borrador): se publica a mano al terminarlo.

## 6. Logging

- `pino` con child loggers por módulo (`auth`, `blog`, `chat`, resto en `logger`).
- Buffer circular de 500 entradas en memoria, expuesto en `GET/DELETE /api/logs` (solo ADMIN) y mostrado en el panel de logs.
- Seguir el checklist del skill `pino-logger` en cada endpoint nuevo.

## 7. Cosas a no hacer

- No asumir que el disco de producción es persistente: se reconstruye en cada despliegue.
- No compartir `JWT_SECRET` con `accounting`, ni copiar allí `.env*` de esta app (ni al revés).
- No volver a meter lógica de contabilidad aquí: es lo que se separó.
- No commitear `.env*` ni secretos; en producción van en el panel de Hostinger.
- No ejecutar scripts de producción ni desplegar sin petición explícita.
