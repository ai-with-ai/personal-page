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
3. Fill in the build settings:

   | Setting | Value |
   |---------|-------|
   | Root directory | `/` |
   | Node.js | 22 / latest LTS |
   | Install | `npm install` |
   | Build | `npm run build` |
   | Start | `npm run serve:ssr:portfolio` |

4. Add the environment variables in the panel: `ANTHROPIC_API_KEY`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `NODE_ENV=production` (and optionally `LOG_LEVEL`). `PORT` is normally provided by Hostinger. **[confirmar]**
5. Edit `angular.json` → `allowedHosts` (SSR): replace `*.vercel.app` with the real domain.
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
