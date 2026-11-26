import { Component, inject, model, signal } from '@angular/core';
import { Api, errMsg } from '../core/services/api.service';
import { ToastService } from '../core/services/toast.service';
import { img } from './util';

/** Uploads a public site image (admin) and stores its URL in the bound model. */
@Component({
  selector: 'app-image-upload',
  template: `<div class="iu"><img [src]="img(url())" alt="" class="pv"><div><input type="file" accept=".png,.jpg,.jpeg,.webp" (change)="pick($event)" [disabled]="busy()">
    <p class="small muted">{{ busy() ? 'Uploading...' : 'JPG, PNG or WebP up to 5 MB' }}</p>@if (url()) { <button type="button" class="btn ghost sm" (click)="url.set('')">Remove image</button> }</div></div>`,
  styles: [`.iu{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap}.pv{width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--border);background:#f1f5f9}input{max-width:100%}`]
})
export class ImageUploadComponent {
  url = model<string | null | undefined>('');
  private api = inject(Api); private toast = inject(ToastService); busy = signal(false); img = img;
  pick(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    this.busy.set(true);
    this.api.upload<{ url: string }>('/admin/uploads/image', f).subscribe({ next: r => { this.url.set(r.url); this.busy.set(false); }, error: er => { this.busy.set(false); this.toast.error(errMsg(er)); } });
  }
}
