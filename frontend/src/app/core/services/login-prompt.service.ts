import { Injectable, signal } from '@angular/core';

/** Opens the OTP login popup without leaving the current page (used when adding to cart as a guest). */
@Injectable({ providedIn: 'root' })
export class LoginPromptService {
  readonly open = signal(false);
  private resolver?: (ok: boolean) => void;
  request(): Promise<boolean> { this.open.set(true); return new Promise(r => (this.resolver = r)); }
  close(ok: boolean) { this.open.set(false); this.resolver?.(ok); this.resolver = undefined; }
}
