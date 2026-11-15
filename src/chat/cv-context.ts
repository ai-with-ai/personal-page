import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type CvLang = 'en' | 'es';

const LANGS: readonly CvLang[] = ['en', 'es'];

/** Whitelist: anything that is not a supported language falls back to Spanish. */
export function resolveLang(value: unknown): CvLang {
  return LANGS.find(l => l === value) ?? 'es';
}

/** The `CV` section of `<dir>/<lang>.json`: the same data the /cv page renders. First readable directory wins. */
export function readCvSection(lang: CvLang, dirs: string[]): Record<string, unknown> | null {
  for (const dir of dirs) {
    const file = join(dir, `${lang}.json`);
    if (!existsSync(file)) continue;
    try {
      const cv = (JSON.parse(readFileSync(file, 'utf-8')) as { CV?: unknown }).CV;
      if (cv && typeof cv === 'object') return cv as Record<string, unknown>;
    } catch { /* unreadable or half-written file: try the next directory */ }
  }
  return null;
}

const stripTags = (s: string) => s.replace(/<[^>]*>/g, '');

/** Text injected in the chat system prompt. Markup used by the page (e.g. <strong>) is removed. */
export function buildCvContext(cv: Record<string, unknown>): string {
  const contact = (cv['CONTACT'] ?? {}) as Record<string, unknown>;
  return JSON.stringify({
    name: contact['NAME'],
    title: cv['TITLE'],
    email: contact['EMAIL'],
    linkedin: contact['LINKEDIN'],
    personalProject: contact['PERSONAL_PROJECT'],
    summary: cv['SUMMARY'],
    experience: cv['EXPERIENCE'],
    skills: cv['SKILL_CATEGORIES'],
    languages: cv['LANGUAGES'],
    education: cv['EDUCATION'],
    books: cv['BOOKS'],
    courses: cv['COURSES'],
    otherInfo: cv['OTHER_INFO'],
  }, (_key, value) => (typeof value === 'string' ? stripTags(value) : value), 2);
}
