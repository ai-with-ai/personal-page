import './env';
// Allow corporate proxy certificates in dev (TLS verification disabled for outbound fetch)
if (process.env['NODE_ENV'] !== 'production') {
  process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = '0';
}
import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { timingSafeEqual, createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { signToken, verifyToken, verifyAdmin } from './auth/token';
import { buildCvContext, readCvSection, resolveLang } from './chat/cv-context';
import { CHANGELOG_HTML } from './generated/changelog';
import pino from 'pino';
import pretty from 'pino-pretty';
import { Writable } from 'node:stream';

// ── Structured logger ─────────────────────────────────────────────────────────

interface LogEntry { level: number; time: number; module?: string; msg: string; [k: string]: unknown }

const LOG_BUFFER_SIZE = 500;
const logBuffer: LogEntry[] = [];

const bufferSink = new Writable({
  write(chunk: Buffer, _enc: BufferEncoding, cb: () => void) {
    try {
      const line = chunk.toString().trim();
      if (line) {
        const entry = JSON.parse(line) as LogEntry;
        logBuffer.push(entry);
        if (logBuffer.length > LOG_BUFFER_SIZE) logBuffer.shift();
      }
    } catch { /* ignore malformed lines */ }
    cb();
  },
});

const isDev = process.env['NODE_ENV'] !== 'production';
const logLevel = process.env['LOG_LEVEL'] ?? (isDev ? 'debug' : 'info');

const logger = pino(
  { level: logLevel },
  pino.multistream([
    { stream: isDev ? pretty({ colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname', sync: true }) : process.stdout, level: logLevel as pino.Level },
    { stream: bufferSink, level: 'trace' },
  ]),
);

const authLog = logger.child({ module: 'auth' });
const blogLog = logger.child({ module: 'blog' });
const chatLog = logger.child({ module: 'chat' });

// ── Auth helpers ──────────────────────────────────────────────────────────────

const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 min
const RATE_LIMIT_MAX    = 5;
const loginAttempts     = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now   = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

const bearer = (req: express.Request): string => (req.headers['authorization'] ?? '').replace('Bearer ', '');

const browserDistFolder = join(import.meta.dirname, '../browser');
const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json());

// On Vercel the filesystem is read-only/ephemeral, so endpoints that write
// content to disk cannot work there. Edit locally, commit and redeploy instead.
const READ_ONLY_FS = !!process.env['VERCEL'];
const FS_WRITE_ROUTES = [
  { method: 'PUT',    path: '/api/blog/save' },
  { method: 'DELETE', path: '/api/blog/delete' },
  { method: 'POST',   path: '/api/blog/new' },
  { method: 'PUT',    path: '/api/cv/section' },
];
app.use((req, res, next) => {
  if (READ_ONLY_FS && FS_WRITE_ROUTES.some(r => r.method === req.method && r.path === req.path)) {
    res.status(501).json({ error: 'Editing is only available in local development. Commit your changes and redeploy.' });
    return;
  }
  next();
});

// ── Auth endpoints ────────────────────────────────────────────────────────────

app.post('/api/auth/login', async (req, res) => {
  const ip = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0].trim() ?? req.socket.remoteAddress ?? 'unknown';

  if (!checkRateLimit(ip)) {
    authLog.warn({ ip }, 'Rate limit exceeded on login');
    res.status(429).json({ error: 'Too many attempts. Try again later.' });
    return;
  }

  const { username, password } = req.body as { username?: string; password?: string };

  // Single admin from environment variables (the portfolio has no user database).
  const incomingPassHash = sha256(password ?? '');
  const storedUserHash = sha256(process.env['ADMIN_USERNAME'] ?? '');
  const storedPassHash = Buffer.from(process.env['ADMIN_PASSWORD_HASH'] ?? '', 'hex');
  const incomingUserHash = sha256(username ?? '');
  const userMatch = incomingUserHash.length === storedUserHash.length && timingSafeEqual(incomingUserHash, storedUserHash);
  const passMatch = incomingPassHash.length === storedPassHash.length && timingSafeEqual(incomingPassHash, storedPassHash);

  if (!userMatch || !passMatch) {
    authLog.warn({ ip, username }, 'Login failed — invalid credentials');
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signToken({ sub: username, uid: 0, profile: 'ADMIN', exp: Date.now() + 8 * 60 * 60 * 1000 });
  authLog.info({ ip, username }, 'Login successful');
  res.json({ token });
});

app.get('/api/auth/verify', (req, res) => {
  const auth  = req.headers['authorization'] ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  res.json({ valid: verifyToken(token) });
});

// ── Blog edit endpoints ───────────────────────────────────────────────────────

function findBlogFile(lang: string, slug: string): string | null {
  const dir = join(process.cwd(), 'content', 'blog', lang);
  if (!existsSync(dir)) return null;
  const file = readdirSync(dir).find(f => {
    const m = f.match(/^\d{4}-\d{2}-\d{2}-(.+)\.md$/);
    return m?.[1] === slug;
  });
  return file ? join(dir, file) : null;
}

function splitFrontMatter(content: string): { frontmatter: string; body: string } {
  const m = content.match(/^(---\n[\s\S]*?\n---\n?)([\s\S]*)$/);
  return m ? { frontmatter: m[1], body: m[2] } : { frontmatter: '', body: content };
}

app.get('/api/blog/raw', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { blogLog.warn({}, 'Unauthorized raw read attempt'); res.status(401).json({ error: 'Unauthorized' }); return; }

  const { slug, lang } = req.query as { slug?: string; lang?: string };
  if (!slug || !lang) { res.status(400).json({ error: 'Missing slug or lang' }); return; }

  const filePath = findBlogFile(lang, slug);
  if (!filePath) { blogLog.warn({ slug, lang }, 'Raw read — post not found'); res.status(404).json({ error: 'Post not found' }); return; }

  blogLog.debug({ slug, lang }, 'Raw markdown read');
  const { body } = splitFrontMatter(readFileSync(filePath, 'utf-8'));
  res.json({ markdown: body });
});

app.put('/api/blog/save', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { blogLog.warn({}, 'Unauthorized save attempt'); res.status(401).json({ error: 'Unauthorized' }); return; }

  const { slug, lang, markdown, skipRebuild, title } = req.body as { slug?: string; lang?: string; markdown?: string; skipRebuild?: boolean; title?: string };
  if (!slug || !lang || markdown === undefined) {
    res.status(400).json({ error: 'Missing slug, lang or markdown' }); return;
  }

  const filePath = findBlogFile(lang, slug);
  if (!filePath) { blogLog.warn({ slug, lang }, 'Save — post not found'); res.status(404).json({ error: 'Post not found' }); return; }

  let { frontmatter } = splitFrontMatter(readFileSync(filePath, 'utf-8'));
  if (title !== undefined) {
    const escaped = title.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    frontmatter = frontmatter.replace(/^(title:\s*)["']?.*?["']?\s*$/m, `$1"${escaped}"`);
  }
  writeFileSync(filePath, frontmatter + markdown, 'utf-8');

  if (skipRebuild) {
    blogLog.info({ slug, lang }, 'Blog post saved (rebuild skipped)');
    res.json({ ok: true });
    return;
  }

  try {
    execSync('node scripts/build-blog.mjs', { cwd: process.cwd(), stdio: 'pipe' });
    blogLog.info({ slug, lang }, 'Blog post saved and rebuilt');
  } catch (e) {
    blogLog.error({ err: e, slug, lang }, 'Blog rebuild failed');
    res.status(500).json({ error: 'Saved but rebuild failed' }); return;
  }
  res.json({ ok: true });
});

// ── Blog delete endpoint ──────────────────────────────────────────────────────

app.delete('/api/blog/delete', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { blogLog.warn({}, 'Unauthorized delete attempt'); res.status(401).json({ error: 'Unauthorized' }); return; }

  const { slug } = req.query as { slug?: string };
  if (!slug) { res.status(400).json({ error: 'Missing slug' }); return; }

  let deleted = 0;
  for (const lang of ['en', 'es']) {
    const filePath = findBlogFile(lang, slug);
    if (filePath) { unlinkSync(filePath); deleted++; }
  }

  if (deleted === 0) { blogLog.warn({ slug }, 'Delete — post not found'); res.status(404).json({ error: 'Post not found' }); return; }

  try {
    execSync('node scripts/build-blog.mjs', { cwd: process.cwd(), stdio: 'pipe' });
    blogLog.info({ slug, deleted }, 'Blog post deleted');
  } catch (e) {
    blogLog.error({ err: e, slug }, 'Blog rebuild failed after delete');
    res.status(500).json({ error: 'Deleted but rebuild failed' }); return;
  }
  res.json({ ok: true });
});

// ── Blog new post endpoint ────────────────────────────────────────────────────

app.post('/api/blog/new', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { blogLog.warn({}, 'Unauthorized new-post attempt'); res.status(401).json({ error: 'Unauthorized' }); return; }

  const dateStr = new Date().toISOString().slice(0, 10);
  let slug = 'new-post';
  let n = 1;
  while (findBlogFile('en', slug) || findBlogFile('es', slug)) slug = `new-post-${++n}`;

  const filename = `${dateStr}-${slug}.md`;
  const template = `---\ntitle: ""\ndate: "${dateStr}"\ntags: []\nexcerpt: ""\ncoverImage: ""\npublished: false\nreadingTime: 1\n---\n`;

  for (const lang of ['en', 'es']) {
    writeFileSync(join(process.cwd(), 'content', 'blog', lang, filename), template, 'utf-8');
  }

  try {
    execSync('node scripts/build-blog.mjs', { cwd: process.cwd(), stdio: 'pipe' });
    blogLog.info({ slug, filename }, 'New blog post created');
  } catch (e) {
    blogLog.error({ err: e }, 'Blog rebuild failed after new post');
    res.status(500).json({ error: 'Post created but rebuild failed' }); return;
  }

  res.json({ slug });
});

// ── Blog translate endpoint ───────────────────────────────────────────────────

app.post('/api/blog/translate', async (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { blogLog.warn({}, 'Unauthorized translate attempt'); res.status(401).json({ error: 'Unauthorized' }); return; }

  const { markdown, fromLang, toLang } = req.body as { markdown?: string; fromLang?: string; toLang?: string };
  if (!markdown || !fromLang || !toLang) {
    res.status(400).json({ error: 'Missing markdown, fromLang or toLang' }); return;
  }

  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) { res.status(500).json({ error: 'API key not configured' }); return; }

  const langNames: Record<string, string> = { en: 'English', es: 'Spanish' };
  const client = new Anthropic({ apiKey });
  const t0 = Date.now();

  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 8096,
      system: `You are a professional technical translator. Translate the provided Markdown blog post from ${langNames[fromLang] ?? fromLang} to ${langNames[toLang] ?? toLang}.
Rules:
- Preserve ALL Markdown formatting exactly (headings, bold, italic, code blocks, links, tables, lists, blockquotes, hr).
- NEVER translate text inside fenced code blocks (\`\`\`...\`\`\`) or inline code (\`...\`).
- NEVER translate frontmatter keys; only translate frontmatter values that are human-readable text (title, description, etc.).
- Return ONLY the translated Markdown — no explanations, no preamble, no trailing notes.`,
      messages: [{ role: 'user', content: markdown }],
    });

    const translated = response.content[0].type === 'text' ? response.content[0].text : '';
    blogLog.info({ fromLang, toLang, durationMs: Date.now() - t0 }, 'Blog translation completed');
    res.json({ markdown: translated });
  } catch (err) {
    blogLog.error({ err, durationMs: Date.now() - t0 }, 'Translation API error');
    res.status(500).json({ error: 'Translation failed' });
  }
});

// ── Blog translate-diff endpoint (translate only changed paragraphs) ──────────

app.post('/api/blog/translate-diff', async (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { blogLog.warn({}, 'Unauthorized translate-diff attempt'); res.status(401).json({ error: 'Unauthorized' }); return; }

  const { slug, fromLang, toLang, currentMarkdown, originalMarkdown: origMd } =
    req.body as { slug?: string; fromLang?: string; toLang?: string; currentMarkdown?: string; originalMarkdown?: string };

  if (!slug || !fromLang || !toLang || !currentMarkdown || !origMd) {
    res.status(400).json({ error: 'Missing required fields' }); return;
  }

  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) { res.status(500).json({ error: 'API key not configured' }); return; }

  const otherFilePath = findBlogFile(toLang, slug);
  if (!otherFilePath) { res.status(404).json({ error: `${toLang} version not found` }); return; }
  const { body: otherBody } = splitFrontMatter(readFileSync(otherFilePath, 'utf-8'));

  // Identify blocks that changed between the original load and the current save
  const origBlocks = origMd.split(/\n\n+/);
  const currBlocks = currentMarkdown.split(/\n\n+/);
  const changedBlocks: string[] = [];
  const maxLen = Math.max(origBlocks.length, currBlocks.length);
  for (let i = 0; i < maxLen; i++) {
    const orig = (origBlocks[i] ?? '').trim();
    const curr = (currBlocks[i] ?? '').trim();
    if (orig !== curr && curr) changedBlocks.push(curr);
  }

  if (changedBlocks.length === 0) {
    blogLog.info({ slug, fromLang, toLang }, 'translate-diff: no changes detected');
    res.json({ markdown: otherBody });
    return;
  }

  const langNames: Record<string, string> = { en: 'English', es: 'Spanish' };
  const client = new Anthropic({ apiKey });
  const t0 = Date.now();

  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 8096,
      system: `You are a professional technical translator. You will receive sections of a blog post that were modified in ${langNames[fromLang] ?? fromLang}. Your job is to apply the equivalent changes to the ${langNames[toLang] ?? toLang} version, translating only the modified sections and leaving everything else untouched.
Rules:
- Preserve ALL Markdown formatting exactly (headings, bold, italic, code blocks, links, tables, lists).
- NEVER translate text inside fenced code blocks (\`\`\`...\`\`\`) or inline code (\`...\`).
- Return ONLY the updated ${langNames[toLang] ?? toLang} Markdown — no explanations, no preamble.`,
      messages: [{
        role: 'user',
        content: `These sections were modified in the ${langNames[fromLang] ?? fromLang} version:\n\n${changedBlocks.join('\n\n---\n\n')}\n\n===\n\nApply the equivalent changes to this ${langNames[toLang] ?? toLang} version (translate the modified sections, keep the rest):\n\n${otherBody}`,
      }],
    });

    const merged = response.content[0].type === 'text' ? response.content[0].text.trim() : otherBody;
    blogLog.info({ slug, fromLang, toLang, changedCount: changedBlocks.length, durationMs: Date.now() - t0 }, 'translate-diff completed');
    res.json({ markdown: merged });
  } catch (err) {
    blogLog.error({ err, durationMs: Date.now() - t0 }, 'translate-diff API error');
    res.status(500).json({ error: 'Translation failed' });
  }
});

// ── CV section endpoint ───────────────────────────────────────────────────────

app.put('/api/cv/section', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { res.status(401).json({ error: 'Unauthorized' }); return; }

  const { section, items } = req.body as { section?: string; items?: unknown[] };
  if (!['BOOKS', 'COURSES', 'SKILL_CATEGORIES'].includes(section ?? '') || !Array.isArray(items)) {
    res.status(400).json({ error: 'Invalid request' }); return;
  }

  const i18nSrcDir  = join(process.cwd(), 'public', 'i18n');
  const i18nDistDir = join(browserDistFolder, 'i18n');

  for (const lang of ['en', 'es']) {
    for (const dir of [i18nSrcDir, i18nDistDir]) {
      const filePath = join(dir, `${lang}.json`);
      if (!existsSync(filePath)) continue;
      try {
        const data = JSON.parse(readFileSync(filePath, 'utf-8'));
        data['CV'][section!] = items;
        writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
      } catch (e) {
        logger.error({ err: e, lang, section, dir }, 'CV section update failed');
        res.status(500).json({ error: 'Failed to update CV section' }); return;
      }
    }
  }

  logger.info({ section, count: items.length }, 'CV section updated');
  res.json({ ok: true });
});

// ── Chat endpoint ─────────────────────────────────────────────────────────────

app.post('/api/chat', async (req, res) => {
  const { message, history = [], lang } = req.body as {
    message: string;
    history?: { role: 'user' | 'assistant'; content: string }[];
    lang?: unknown;
  };

  if (!message?.trim()) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) {
    res.status(500).json({ error: 'API key not configured' });
    return;
  }

  // Same source as the /cv page (and as the editor at PUT /api/cv/section), read on every request.
  const cv = readCvSection(resolveLang(lang), [join(process.cwd(), 'public', 'i18n'), join(browserDistFolder, 'i18n')]);
  if (!cv) {
    chatLog.error({ lang }, 'CV data not found');
    res.status(500).json({ error: 'CV data not available' });
    return;
  }

  const client = new Anthropic({ apiKey });
  const cvText = buildCvContext(cv);

  const systemPrompt = `Eres el asistente de IA del portfolio de Carlos Esteban Peña, un Senior Software Engineer con más de 15 años de experiencia.
Tu función es responder preguntas sobre su experiencia profesional, habilidades, proyectos y formación, basándote EXCLUSIVAMENTE en estos datos de su CV:

${cvText}

Reglas importantes:
- Responde siempre en el mismo idioma que use el visitante (español o inglés)
- Sé conciso y directo, máximo 3-4 frases por respuesta
- Si te preguntan algo que no está en el CV, di honestamente que no tienes esa información y sugiere contactar a Carlos en LinkedIn: https://www.linkedin.com/in/carlos-esteban-pena
- Habla en tercera persona sobre Carlos ("Carlos tiene experiencia en...", "Ha trabajado en...")
- Muéstrate entusiasta y profesional
- Puedes mencionar su proyecto personal StatsForBetting.com cuando sea relevante`;

  const messages: Anthropic.MessageParam[] = [
    ...history.slice(-10).map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  const t0 = Date.now();
  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      system: systemPrompt,
      messages,
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    chatLog.info({ messageLength: message.length, historyLength: history.length, durationMs: Date.now() - t0 }, 'Chat response sent');
    res.json({ response: text });
  } catch (err) {
    chatLog.error({ err, durationMs: Date.now() - t0 }, 'Claude API error');
    res.status(500).json({ error: 'Error calling Claude API' });
  }
});

// ── Log endpoints (auth-gated) ────────────────────────────────────────────────

app.get('/api/logs', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const limit = Math.min(parseInt((req.query['limit'] as string) ?? '300', 10), LOG_BUFFER_SIZE);
  res.json({ logs: logBuffer.slice(-limit) });
});

app.delete('/api/logs', (req, res) => {
  const token = bearer(req);
  if (!verifyAdmin(token)) { res.status(401).json({ error: 'Unauthorized' }); return; }
  logBuffer.length = 0;
  logger.info({}, 'Log buffer cleared by admin');
  res.json({ ok: true });
});

// ── Changelog (admin only) ────────────────────────────────────────────────────
// CHANGELOG.md is rendered at build time into the server bundle only.

app.get('/api/changelog', (req, res) => {
  if (!verifyAdmin(bearer(req))) { res.status(401).json({ error: 'Unauthorized' }); return; }
  res.json({ html: CHANGELOG_HTML });
});

// ── Static + Angular SSR ──────────────────────────────────────────────────────

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) throw error;
    logger.info({ port, env: process.env['NODE_ENV'] ?? 'development' }, `Server listening on http://localhost:${port}`);
    const missingEnv = ['ANTHROPIC_API_KEY', 'JWT_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH'].filter((k) => !process.env[k]);
    if (missingEnv.length) logger.warn({ missingEnv }, 'Missing environment variables');
  });
}

export const reqHandler = createNodeRequestHandler(app);
