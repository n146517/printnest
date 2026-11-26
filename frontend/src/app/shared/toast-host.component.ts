import { Component, inject } from '@angular/core';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-toast-host',
  template: `<div class="toasts" aria-live="polite">@for (t of toast.toasts(); track t.id) { <div class="t" [class.err]="t.type==='error'">{{ t.text }}</div> }</div>`,
  styles: [`.toasts{position:fixed;z-index:1000;right:1rem;bottom:1rem;left:1rem;display:flex;flex-direction:column;align-items:flex-end;gap:.5rem;pointer-events:none}
  .t{background:#166534;color:#fff;padding:.7rem 1rem;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.2);max-width:420px;pointer-events:auto}.t.err{background:#991b1b}`]
})
export class ToastHostComponent { toast = inject(ToastService); }
