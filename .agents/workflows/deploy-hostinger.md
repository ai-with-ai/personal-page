---
description: Automatic deploy of the Angular 21 SSR portfolio to Hostinger from GitHub on every push to main
---

# Deploy Hostinger — Angular 21 SSR

Hostinger's website service builds and publishes the site every time the configured branch of the GitHub repository changes. This repo needs no deploy workflow of its own.

> **[confirmar]** marks details that depend on the Hostinger plan/panel and must be checked the first time.

## Prerequisites

- Repo `ai-with-ai/personal-page` on GitHub, with `main` pushed.
- Hostinger plan with Node.js application support (SSR). **[confirmar]**
- Domain attached to the Hostinger site.

## One-time setup

1. In the Hostinger panel, create the site/Node.js app **from GitHub** and authorize access to `ai-with-ai/personal-page`.
2. Select the branch to deploy (`main`) and enable automatic deploy on push.
3. Fill in the build settings (field names as printed in the Hostinger build log):

   | Field | Value |
   |-------|-------|
   | Application type | **Node.js** (the log said `not specified`: nothing is started) |
   | Runtime | **Node** 22 (the log auto-detected `Bun`) |
   | Package manager | `npm` |
   | Build command | `npm run build` |
   | Output directory | `dist` |
   | Entry file | `start.mjs` (sets `pm_id` and loads `dist/personal-page/server/server.mjs`; loading the bundle directly never calls `listen()`) |
   | Mode | One that runs the app, not `publish` (static copy to `public_html`) |

   A build log with `Application type: not specified`, `Entry file: none` and `Mode: publish` ends in a **503**: the site is published as static files and no server runs. **[confirmar]** the exact panel labels to change these three.

4. Add the environment variables in the panel: `ANTHROPIC_API_KEY`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `NODE_ENV=production`, and `pm_id=1` (safeguard so the server listens when Hostinger loads the entry file itself). Optionally `LOG_LEVEL`. `PORT` is normally provided by Hostinger. The log shows `no .env file`, which is expected. **[confirmar]**
5. `angular.json` → `allowedHosts` (SSR) already lists `localhost`, `wittybuilder.com` and `www.wittybuilder.com`. Add the final domain when it changes.
6. Check `ACCOUNTING_URL` in `src/app/site.ts`.

## Everyday flow

```
edit locally → npm start (check on :4200) → git commit → git push origin main
              → Hostinger builds and publishes
```

Blog posts and CV changes are made **locally**, committed and pushed. Edits made through the admin UI on the live site are written to a disk that is rebuilt on every deploy, so they are lost (see `.agents/CONTEXT.md` §2).

## Optional: CI before deploy

Hostinger deploys on push regardless of tests. To catch failures first, use `angular-github-ci.md` on pull requests and merge to `main` only when green. The deploy itself stays in Hostinger.

## Rollback

```bash
git revert <commit>
git push origin main
```

Or redeploy an earlier commit from the Hostinger panel if it offers that. **[confirmar]**
