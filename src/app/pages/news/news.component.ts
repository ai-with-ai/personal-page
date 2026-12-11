import { Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../services/language.service';
import { NEWS_HTML } from '../../../generated/news';

/** Public "What's new" page: visitor-facing news from content/news/{es,en}.md. */
@Component({
  selector: 'app-news',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './news.component.html',
})
export class NewsComponent {
  private langSvc = inject(LanguageService);
  readonly html = computed(() => NEWS_HTML[this.langSvc.current()] ?? '');
}
