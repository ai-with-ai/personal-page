---
name: deploy-prod
description: Prepare and ship a personal-page release to production end to end - release branch pp/YY.MM.N, build, tests, local SSR smoke test, CHANGELOG.md and the visitor "Novedades", user approval, a clean commit, and (only with the user's yes) the push to main that makes Hostinger deploy, then verification of the live site. Use when the user says "prepara despliegue a produccion", "pase a produccion", "release", "sube a prod" or similar.
---

# Release personal-page to production

**Pushing to `main` is the deploy.** Hostinger watches `main` on GitHub, runs `npm install` + `npm run build` and restarts the Node server (about 45 s). There is no VPS, no upload and no manual step on the server. So everything that can break production must be checked **before** `main` moves, and the push to `main` only happens after the user says yes.

Work in the order below. Shell: Git Bash. Project root: `C:/cep/workspace/personal-page`. Always `cd` with an **uppercase drive letter** (`cd C:/cep/...`), because Vitest fails with "failed to find the runner" from `c:\...`.

## Hard rules

- **Never commit on `main`.** Work goes on the release branch `pp/<version>`; `main` only moves by fast-forward to a verified release branch.
- **Never push `main` without the user's explicit yes in this conversation.** A yes for an earlier release does not carry over.
- **Never amend, force-push or rewrite history.** Fixes go in a new commit.
- **Never `git add -A` / `git add .`.** `core.autocrlf=true` and the build rewrites files, so blanket staging commits line-ending noise. Stage explicit paths.
- **Files with only line-ending changes are not committed.** `public/blog/es.json` and `public/blog/en.json` are rewritten by every build and usually show up as modified with no real diff. Leave them dirty.
- **Never commit secrets**: `.env`, `.env.local`, tokens, `ADMIN_PASSWORD_HASH`. Secrets live in the Hostinger panel (Variables de entorno).
- **Prefer the Edit tool over `sed -i`** for project files; it keeps line endings.
- The date of the changelog is today's date from the session context. Do not guess.

## 1. Read the real state

The `gitStatus` in the session context is a snapshot and is often stale. Run:

```bash
cd C:/cep/workspace/personal-page
git branch --show-current
tail -1 src/app/version.ts                                              # version in the repo
curl -s --max-time 20 https://wittybuilder.com/ | grep -o 'v[0-9][0-9]\.[0-9]*\.[0-9]*' | head -1   # version in production (footer)
git fetch -q origin && git log --oneline -3 --decorate origin/main
git status --short
git branch -a --list '*pp/*'
```

Decide:
- Production already shows the repo version → that release is done; pending work is a **new** release (step 2).
- The current `pp/*` branch's version is **not** in production yet → continue on that branch; skip the branch creation.
- Working tree clean and the release branch already committed → go to step 8.

For each other local `pp/*` branch, check `git log --oneline origin/main..<b>` (not in main) and `git log --oneline origin/<b>..<b>` (not pushed). Mention any leftover in step 7.

## 2. Version and release branch

Scheme: **`pp/YY.MM.N`**, two-digit month, **N restarts at 0 each calendar month**.
- Same month as the last release: N+1 (`pp/26.12.0` → `pp/26.12.1`).
- New month: `YY.MM.0` (first release of January 2027 is `pp/27.01.0`, never `pp/26.12.5`).

Compare today's date with the last `pp/*` branch / `src/app/version.ts` before choosing. First bring local `main` up to date: `origin/main` can have commits nobody made locally (for example dependency PRs from `hostinger[bot]`). If a dirty file blocks the fast-forward, set it aside with `git stash push -- <file>`, `git merge --ff-only origin/main`, then `git stash pop`. Create the branch from the updated `main` (uncommitted changes come along):

```bash
git checkout -b pp/<version>
```

`src/app/version.ts` is not edited by hand: `scripts/build-site-meta.mjs` writes it from the branch name during the build (step 3). The footer then shows `v<version>`. Production is built from `main`, so it shows the version committed in that file.

If `origin/main` brought a `package.json` change, run `npm install` now. If it fails with **ERESOLVE** (a bot bumped only some `@angular/*` packages), align every `@angular/*` package in `package.json` to the same version, then regenerate: stop `npm start`/`ng serve` first (they lock native `.node`/`esbuild.exe` files), delete `node_modules` and `package-lock.json`, `npm install`. Deleting `node_modules` may be blocked for Claude; then the user runs `Remove-Item -Recurse -Force node_modules; npm install` in PowerShell. Record the dependency change in `CHANGELOG.md`.

## 3. Build (on the release branch)

```bash
npm run build 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -E 'Version:|Site meta|Prerendered|Output location|ERROR|✘'   # sed strips colour codes, which break grep
tail -1 src/app/version.ts        # must be the new version
```

It must print `Version: <version> (branch pp/<version>)`, prerender all routes and end in `dist/personal-page`. Ignore the `lmdb` and `markdown-it-task-lists` warnings; they are known and harmless.

## 4. Tests

```bash
cd C:/cep/workspace/personal-page && npx ng test --watch=false 2>&1 | tail -5
```

All must pass. If one fails, find out whether the code or the test is wrong. Fix a wrong test, never weaken one to make it pass; report a wrong code path.

## 5. Local smoke test of the production server

Start the build the way Hostinger does (`start.mjs`), with the production host header (SSR `allowedHosts` rejects unknown hosts with 400):

```bash
(PORT=4015 node start.mjs > ../smoke.log 2>&1 & echo $! > ../smoke.pid)
for i in $(seq 1 15); do c=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:4015/); [ "$c" != "000" ] && break; node -e "setTimeout(()=>{},1000)"; done
for p in / /projects /blog /cv /chat /news /changelog /access; do
  echo "$p $(curl -s -o /dev/null -w '%{http_code}' -H 'Host: wittybuilder.com' http://localhost:4015$p)"
done
echo "api/changelog without token: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:4015/api/changelog)"   # must be 401
curl -s -H 'Host: wittybuilder.com' http://localhost:4015/ | grep -o 'v[0-9][0-9]\.[0-9]*\.[0-9]*' | head -1   # new version
grep -m1 'Server listening' ../smoke.log
kill $(cat ../smoke.pid); rm ../smoke.pid ../smoke.log
```

Every page must be 200, `/api/changelog` 401, the footer the new version, and the log must show `Server listening`. Also check that the admin changelog did not leak into the browser bundle (must print nothing):

```bash
grep -rl "Registro técnico" dist/personal-page/browser
```

If the release touched the chat, blog editor or login, try them in `npm start` (http://localhost:4200) or ask the user to.

## 6. Review the real diff and write the changelogs

Real diff, without line-ending noise:

```bash
git diff -w --ignore-cr-at-eol --stat
git status --short
```

Check by hand:
- **Secrets**: `git diff -w --ignore-cr-at-eol | grep -inE 'api[_-]?key|secret|password|token|BEGIN PRIVATE'` (ignore variable names, look for values). No `.env*` file in the list.
- **New env vars**: if `src/server.ts` reads a new `process.env[...]`, it must be added in the Hostinger panel **before** the push, and to the missing-env list in `server.ts` if it is required. Tell the user.
- **New domain/host**: add it to `allowedHosts` in `angular.json`, otherwise SSR answers 400.
- **New route**: in `app.routes.ts`, linked from the navbar or footer, with i18n keys in **both** `public/i18n/es.json` and `en.json`.
- **Admin-only content**: behind `verifyAdmin` on the server, never only hidden in the UI.
- TODO/FIXME, `console.log` left over, `localhost` URLs outside dev branches (`isDevMode()`).

**`CHANGELOG.md`** (Spanish, technical, admin-only at `/changelog`). Newest section first, right after the intro:

```markdown
## [<version>] — <YYYY-MM-DD>

### Añadido
- ...
### Cambiado
### Corregido
### Eliminado
```

Name real files, routes, endpoints and env vars. Only the groups that apply. If the section already exists (changes recorded while working), complete it instead of duplicating it.

**Novedades** (`content/news/es.md` and `content/news/en.md`, public at `/news`): only if the release changes something a **visitor** can see or do. Newest month first (`## Diciembre 2026` / `## December 2026`); add to the month if it exists. Short, plain, from the visitor's point of view; no file names, deploys, refactors, security internals or admin features. Same entries in both languages. If nothing is visible to visitors, write no news and say so in one sentence.

Rebuild after editing them (`npm run build`): they are rendered at build time into `src/generated/`.

## 7. Ask the user (one AskUserQuestion, after showing the text)

In the message, first show: the version, the new `CHANGELOG.md` section, the news lines in ES and EN (or "sin novedades para el visitante"), the results of steps 3–5, and anything from step 6 that needs a decision (new env var, new domain, leftover `pp/*` branches). Then ask together:

1. Approve the news text (or an edit via "Other"). If the user says they edited it on disk, re-read both files and show what is there.
2. What to do: **"Commit y desplegar a producción (push a main)"**, **"Solo commit y push de la rama"**, or **"Solo commit local"**.
3. Any decision step 6 raised.

Do not commit before the answer.

## 8. Commit (on `pp/<version>`)

Stage explicit paths only, leaving out EOL-only files:

```bash
for f in $(git diff --name-only); do
  [ -z "$(git diff -w --ignore-cr-at-eol --numstat -- "$f")" ] && echo "EOL only, not committed: $f"
done
git add <each changed file with a real diff> <each new file>
git diff --cached --stat
git status --short          # what is left out must be what you expect
```

`src/generated/` and `dist/` are gitignored; `src/app/version.ts` **is** committed. Commit with a HEREDOC: subject `feat: <what> (pp/<version>)` (or `fix:` / `docs:`), a body of bullets on what and why, and the `Co-Authored-By:` line from the session's attribution reminder. Never skip hooks.

## 9. Push and deploy (only with the user's yes)

```bash
git push -u origin pp/<version>
git fetch -q origin
git merge-base --is-ancestor origin/main pp/<version> && echo "fast-forward OK"
```

If fast-forward is OK and the user chose to deploy:

```bash
git checkout main && git merge --ff-only pp/<version> && git push origin main
```

If `main` has commits that are not in the release branch, **stop** and ask: merge `main` into `pp/<version>`, rebuild, retest (steps 3–5), then fast-forward. Never a merge commit straight on `main`.

After the push, go back to the release branch only if more work is planned there; otherwise stay on `main`.

## 10. Verify production

Hostinger takes about a minute. Wait, then check:

```bash
for p in / /projects /blog /cv /chat /news; do
  echo "$p $(curl -s -o /dev/null -w '%{http_code}' --max-time 20 https://wittybuilder.com$p)"
done
curl -s --max-time 20 https://wittybuilder.com/ | grep -o 'v[0-9][0-9]\.[0-9]*\.[0-9]*' | head -1   # new version (only if SSR works)
main=$(curl -s https://wittybuilder.com/ | grep -o 'main-[A-Z0-9]*\.js' | head -1)
curl -s https://wittybuilder.com/$main | grep -o '[0-9][0-9]\.[0-9][0-9]\.[0-9]*' | head -1        # new version in the JS bundle (always)
echo "api/changelog: $(curl -s -o /dev/null -w '%{http_code}' https://wittybuilder.com/api/changelog)"   # 401
echo "html: $(curl -s https://wittybuilder.com/ | wc -c) bytes"   # ~11 KB = CSR fallback (no SSR), ~54 KB = SSR
```

The bundle check is the reliable deploy signal: it works even when SSR falls back to CSR.

If the old version still shows, the deploy is probably still running: wait and retry once or twice. If it stays old, the build failed: ask the user for the Hostinger build log (Despliegues).

| Symptom | Cause | Fix |
|---|---|---|
| 503, runtime log "App did not call listen() within 3 seconds" | Entry file is not `start.mjs` | Panel: preset **Express**, entry file **`start.mjs`** |
| 503, build log `Entry file: none`, `Mode: publish` | Preset is Angular (static) | Preset Express, entry file `start.mjs` |
| 400 "URL with hostname ... is not allowed" | Host not in `allowedHosts` | Add it in `angular.json`. The `*.hostingersite.com` preview/cache requests can be ignored |
| Pages 200 but the HTML is ~11 KB without `<app-footer>` (it is `index.csr.html`) | Angular SSR fell back to client rendering, most likely because the host it sees behind Hostinger's proxy is not in `allowedHosts` | Visitors still see the page; SEO and link previews get an empty shell. Read the runtime log for the hostname, then fix `allowedHosts` / proxy host handling. **Open as of 26.12.2** |
| Runtime log "Missing environment variables" | Panel variables missing | Add them in Variables de entorno and redeploy |
| Chat or login fail, pages fine | `ANTHROPIC_API_KEY` / `JWT_SECRET` / `ADMIN_*` wrong | Check the panel values |

## 11. Hand over

Tell the user concisely: version and commit hash, branch pushed or not, `main` pushed or not, what was verified locally and in production (with the status codes), what was left uncommitted and why (EOL-only files), and any risk left.

**Rollback** if production is broken: `git revert <commit>` on a new `pp/<version+1>` branch, then fast-forward `main` and push (same steps 8–10). Hostinger may also allow redeploying an earlier deployment from Despliegues.

## Hostinger settings (reference, already configured)

| Field | Value |
|---|---|
| Preajuste del framework | Express |
| Rama | `main` |
| Versión de Node | 22.x |
| Comando de compilación | `npm run build` |
| Gestor de paquetes | npm |
| Archivo de entrada | `start.mjs` |
| Variables de entorno | `ANTHROPIC_API_KEY`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `NODE_ENV=production`, `pm_id=1` |
