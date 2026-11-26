import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { dataUrlToFile } from '../../shared/util';
import { Api } from './api.service';
import { Selection } from '../models/models';

export interface GuestDesign { name: string; notes: string; logoDataUrl: string; previewDataUrl: string | null; artworkOptionId: number; previewOptionId: number | null; }
export interface GuestItem { id: number; product_id: number; quantity: number; selections: Selection[]; design?: GuestDesign; }
const KEY = 'pn_guest_cart';

/** Cart for visitors who are not logged in. Stored in this browser; moved to the account at checkout / login. */
@Injectable({ providedIn: 'root' })
export class GuestCartService {
  private api = inject(Api);
  readonly items = signal<GuestItem[]>(this.load());
  readonly count = computed(() => this.items().length);

  private load(): GuestItem[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
  private save(list: GuestItem[]): boolean {
    try { localStorage.setItem(KEY, JSON.stringify(list)); this.items.set(list); return true; } catch { return false; }
  }
  add(item: GuestItem): boolean { return this.save([...this.items(), item]); }
  updateAt(i: number, quantity: number) { this.save(this.items().map((x, k) => k === i ? { ...x, quantity } : x)); }
  removeAt(i: number) { this.save(this.items().filter((_, k) => k !== i)); }

  private fileName(d: GuestDesign): string {
    const mime = /:(.*?);/.exec(d.logoDataUrl)?.[1] ?? ''; const ext = ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'application/pdf': '.pdf' } as Record<string, string>)[mime];
    return ext ? d.name.replace(/\.[^.]+$/, '') + ext : d.name;
  }

  /** Uploads design files and adds every guest item to the logged-in customer's cart. Returns number of items that could not be added. */
  private running?: Promise<number>;
  syncToAccount(): Promise<number> { return this.running ??= this.doSync().finally(() => (this.running = undefined)); }
  private async doSync(): Promise<number> {
    let failed = 0;
    for (const it of [...this.items()]) {
      try {
        const sels = [...it.selections];
        if (it.design) {
          const l = await firstValueFrom(this.api.upload<{ file_id: number }>('/files', dataUrlToFile(it.design.logoDataUrl, this.fileName(it.design))));
          sels.push({ option_id: it.design.artworkOptionId, file_id: l.file_id });
          if (it.design.previewDataUrl && it.design.previewOptionId) {
            const p = await firstValueFrom(this.api.upload<{ file_id: number }>('/files', dataUrlToFile(it.design.previewDataUrl, 'design-preview.png')));
            sels.push({ option_id: it.design.previewOptionId, file_id: p.file_id });
          }
        }
        await firstValueFrom(this.api.post('/cart/items', { product_id: it.product_id, quantity: it.quantity, selections: sels }));
        this.save(this.items().filter(x => x.id !== it.id));
      } catch { failed++; }
    }
    return failed;
  }
}
