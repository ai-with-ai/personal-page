import { isDevMode } from '@angular/core';

export const ACCOUNTING_URL = isDevMode() ? 'http://localhost:4300' : 'https://accounting.mi-nuevo-portfolio.com';
