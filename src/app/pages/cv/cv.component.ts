import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../services/auth.service';

interface ExperienceItem {
  role: string;
  company: string;
  location: string;
  period: string;
  description: string | null;
  highlights: string[];
}

interface SkillCategory {
  name: string;
  skills: string[];
}

interface LangItem {
  language: string;
  level: string;
}

interface EducationItem {
  degree: string;
  institution: string;
  location: string;
  year: string;
}

@Component({
  selector: 'app-cv',
  standalone: true,
  imports: [TranslatePipe],
  styleUrl: './cv.component.scss',
  templateUrl: './cv.component.html',
})
export class CvComponent implements OnInit {
  experience      = signal<ExperienceItem[]>([]);
  skillCategories = signal<SkillCategory[]>([]);
  languages       = signal<LangItem[]>([]);
  education       = signal<EducationItem[]>([]);
  books           = signal<string[]>([]);
  courses         = signal<string[]>([]);

  editTarget      = signal<{ section: 'books' | 'courses'; index: number } | null>(null);
  skillEditTarget = signal<{ catIndex: number; skillIndex: number } | null>(null);
  editValue       = signal<string>('');
  cvSaving        = signal<boolean>(false);

  private http = inject(HttpClient);
  readonly auth = inject(AuthService);

  constructor(private translate: TranslateService, private sanitizer: DomSanitizer) {}

  ngOnInit() {
    this.loadData();
    this.translate.onLangChange.subscribe(() => this.loadData());
  }

  private loadData() {
    this.translate.get([
      'CV.EXPERIENCE', 'CV.SKILL_CATEGORIES', 'CV.LANGUAGES',
      'CV.EDUCATION', 'CV.BOOKS', 'CV.COURSES',
    ]).subscribe(t => {
      this.experience.set(t['CV.EXPERIENCE'] ?? []);
      this.skillCategories.set(t['CV.SKILL_CATEGORIES'] ?? []);
      this.languages.set(t['CV.LANGUAGES'] ?? []);
      this.education.set(t['CV.EDUCATION'] ?? []);
      this.books.set(t['CV.BOOKS'] ?? []);
      this.courses.set(t['CV.COURSES'] ?? []);
    });
  }

  categoryIconSvg(name: string): SafeHtml {
    const n = name.toLowerCase();
    let svg: string;

    if (n.includes('backend')) {
      // Solar Duotone — server rack
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <path opacity="0.5" d="M2 17C2 15.1144 2 14.1716 2.58579 13.5858C3.17157 13 4.11438 13 6 13H18C19.8856 13 20.8284 13 21.4142 13.5858C22 14.1716 22 15.1144 22 17C22 18.8856 22 19.8284 21.4142 20.4142C20.8284 21 19.8856 21 18 21H6C4.11438 21 3.17157 21 2.58579 20.4142C2 19.8284 2 18.8856 2 17Z" fill="currentColor"/>
        <path opacity="0.5" d="M2 7C2 5.11438 2 4.17157 2.58579 3.58579C3.17157 3 4.11438 3 6 3H18C19.8856 3 20.8284 3 21.4142 3.58579C22 4.17157 22 5.11438 22 7C22 8.88562 22 9.82843 21.4142 10.4142C20.8284 11 19.8856 11 18 11H6C4.11438 11 3.17157 11 2.58579 10.4142C2 9.82843 2 8.88562 2 7Z" fill="currentColor"/>
        <path d="M6 7H6.01M10 7H10.01M6 17H6.01M10 17H10.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    } else if (n.includes('frontend')) {
      // Solar Duotone — code brackets
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <path opacity="0.5" d="M3 12C3 8.22876 3 6.34315 4.17157 5.17157C5.34315 4 7.22876 4 11 4H13C16.7712 4 18.6569 4 19.8284 5.17157C21 6.34315 21 8.22876 21 12C21 15.7712 21 17.6569 19.8284 18.8284C18.6569 20 16.7712 20 13 20H11C7.22876 20 5.34315 20 4.17157 18.8284C3 17.6569 3 15.7712 3 12Z" fill="currentColor"/>
        <path d="M9 8L7 12L9 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M15 8L17 12L15 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M11.5 6L12.5 18" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    } else if (n.includes('web service') || n.includes('api')) {
      // Solar Duotone — globe
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <circle opacity="0.5" cx="12" cy="12" r="10" fill="currentColor"/>
        <path d="M2 12H22" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M12 2C9.33 6 8 9 8 12C8 15 9.33 18 12 22" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M12 2C14.67 6 16 9 16 12C16 15 14.67 18 12 22" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    } else if (n.includes('database') || n.includes('bbdd') || n.includes('server')) {
      // Solar Duotone — database cylinder
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <path opacity="0.5" d="M12 22C17.5228 22 22 19.7614 22 17V7C22 4.23858 17.5228 2 12 2C6.47715 2 2 4.23858 2 7V17C2 19.7614 6.47715 22 12 22Z" fill="currentColor"/>
        <ellipse cx="12" cy="7" rx="5.5" ry="2" fill="currentColor"/>
        <path d="M2 12C2 14.7614 6.47715 17 12 17C17.5228 17 22 14.7614 22 12" stroke="currentColor" stroke-width="1.5"/>
        <path d="M2 7C2 9.76142 6.47715 12 12 12C17.5228 12 22 9.76142 22 7" stroke="currentColor" stroke-width="1.5"/>
      </svg>`;
    } else if (n.includes('testing') || n.includes('tool') || n.includes('herramienta')) {
      // Solar Duotone — CPU chip
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <path opacity="0.5" d="M8 6C6.89543 6 6 6.89543 6 8V16C6 17.1046 6.89543 18 8 18H16C17.1046 18 18 17.1046 18 16V8C18 6.89543 17.1046 6 16 6H8Z" fill="currentColor"/>
        <rect x="10" y="10" width="4" height="4" rx="0.5" fill="currentColor"/>
        <path d="M9 3V6M12 3V6M15 3V6M9 18V21M12 18V21M15 18V21M3 9H6M3 12H6M3 15H6M18 9H21M18 12H21M18 15H21" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    } else if (n.includes('method') || n.includes('agile') || n.includes('scrum') || n.includes('metodolog')) {
      // Solar Duotone — kanban / checklist board
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <path opacity="0.5" d="M3 6C3 4.34315 4.34315 3 6 3H18C19.6569 3 21 4.34315 21 6V18C21 19.6569 19.6569 21 18 21H6C4.34315 21 3 19.6569 3 18V6Z" fill="currentColor"/>
        <path d="M7 8H7.01M7 12H7.01M7 16H7.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <path d="M11 8H17M11 12H17M11 16H17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    } else {
      // Solar Duotone — wrench/settings fallback
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
        <path opacity="0.5" d="M20.1 9.22C18.29 9.22 17.55 7.94 18.45 6.37C18.97 5.46 18.66 4.3 17.75 3.78L16.02 2.79C15.23 2.32 14.21 2.6 13.74 3.39L13.63 3.58C12.73 5.15 11.25 5.15 10.34 3.58L10.23 3.39C9.78 2.6 8.76 2.32 7.97 2.79L6.24 3.78C5.33 4.3 5.02 5.47 5.54 6.38C6.45 7.94 5.71 9.22 3.9 9.22C2.86 9.22 2 10.07 2 11.12V12.88C2 13.92 2.85 14.78 3.9 14.78C5.71 14.78 6.45 16.06 5.54 17.63C5.02 18.54 5.33 19.7 6.24 20.22L7.97 21.21C8.76 21.68 9.78 21.4 10.25 20.61L10.36 20.42C11.26 18.85 12.74 18.85 13.65 20.42L13.76 20.61C14.23 21.4 15.25 21.68 16.04 21.21L17.77 20.22C18.68 19.7 18.99 18.53 18.47 17.63C17.56 16.06 18.3 14.78 20.11 14.78C21.15 14.78 22.01 13.93 22.01 12.88V11.12C22 10.08 21.15 9.22 20.1 9.22Z" fill="currentColor"/>
        <circle cx="12" cy="12" r="3.25" fill="currentColor"/>
      </svg>`;
    }

    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  companyImage(company: string): string {
    const c = company.toLowerCase();
    if (c.includes('stats') || c.includes('betting')) return '/images/worldball_icono_200.webp';
    if (c.includes('mco') || c.includes('compliance')) return '/images/MCO_Logo_outlined_white.webp';
    return '';
  }

  companyIcon(company: string): string {
    const c = company.toLowerCase();
    if (c.includes('stats'))  return '⚽';
    if (c.includes('alten'))  return '🏗️';
    if (c.includes('cgi'))    return '📡';
    return '🏢';
  }

  langFlag(language: string): string {
    const l = language.toLowerCase();
    if (l.includes('spanish') || l.includes('español'))   return '🇪🇸';
    if (l.includes('english') || l.includes('inglés'))    return '🇬🇧';
    if (l.includes('italian') || l.includes('italiano'))  return '🇮🇹';
    return '🌐';
  }

  levelDots(level: string): number {
    const l = level.toLowerCase();
    if (l.includes('native') || l.includes('nativo'))         return 5;
    if (l.includes('fluent') || l.includes('fluido'))         return 4;
    if (l.includes('competent') || l.includes('competente'))  return 3;
    return 3;
  }

  eduIconSvg(degree: string): SafeHtml {
    const d = degree.toLowerCase();
    let svg: string;

    if (d.includes('master') || d.includes('máster')) {
      // Solar Duotone — medal
      svg = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle opacity="0.5" cx="12" cy="14" r="6" fill="currentColor"/>
        <path d="M9 6L8 9H16L15 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M10 9L11.5 14M14 9L12.5 14" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="12" cy="14" r="3" fill="currentColor"/>
      </svg>`;
    } else if (d.includes('exchange') || d.includes('intercambio')) {
      // Solar Duotone — airplane
      svg = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path opacity="0.5" d="M21 12L2 7L6 12L2 17L21 12Z" fill="currentColor"/>
        <path d="M6 12H14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M21 12L2 7L6 12L2 17L21 12Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    } else {
      // Solar Duotone — book
      svg = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path opacity="0.5" d="M6 3C4.34315 3 3 4.34315 3 6V18C3 19.6569 4.34315 21 6 21H20V3H6Z" fill="currentColor"/>
        <path d="M3 18C3 16.3431 4.34315 15 6 15H20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M8 8H16M8 12H14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    }

    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  range(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }

  startAdd(section: 'books' | 'courses') {
    this.editTarget.set({ section, index: -1 });
    this.editValue.set('');
  }

  startEdit(section: 'books' | 'courses', index: number, value: string) {
    this.editTarget.set({ section, index });
    this.editValue.set(value);
  }

  cancelEdit() {
    this.editTarget.set(null);
    this.skillEditTarget.set(null);
    this.editValue.set('');
  }

  commitEdit() {
    const target = this.editTarget();
    const value  = this.editValue().trim();
    if (!target || !value) { this.cancelEdit(); return; }

    const list = target.section === 'books' ? [...this.books()] : [...this.courses()];
    if (target.index < 0) list.push(value);
    else list[target.index] = value;

    this.cancelEdit();
    this.saveSectionToServer(target.section, list);
  }

  removeItem(section: 'books' | 'courses', index: number) {
    const list = section === 'books' ? [...this.books()] : [...this.courses()];
    list.splice(index, 1);
    this.saveSectionToServer(section, list);
  }

  startAddSkill(catIndex: number) {
    this.editTarget.set(null);
    this.skillEditTarget.set({ catIndex, skillIndex: -1 });
    this.editValue.set('');
  }

  startEditSkill(catIndex: number, skillIndex: number, value: string) {
    this.editTarget.set(null);
    this.skillEditTarget.set({ catIndex, skillIndex });
    this.editValue.set(value);
  }

  commitSkillEdit() {
    const target = this.skillEditTarget();
    const value  = this.editValue().trim();
    if (!target || !value) { this.cancelEdit(); return; }

    const cats = this.skillCategories().map(c => ({ ...c, skills: [...c.skills] }));
    if (target.skillIndex < 0) cats[target.catIndex].skills.push(value);
    else cats[target.catIndex].skills[target.skillIndex] = value;

    this.cancelEdit();
    this.saveSkillCategories(cats);
  }

  removeSkill(catIndex: number, skillIndex: number) {
    const cats = this.skillCategories().map(c => ({ ...c, skills: [...c.skills] }));
    cats[catIndex].skills.splice(skillIndex, 1);
    this.saveSkillCategories(cats);
  }

  private saveSkillCategories(cats: SkillCategory[]) {
    this.skillCategories.set(cats);
    this.cvSaving.set(true);
    const headers = new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` });
    this.http.put<{ ok: boolean }>('/api/cv/section', { section: 'SKILL_CATEGORIES', items: cats }, { headers })
      .subscribe({ next: () => this.cvSaving.set(false), error: () => this.cvSaving.set(false) });
  }

  private saveSectionToServer(section: 'books' | 'courses', items: string[]) {
    if (section === 'books') this.books.set(items);
    else this.courses.set(items);

    this.cvSaving.set(true);
    const headers = new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` });
    this.http.put<{ ok: boolean }>('/api/cv/section', { section: section.toUpperCase(), items }, { headers })
      .subscribe({ next: () => this.cvSaving.set(false), error: () => this.cvSaving.set(false) });
  }
}
