import { Component, AfterViewInit, PLATFORM_ID, inject, ElementRef, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ParticleBgComponent } from '../../components/particle-bg/particle-bg.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, TranslatePipe, ParticleBgComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements AfterViewInit {
  heroContent = viewChild<ElementRef>('heroContent');
  private platformId = inject(PLATFORM_ID);

  skills = [
    { icon: '☕', name: 'Java / Spring', category: 'Backend' },
    { icon: '🅰️', name: 'Angular', category: 'Frontend' },
    { icon: '🗄️', name: 'Oracle / MySQL', category: 'Databases' },
    { icon: '🔗', name: 'REST & SOAP', category: 'Web Services' },
    { icon: '🧪', name: 'JUnit / Mockito', category: 'Testing' },
    { icon: '🏃', name: 'Scrum / Agile', category: 'Methodology' },
    { icon: '🐳', name: 'Maven / Git', category: 'DevOps' },
    { icon: '🤖', name: 'Claude API', category: 'AI' },
  ];

  ngAfterViewInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    import('gsap').then(({ gsap }) => {
      gsap.to(this.heroContent()!.nativeElement, {
        opacity: 0.85, y: 0, from: { y: 40 }, duration: 1, ease: 'power3.out', delay: 0.2,
      });
    });
  }
}
