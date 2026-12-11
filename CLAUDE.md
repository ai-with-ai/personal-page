# Personal Page — Angular 21 + AI

> Bootstrapped from [base-project](https://github.com/ai-with-ai/base-project).
> Stack: Angular 21 · Tailwind CSS v4 · Claude API · Hostinger · Markdown Blog

## Project Goal

Modern personal portfolio as a professional showcase. Features: CV interactivo, LinkedIn, projects + demos, AI chat with CV, semantic search (planned, not implemented), and a blog with AI writing assistant.

## Structure

This repo (`ai-with-ai/personal-page`) is the **public site** only: home, CV, projects, blog, AI chat. No DB. Dev port 4200, SSR port 4000. Hosted on Hostinger with automatic deploy from GitHub.

The private invoicing app lives in its own repo, **`ai-with-ai/accounting`** (MySQL, own deploy, dev port 4300). The two apps only link to each other (`ACCOUNTING_URL` in `src/app/site.ts`) and must never share a `JWT_SECRET`. Both used to live in one monorepo (`ai-with-ai/personal`, now retired).

Details in `.agents/CONTEXT.md`.

## Changelog, news and version (mandatory)

- **`CHANGELOG.md`** (root, Spanish, technical, admin-only at `/changelog`): record **every significant change** to the app in the same commit that makes it, under the current version section (`## [<version>] — <date>`, groups Añadido / Cambiado / Corregido / Eliminado).
- **`content/news/{es,en}.md`** (public at `/news`, "Novedades"): when a change is visible to visitors, add a short entry **in both languages**, written for a visitor (what they can now see or do), never technical details (no file names, deploy, refactors, security internals).
- **Version** = release branch name `pp/<version>`. `scripts/build-site-meta.mjs` writes it to `src/app/version.ts` (committed) when building on a `pp/*` branch; production (built from `main`) shows the last merged one. Start a new `## [<version>]` section in `CHANGELOG.md` when a new `pp/*` branch starts.
- `CHANGELOG.md` and the news are rendered at build time into `src/generated/` (gitignored). The changelog is imported only by `src/server.ts`, so it never reaches the browser bundle.

## Resources

- Skills: `.agents/skills/`
- Workflows: `.agents/workflows/`
- Rules: `.agents/rules/`
- Agents: `.agents/agents/`
- Project context & decisions (read first): `.agents/CONTEXT.md`
- Tech stack: `.agents/TECH-STACK.md`
- Concepts reference: `.agents/CONCEPTS.md`
- MCP config: `mcp_config.json`

## Available Skills

### Portfolio-Specific
- **deploy-prod** (`.claude/skills/deploy-prod/`, `/deploy-prod`) — Release to production: branch `pp/YY.MM.N`, build, tests, local SSR smoke test, CHANGELOG + Novedades, approval, commit, push to `main` (= Hostinger deploy) and live verification
- **deploy** — Deploy locally (delegates to local-dev) or to production on Hostinger (automatic deploy from GitHub)
- **local-dev** — Start and troubleshoot the local dev environment (Angular + Tailwind, http://localhost:4200)
- **tailwind-v4-angular** — Tailwind CSS v4 setup with Angular 21 (CSS tokens, dark mode)
- **claude-api-portfolio** — Claude API: CV chat (CV injected in the prompt, not RAG), blog AI assistant; semantic search is planned
- **gsap-animations-angular** — Premium GSAP animations: hero, scroll reveals, page transitions
- **mdx-blog-angular** — Git-based blog with .md files, build-time parsing, RSS
- **pino-logger** — Pino structured logging for Express: setup, log levels, field conventions, mandatory checklist for every new implementation

### Base Skills
- **angular-best-practices** — Angular coding standards and patterns (Signals, OnPush, @defer)
- **programmatic-seo** — SEO automation and generation
- **github-automation** — GitHub Actions and automation
- **prompt-generator** — Generate effective prompts
- **find-skills** — Discover available skills
- **project-intro** — Project overview and onboarding
- **project-planner** — Planning and task breakdown
- **skill-creator** — Create new skills

## Available Workflows

- `deploy-hostinger.md` — Angular SSR auto-deploy to Hostinger from GitHub
- `blog-ai-writer.md` — AI-assisted blog post creation: topic → Claude draft → git publish
- `angular-github-ci.md` — Angular CI pipeline (lint + test)

## Available Agents

### Portfolio-Specific
- **portfolio-content-lead** — CV data, project descriptions, homepage copy, blog strategy
- **ai-ux-lead** — Claude API architecture, RAG design, streaming UX, prompt engineering

### Base Agents
- **frontend-spa-lead** — Angular 21 SPA architect
- **seo-lead** — Technical SEO, structured data, Core Web Vitals, Lighthouse CI, i18n hreflang
- **devops-infra-lead** — CI/CD, Hostinger deployment, environment consistency

## Available Rules

- `portfolio-seo-a11y-rules.md` — WCAG 2.2 AA, Core Web Vitals, SEO meta, structured data
