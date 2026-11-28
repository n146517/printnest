import { Injectable, signal } from '@angular/core';

/** Opens the OTP login popup without leaving the current page (checkout as a guest, or the account icon). */
@Injectable({ providedIn: 'root' })
export class LoginPromptService {
  readonly open = signal(false);
  readonly title = signal('Login to continue');
  readonly subtitle = signal('Enter your mobile number or email to get an OTP.');
  private resolver?: (ok: boolean) => void;
  request(title = 'Login to continue', subtitle = 'Enter your mobile number or email to get an OTP.'): Promise<boolean> {
    this.resolver?.(false);
    this.title.set(title); this.subtitle.set(subtitle); this.open.set(true);
    return new Promise(r => (this.resolver = r));
  }
  close(ok: boolean) { this.open.set(false); this.resolver?.(ok); this.resolver = undefined; }
}