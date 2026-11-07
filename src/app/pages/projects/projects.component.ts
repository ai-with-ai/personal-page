import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

interface Project {
  titleKey: string;
  descKey: string;
  tags: string[];
  github?: string;
  url?: string;
  image?: string;
  invertImage?: boolean;
  featured: boolean;
}

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './projects.component.html',
})
export class ProjectsComponent {
  projects: Project[] = [
    {
      titleKey: 'PROJECTS.ITEMS.STATS_TITLE',
      descKey: 'PROJECTS.ITEMS.STATS_DESC',
      tags: ['Spring 4 MVC', 'Spring Security', 'Hibernate', 'MySQL', 'jQuery', 'Bootstrap', 'Maven'],
      url: 'https://www.statsforbetting.com',
      image: '/images/worldball_icono_200.webp',
      featured: true,
    },
    {
      titleKey: 'PROJECTS.ITEMS.PORTFOLIO_TITLE',
      descKey: 'PROJECTS.ITEMS.PORTFOLIO_DESC',
      tags: ['Angular 21', 'Claude API', 'Tailwind v4', 'GSAP', 'SSR', 'TypeScript'],
      featured: true,
    },
    {
      titleKey: 'PROJECTS.ITEMS.CONTABILIDAD_TITLE',
      descKey: 'PROJECTS.ITEMS.CONTABILIDAD_DESC',
      tags: ['MySQL 8'],
      featured: false,
    },
    {
      titleKey: 'PROJECTS.ITEMS.MCO_TITLE',
      descKey: 'PROJECTS.ITEMS.MCO_DESC',
      tags: ['Java 21', 'Spring', 'Oracle', 'Angular 12', 'Maven', 'REST'],
      image: '/images/MCO_Logo_outlined_white.webp',
      featured: false,
    },
    {
      titleKey: 'PROJECTS.ITEMS.PSA_TITLE',
      descKey: 'PROJECTS.ITEMS.PSA_DESC',
      tags: ['J2EE', 'Spring 3', 'Oracle', 'SOAP', 'REST', 'Maven'],
      image: '/images/peugeot_logo.png',
      invertImage: true,
      featured: false,
    },
    {
      titleKey: 'PROJECTS.ITEMS.PRISA_TITLE',
      descKey: 'PROJECTS.ITEMS.PRISA_DESC',
      tags: ['Java', 'J2EE', 'AJAX', 'Tomcat', 'JBoss', 'REST'],
      featured: false,
    },
  ];

  get featured() { return this.projects.filter(p => p.featured); }
  get others() { return this.projects.filter(p => !p.featured); }
}
