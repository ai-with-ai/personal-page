import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../services/auth.service';

/** Admin-only technical changelog. The content (CHANGELOG.md) is only served by GET /api/changelog with an admin token. */
@Component({
  selector: 'app-changelog',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './changelog.component.html',
})
export class ChangelogComponent {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly html = signal('');
  readonly error = signal(false);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    if (!this.auth.isAuthenticated()) {
      this.router.navigate(['/access']);
      return;
    }
    const headers = new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` });
    this.http.get<{ html: string }>('/api/changelog', { headers }).subscribe({
      next: res => this.html.set(res.html),
      error: () => this.error.set(true),
    });
  }
}
