import { Component, inject, signal } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { TranslatePipe } from '@ngx-translate/core';
import { BlogService } from '../../services/blog.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-blog-list',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  styleUrl: './blog-list.component.scss',
  templateUrl: './blog-list.component.html',
})
export class BlogListComponent {
  private blog   = inject(BlogService);
  private http   = inject(HttpClient);
  private router = inject(Router);
  auth           = inject(AuthService);

  posts    = this.blog.posts;
  creating = signal(false);

  createPost() {
    if (this.creating()) return;
    this.creating.set(true);
    const headers = new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` });
    this.http.post<{ slug: string }>('/api/blog/new', {}, { headers }).subscribe({
      next: ({ slug }) => {
        this.blog.reload();
        this.creating.set(false);
        this.router.navigate(['/blog', slug], { queryParams: { edit: '1' } });
      },
      error: () => this.creating.set(false),
    });
  }
}
