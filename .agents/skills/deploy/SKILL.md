---
name: deploy
description: Triggered when the user asks to deploy, publish, or ship the portfolio. Covers two targets: local (delegates to the local-dev skill) and production (Hostinger, automatic deploy from GitHub). Guides the user through the prerequisites, environment variables and verification.
---

# Deploy — Portfolio Deployment

This skill activates when the user wants to deploy the portfolio (`ai-with-ai/personal-page`) to any environment.

> **Rule:** "deploy" means **local** (`npm start`, port 4200) unless the user explicitly asks for production.
>
> **Releasing to production** (version branch, tests, changelog, push to `main`, live checks) follows the `deploy-prod` skill in `.claude/skills/deploy-prod/SKILL.md`. This file stays as the reference for the Hostinger setup and troubleshooting.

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

In the Hostinger panel, create the website from the GitHub repository and choose the branch. The build log shows these fields (names taken from a real build log on 2026-12-10):

| Field in the build log | Value to use |
|------------------------|--------------|
| Source | `github.com/ai-with-ai/personal-page`, branch `main` |
| Application type | **Node.js**. The log said `not specified`, and then nothing runs |
| Runtime | **Node** 22. The log auto-detected `Bun`; the code targets Node, so pick Node if the panel allows it |
| Package manager | `npm` |
| Build command | `npm run build` |
| Output directory | `dist` (as detected) |
| Entry file | `start.mjs` (wrapper that sets `pm_id` and loads `dist/personal-page/server/server.mjs`) |
| Mode | The one that **runs** the app. `publish` only copies files to `public_html` as a static site, with no server, API or chat |

> **Verified from the log:** field names and the broken values above. **[confirmar]:** the exact panel labels/options to change Application type, Runtime and Mode.

Port: Hostinger provides it as `PORT`; the app reads `process.env.PORT` (default 4000).

The server only calls `listen` when the file is run directly (`isMainModule`) or `pm_id` is set. If Hostinger loads the entry file through its own wrapper, the server would not listen, so also set `pm_id=1` in the environment variables as a safeguard.

### Step 3 — Environment variables (in the Hostinger panel)

| Variable | Value |
|----------|-------|
| `ANTHROPIC_API_KEY` | Anthropic console → API Keys |
| `JWT_SECRET` | Long random string. **Different from `accounting`'s** |
| `ADMIN_USERNAME` | Admin login |
| `ADMIN_PASSWORD_HASH` | Hash of the admin password (never the plain password) |
| `NODE_ENV` | `production` |
| `pm_id` | `1`. Safeguard so the server listens even if Hostinger loads the entry file itself |
| `LOG_LEVEL` | Optional (`info` by default) |

The build log prints `Environment: no .env file`. That is expected: there is no `.env` in the repo, so every variable must be defined in the panel.

Never commit `.env*`. Never set `NODE_TLS_REJECT_UNAUTHORIZED=0` in production.

### Step 4 — Code settings to check before the first deploy

1. **`allowedHosts`** in `angular.json` (SSR section) is `["localhost", "wittybuilder.com", "www.wittybuilder.com"]`. Any other host gets a 400 from SSR. When the final domain replaces `wittybuilder.com`, add it there too.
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
| **503 and the build log says `Application type: not specified`, `Entry file: none`, `Mode: publish`** | Hostinger published `dist` as a static site and never started the Node server | Set Application type to Node.js, Entry file to `start.mjs`, and a mode that runs the app (see Step 2) |
| Build fails on Hostinger | Missing devDependencies or wrong Node version | Use `npm install` (not `--omit=dev`) and Node 22 |
| Build OK but 503 / 502 with the entry file set | Server not listening (loaded by a wrapper, not run as main module) or wrong port | Set `pm_id=1`; make sure the app uses `PORT`; check the runtime log for `Server listening on` |
| `Cannot find module 'lmdb'` warnings in the build | Only the Angular build cache could not start | Harmless, ignore |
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
