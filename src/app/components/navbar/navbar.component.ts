import { Component, signal, HostListener, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ACCOUNTING_URL } from '../../site';
import { LanguageService } from '../../services/language.service';
import { AuthService } from '../../services/auth.service';
import { LogService } from '../../services/log.service';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  styleUrl: './navbar.component.scss',
  templateUrl: './navbar.component.html',
})
export class NavbarComponent {
  scrolled     = signal(false);
  mobileOpen   = signal(false);
  dropdownOpen = signal(false);

  langSvc  = inject(LanguageService);
  auth     = inject(AuthService);
  logSvc   = inject(LogService);
  themeSvc = inject(ThemeService);
  private router = inject(Router);

  readonly accountingUrl = ACCOUNTING_URL;

  readonly navLinks = [
    { key: 'NAV.HOME',     path: '/' },
    { key: 'NAV.PROJECTS', path: '/projects' },
    { key: 'NAV.BLOG',     path: '/blog' },
    { key: 'NAV.CV',       path: '/cv' },
  ];

  toggleDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.dropdownOpen.update(v => !v);
  }

  logout() {
    this.auth.logout();
    this.dropdownOpen.set(false);
    this.mobileOpen.set(false);
    this.router.navigate(['/']);
  }

  @HostListener('window:scroll')
  onScroll() { this.scrolled.set(window.scrollY > 20); }

  @HostListener('document:click')
  onDocumentClick() { this.dropdownOpen.set(false); }
}
