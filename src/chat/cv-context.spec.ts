import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCvContext, readCvSection, resolveLang } from './cv-context';

const REAL_I18N = join(process.cwd(), 'public', 'i18n');

describe('resolveLang', () => {
  it('accepts the supported languages', () => {
    expect(resolveLang('en')).toBe('en');
    expect(resolveLang('es')).toBe('es');
  });

  it('falls back to Spanish for anything else, including path-like values', () => {
    for (const v of ['fr', 'EN', '', undefined, null, 42, ['en'], '../../etc/passwd', 'en/../es']) {
      expect(resolveLang(v)).toBe('es');
    }
  });
});

describe('CV context built from public/i18n', () => {
  for (const lang of ['en', 'es'] as const) {
    describe(lang, () => {
      const cv = readCvSection(lang, [REAL_I18N]);
      const ctx = () => JSON.parse(buildCvContext(cv!)) as Record<string, any>;

      it('reads the CV section the page renders', () => {
        expect(cv).not.toBeNull();
      });

      it('has the contact data and headline', () => {
        const c = ctx();
        expect(c['name']).toBe('Carlos Esteban Peña');
        expect(c['email']).toContain('@');
        expect(c['linkedin']).toContain('linkedin.com/in/');
        expect(c['personalProject']).toContain('StatsForBetting.com');
        expect(c['title']).toBeTruthy();
      });

      it('has every job, with its highlights', () => {
        const jobs = ctx()['experience'] as { company: string; highlights: string[] }[];
        const companies = jobs.map(j => j.company).join(' | ');
        for (const name of ['My Compliance Office', 'StatsForBetting', 'ALTEN', 'CGI']) {
          expect(companies).toContain(name);
        }
        expect(jobs.every(j => j.highlights.length > 0)).toBe(true);
      });

      it('has skills, languages, education, books, courses and other info', () => {
        const c = ctx();
        expect(c['skills'].length).toBeGreaterThanOrEqual(6);
        expect(c['languages']).toHaveLength(3);
        expect(c['education']).toHaveLength(3);
        expect(c['books'].length).toBeGreaterThan(0);
        expect(c['courses'].length).toBeGreaterThan(0);
        expect(c['otherInfo']).toContain('EJB 3.0');
      });

      it('carries no HTML markup into the prompt', () => {
        expect(buildCvContext(cv!)).not.toMatch(/<\/?\w+[^>]*>/);
        expect(ctx()['summary']).toContain('My Compliance Office');
      });
    });
  }

  it('is written in the requested language', () => {
    const level = (lang: 'en' | 'es') =>
      (JSON.parse(buildCvContext(readCvSection(lang, [REAL_I18N])!)).languages as { level: string }[])[0].level;
    expect(level('en')).toBe('Native');
    expect(level('es')).toBe('Nativo');
  });
});

describe('readCvSection', () => {
  let dirs: string[] = [];
  const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'cv-')); dirs.push(d); return d; };
  afterEach(() => { dirs.forEach(d => rmSync(d, { recursive: true, force: true })); dirs = []; });

  it('returns null when no directory has the file', () => {
    expect(readCvSection('es', [join(tmp(), 'missing')])).toBeNull();
  });

  it('skips an unreadable file and uses the next directory', () => {
    const bad = tmp(), good = tmp();
    writeFileSync(join(bad, 'es.json'), '{ not json');
    writeFileSync(join(good, 'es.json'), JSON.stringify({ CV: { TITLE: 'ok' } }));
    expect(readCvSection('es', [bad, good])).toEqual({ TITLE: 'ok' });
  });

  it('ignores files without a CV section', () => {
    const d = tmp();
    writeFileSync(join(d, 'es.json'), JSON.stringify({ NAV: {} }));
    expect(readCvSection('es', [d])).toBeNull();
  });

  it('reflects edits made to the file (what PUT /api/cv/section writes)', () => {
    const d = tmp();
    const file = join(d, 'es.json');
    writeFileSync(file, JSON.stringify({ CV: { BOOKS: ['Old book'] } }));
    expect(buildCvContext(readCvSection('es', [d])!)).toContain('Old book');
    writeFileSync(file, JSON.stringify({ CV: { BOOKS: ['New book'] } }));
    const after = buildCvContext(readCvSection('es', [d])!);
    expect(after).toContain('New book');
    expect(after).not.toContain('Old book');
  });
});
