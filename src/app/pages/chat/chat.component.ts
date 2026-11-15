import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../services/language.service';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  templateUrl: './chat.component.html',
})
export class ChatComponent {
  messages = signal<Message[]>([]);
  suggestions = signal<string[]>([]);
  input = '';
  loading = signal(false);
  private langSvc = inject(LanguageService);

  constructor(private translate: TranslateService) {
    this.translate.get('CHAT.SUGGESTIONS').subscribe((s: string[]) => {
      this.suggestions.set(s ?? []);
    });
    this.translate.onLangChange.subscribe(() => {
      this.translate.get('CHAT.SUGGESTIONS').subscribe((s: string[]) => {
        this.suggestions.set(s ?? []);
      });
    });
  }

  sendSuggestion(text: string) {
    this.input = text;
    this.send();
  }

  async send() {
    const text = this.input.trim();
    if (!text || this.loading()) return;

    this.input = '';
    this.messages.update(m => [...m, { id: Date.now(), role: 'user', content: text }]);
    this.loading.set(true);

    const history = this.messages()
      .slice(0, -1)
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history, lang: this.langSvc.current() }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.messages.update(m => [...m, { id: Date.now(), role: 'assistant', content: data.response }]);
    } catch {
      const errMsg = this.translate.instant('CHAT.ERROR_MSG');
      this.messages.update(m => [...m, { id: Date.now(), role: 'assistant', content: errMsg }]);
    } finally {
      this.loading.set(false);
    }
  }
}
