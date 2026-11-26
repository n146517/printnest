import { Injectable, inject, signal } from '@angular/core';
import { Api } from './api.service';

/** Public site settings (contact info, tax %, delivery charges) shared by header, footer, cart and pages. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private api = inject(Api);
  readonly settings = signal<Record<string, string>>({});
  constructor() { this.reload(); }
  reload() { this.api.get<Record<string, string>>('/catalog/settings').subscribe({ next: s => this.settings.set(s), error: () => {} }); }
  get(key: string, fallback = ''): string { return this.settings()[key] ?? fallback; }
}
