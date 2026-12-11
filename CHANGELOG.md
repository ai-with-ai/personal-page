# Changelog

Registro técnico de cambios significativos de la aplicación. Solo visible para el admin (`/changelog`).
Las novedades para visitantes van aparte, en `content/news/{es,en}.md` (`/news`).

La versión coincide con la rama de release `pp/<versión>`.

## [26.12.3] — 2026-12-11

### Corregido
- Vulnerabilidades de dependencias (escaneo de Hostinger: 45; `npm audit`: 16 → 0). `@anthropic-ai/sdk` `^0.90.0` → `^0.91.1`. Las transitivas (`tar`, `undici`, `css-what`, `minimatch`, `glob`, `@sigstore/core`, `@sigstore/verify`) se fuerzan con `overrides` en `package.json`. Vienen de `@angular/cli` y `@angular/build`, cuyo arreglo oficial exigiría Angular 22. Revisar y quitar los `overrides` al migrar a Angular 22.

## [26.12.2] — 2026-12-11

### Cambiado
- Cabecera más alta: nueva variable CSS `--site-header-height` (5rem, en `src/styles.css`) en lugar del `h-16`/`64px` fijo. La usan la cabecera, el `padding-top` del `<main>` (`app.html`), el panel de logs y la barra del editor del blog.
- Logo rediseñado (`public/images/cep-terminal.svg`, terminal con lluvia de código), ahora a 60 px, y nuevo `favicon.ico`.

## [26.12.1] — 2026-12-11

### Añadido
- Página `/changelog` (solo admin, enlace junto a CV): muestra este fichero, servido por `GET /api/changelog` con token de admin. Se renderiza en build dentro del bundle del servidor (`src/generated/changelog.ts`), nunca en el del navegador.
- Página pública `/news` ("Novedades") con novedades orientadas al visitante, en español e inglés (`content/news/{es,en}.md`), enlazada desde el footer.
- Versión de la aplicación en el footer, tomada de la rama `pp/<versión>` (`scripts/build-site-meta.mjs` → `src/app/version.ts`, commiteado).
- Skill `/deploy-prod` (`.claude/skills/deploy-prod/`): proceso de release a producción.

### Cambiado
- Logo de la cabecera: `public/images/cep-terminal.svg` en lugar del texto `<Carlos />`. Nuevo `favicon.ico` (16/32/48 px).
- Título de la home y `og:title`: "Carlos Esteban Peña | Senior Software Engineer".
- Dependencias: todos los paquetes `@angular/*` alineados (framework `^21.2.27`, `ssr`/`build`/`cli` `^21.2.33`) y `package-lock.json` regenerado. El PR de `hostinger[bot]` (#1) subió solo parte de ellos sin actualizar el lock, y `npm install` fallaba con ERESOLVE. Vulnerabilidades de `npm audit`: 87 → 16.

### Corregido
- Los tests (Vitest) fallaban con "failed to find the runner" al lanzarse desde `c:\` en minúscula; se lanzan desde `C:\`.

## [26.12.0] — 2026-12-10

### Añadido
- `start.mjs`: entry file para Hostinger. Define `pm_id` para que el servidor llame a `listen()` al cargarse desde el wrapper de Hostinger.
- Aviso en el log de arranque si faltan variables de entorno obligatorias (solo nombres, nunca valores).

### Cambiado
- Proyecto Angular renombrado de `portfolio` a `personal-page`; el build sale en `dist/personal-page/`. Script `serve:ssr:portfolio` → `serve:ssr`.
- `allowedHosts` del SSR incluye `wittybuilder.com` y `www.wittybuilder.com`.
- El build instala devDependencies aunque `NODE_ENV=production`.

### Eliminado
- Restos de Vercel: `vercel.json` y `api/index.mjs`.

### Despliegue
- Producción en Hostinger (`wittybuilder.com`), auto-deploy desde `main`. Preajuste Express, entry file `start.mjs`.

## Anterior (sin versión)

- **2026-12-10** — Repo independiente (`ai-with-ai/personal-page`); la contabilidad pasa a `ai-with-ai/accounting`. Se quita del índice del blog el post de prueba `new-post-12`.
- **2026-11-15** — Una sola fuente de CV para la página y el chat; los posts nuevos empiezan como borrador. Autenticación por perfiles.
- **2026-11-07** — Plantillas externas en los componentes, nueva tarjeta de proyecto, mejoras del blog.
- **2026-05-23** — El título del post se guarda al editar.
- **2026-05-16** — Editor TipTap con guardado bilingüe y alineación de texto.
- **2026-05-11** — Iconos del CV (Solar Duotone + logos de marcas), mejoras de la landing y el CV, agente de SEO.
