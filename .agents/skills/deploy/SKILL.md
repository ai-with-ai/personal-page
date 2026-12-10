---
name: deploy
description: Triggered when the user asks to deploy, publish, or ship the portfolio. Covers two targets: local (delegates to the local-dev skill) and production (Hostinger, automatic deploy from GitHub). Guides the user through the prerequisites, environment variables and verification.
---

# Deploy — Portfolio Deployment

This skill activates when the user wants to deploy the portfolio (`ai-with-ai/personal-page`) to any environment.

> **Rule:** "deploy" means **local** (`npm start`, port 4200) unless the user explicitly asks for production.

## When to Activate

Trigger this skill when the user says things like:
- "deploy the project" / "despliega"
- "deploy to Hostinger"
- "ship it" / "publish the app"
- "push to production"
- "how do I deploy?"
- "deploy locally" / "run locally" (→ routes to local target)
- Any request to release, publish, or make the portfolio accessible

---

## Deployment Targets

Ask the user which target they want if it is not clear:

| Target | Command to trigger | What it does |
|--------|-------------------|--------------|
| **Local** (default) | "deploy" / "deploy locally" / "run locally" | Dev server at http://localhost:4200 |
| **Production** | "deploy to production" / "deploy to Hostinger" / "ship" | Live site on Hostinger, built automatically from GitHub |

---

## Target A — Local Deployment

**Delegate entirely to the `local-dev` skill.**

Tell the user:
> "For local deployment I'll run the `local-dev` skill."

Then execute every step defined in `.agents/skills/local-dev/SKILL.md` exactly as written. Do not duplicate or summarize those steps here.

---

## Target B — Production Deployment (Hostinger)

Production uses the **Hostinger website service that deploys automatically from a GitHub repository**: every push to the configured branch triggers a new build and release. There is no GitHub Actions deploy step and no deploy token in this repo.

> Items marked **[confirmar]** depend on the exact Hostinger plan/panel and have not been checked against the real service. Verify them in the Hostinger panel the first time and update this file.

Full reference: `.agents/workflows/deploy-hostinger.md`.

### Step 1 — Prerequisites (once)

- The repo `ai-with-ai/personal-page` exists on GitHub and the branch to deploy is pushed (`main`).
- The Hostinger plan supports **Node.js applications with SSR**, not only static sites. **[confirmar]**
- The domain is attached to the Hostinger site.

### Step 2 — Connect Hostinger to GitHub (once)

In the Hostinger panel, create the website/Node.js app from the GitHub repository and choose the branch. Use these settings **[confirmar los nombres de los campos]**:

| Setting | Value |
|---------|-------|
| Repository / branch | `ai-with-ai/personal-page` · `main` |
| Root directory | `/` (the repo root is the app) |
| Node.js version | 22 (or the latest LTS Hostinger offers) |
| Install command | `npm install` |
| Build command | `npm run build` |
| Start command | `npm run serve:ssr:portfolio` (runs `node dist/portfolio/server/server.mjs`) |
| Port | Whatever Hostinger assigns, passed as `PORT` (the app reads `process.env.PORT`, default 4000) |

The server only calls `listen` when the file is run directly (`isMainModule`) or `pm_id` is set. The start command above satisfies that; do not point Hostinger at a different entry file.

### Step 3 — Environment variables (in the Hostinger panel)

| Variable | Value |
|----------|-------|
| `ANTHROPIC_API_KEY` | Anthropic console → API Keys |
| `JWT_SECRET` | Long random string. **Different from `accounting`'s** |
| `ADMIN_USERNAME` | Admin login |
| `ADMIN_PASSWORD_HASH` | Hash of the admin password (never the plain password) |
| `NODE_ENV` | `production` |
| `LOG_LEVEL` | Optional (`info` by default) |

Never commit `.env*`. Never set `NODE_TLS_REJECT_UNAUTHORIZED=0` in production.

### Step 4 — Code settings to check before the first deploy

1. **`allowedHosts`** in `angular.json` (SSR section) is `["localhost", "*.vercel.app"]`. Add the real domain (e.g. `www.mi-nuevo-portfolio.com`) and drop `*.vercel.app`, or SSR will reject requests.
2. **`READ_ONLY_FS`** in `src/server.ts` is only on when `VERCEL` is set. On Hostinger the write endpoints (`/api/blog/save|delete|new`, `/api/cv/section`) will be active, and whatever they write is lost on the next deploy. Decide whether to keep them off in production (see `CONTEXT.md` §2).
3. **`ACCOUNTING_URL`** in `src/app/site.ts` must point to the real accounting subdomain.

### Step 5 — Trigger a deploy

```powershell
git push origin main
```

Hostinger detects the push and rebuilds. Follow progress in the Hostinger panel (deployments / build logs). **[confirmar]** whether the push can be disabled or a manual redeploy is needed.

### Step 6 — Verify

1. The deployment shows as successful in the Hostinger panel.
2. Visit the production URL and check: homepage loads, navigation works (SSR + SPA routing), `/blog` lists posts, the Claude chat answers (confirms `ANTHROPIC_API_KEY`).
3. If a page fails, check the application logs in the Hostinger panel.

### Rollback

Revert the bad commit and push (or redeploy a previous commit from the panel if Hostinger offers it **[confirmar]**):

```powershell
git revert <commit>
git push origin main
```

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| Build fails on Hostinger | Missing devDependencies or wrong Node version | Use `npm install` (not `--omit=dev`) and Node 22 |
| App does not respond / 502 | Server not listening (not launched as main module) or wrong port | Start with `npm run serve:ssr:portfolio`; make sure it uses `PORT` |
| SSR returns 400 for the real domain | `allowedHosts` lacks the domain | Add it in `angular.json` and redeploy |
| Chat returns 500 | `ANTHROPIC_API_KEY` missing | Add it in the Hostinger environment variables |
| Admin login fails | `ADMIN_PASSWORD_HASH` or `JWT_SECRET` missing | Add them in the panel |
| Edits made on the live site disappear | Disk is rebuilt on each deploy | Edit locally, commit, push |
| Blog pages missing | `scripts/build-blog.mjs` did not run | `npm run build` already runs it; check the build log |

---

## Related Skills

- **local-dev** — Full local dev server setup (used by Target A above)
- **github-automation** — GitHub repository and Actions configuration
- **claude-api-portfolio** — Claude API runtime config
