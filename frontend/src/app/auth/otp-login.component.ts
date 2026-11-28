import { Component, ElementRef, OnDestroy, inject, input, output, signal, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { errMsg } from '../core/services/api.service';
import { LoginResult } from '../core/models/models';

/** OTP sign-in form (identifier -> 4-digit code). Used by the login page and the checkout login popup. Emits after the session is saved. */
@Component({
  selector: 'app-otp-login',
  imports: [FormsModule],
  template: `
  @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
  @if (info()) { <div class="alert info">{{ info() }}</div> }
  @if (step() === 1) {
    <form (ngSubmit)="send()" novalidate>
      <label for="otp-id">Mobile number or email</label>
      <div class="idbox" [class.bad]="touched && idError()" [class.focus]="focus">
        <span class="ic" aria-hidden="true">{{ isMail() ? '&#9993;' : '+91' }}</span>
        <input id="otp-id" name="identifier" [(ngModel)]="identifier" (focus)="focus = true" (blur)="focus = false; touched = true" autocomplete="username" placeholder="Enter mobile number or email" maxlength="200" autofocus>
      </div>
      @if (touched && idError()) { <div class="error-text">{{ idError() }}</div> }
      <button class="btn block go" [disabled]="busy()">@if (busy()) { <span class="spin"></span> Sending OTP } @else { Continue &rarr; }</button>
    </form>
  } @else {
    <div class="sent"><span>OTP sent to <b>{{ masked() }}</b></span><button type="button" class="link" (click)="back()">Edit</button></div>
    <form (ngSubmit)="verify()" novalidate>
      <div class="otp" (paste)="onPaste($event)">
        @for (d of digits; track $index; let i = $index) {
          <input #box [class.filled]="!!digits[i]" [attr.aria-label]="'OTP digit ' + (i + 1)" inputmode="numeric" autocomplete="one-time-code" maxlength="1"
            [value]="digits[i]" (input)="onDigit(i, $any($event.target).value)" (keydown)="onKey(i, $event)">
        }
      </div>
      <button class="btn block go" [disabled]="busy() || code().length !== 4">@if (busy()) { <span class="spin"></span> Verifying } @else { Verify &amp; continue }</button>
    </form>
    <p class="resend">@if (wait() > 0) { Resend OTP in <b>{{ mmss(wait()) }}</b> } @else { Didn't get it? <button type="button" class="link" (click)="send(true)" [disabled]="busy()">Resend OTP</button> }</p>
  }`,
  styles: [`:host{display:block}label{font-size:.85rem;color:#475569;margin-bottom:.4rem}
  .idbox{display:flex;align-items:center;border:1.5px solid #ddd6ea;border-radius:14px;background:#fff;transition:border-color .15s,box-shadow .15s;overflow:hidden}
  .idbox.focus{border-color:#7c3aed;box-shadow:0 0 0 4px rgba(124,58,237,.12)}.idbox.bad{border-color:var(--danger)}
  .ic{padding:0 .3rem 0 .95rem;color:#64748b;font-weight:600;font-size:.95rem;min-width:2.6rem}.idbox input{flex:1;min-width:0;border:0;outline:0;padding:.9rem .9rem .9rem .4rem;font:inherit;font-size:1rem;background:none}
  .go{min-height:52px;font-size:1rem;margin-top:1.1rem;border-radius:14px}
  .spin{width:16px;height:16px;border:2px solid rgba(255,255,255,.5);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite;display:inline-block}
  .sent{display:flex;justify-content:space-between;align-items:center;gap:.5rem;background:#f5f3ff;border-radius:12px;padding:.65rem .85rem;font-size:.9rem;margin-bottom:1rem}
  .otp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.8rem;max-width:300px;margin:0 auto}
  .otp input{width:100%;aspect-ratio:1/1.1;max-height:64px;text-align:center;font-size:1.45rem;font-weight:700;border:1.5px solid #ddd6ea;border-radius:12px;outline:0;font-family:inherit;transition:border-color .15s,box-shadow .15s,transform .1s;background:#fff}
  .otp input:focus{border-color:#7c3aed;box-shadow:0 0 0 4px rgba(124,58,237,.12)}.otp input.filled{border-color:#a78bfa;background:#faf5ff}
  .resend{text-align:center;font-size:.88rem;color:var(--muted);margin:1rem 0 0}.link{background:none;border:0;color:var(--primary);font:inherit;font-weight:600;cursor:pointer;padding:0}.link:disabled{color:var(--muted)}`]
})
export class OtpLoginComponent implements OnDestroy {
  private auth = inject(AuthService);
  userType = input<'Customer' | 'Admin'>('Customer');
  done = output<LoginResult>();
  private boxes = viewChildren<ElementRef<HTMLInputElement>>('box');
  step = signal(1); busy = signal(false); error = signal(''); info = signal(''); wait = signal(0);
  identifier = ''; touched = false; focus = false; digits = ['', '', '', '']; private timer?: ReturnType<typeof setInterval>;

  code = () => this.digits.join('');
  mmss = (n: number) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  isMail = () => /[@a-z]/i.test(this.identifier);
  masked() { const v = this.identifier.trim(); if (v.includes('@')) { const [u, d] = v.split('@'); return u.slice(0, 2) + '***@' + d; } const m = v.replace(/\D/g, '').slice(-10); return '+91 ' + m.slice(0, 2) + '******' + m.slice(-2); }
  idError(): string {
    const v = this.identifier.trim();
    if (!v) return 'Enter your mobile number or email.';
    if (this.isMail()) return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) ? '' : 'Enter a valid email address.';
    const m = v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
    if (!/^\d+$/.test(m)) return 'Mobile number can contain digits only.';
    return /^[6-9]\d{9}$/.test(m) ? '' : 'Enter a valid 10-digit mobile number.';
  }
  send(resend = false) {
    this.touched = true; if (this.idError()) return;
    this.busy.set(true); this.error.set(''); this.info.set('');
    this.auth.requestOtp(this.identifier.trim(), this.userType(), resend).subscribe({
      next: r => {
        this.busy.set(false); this.step.set(2); this.digits = ['', '', '', '']; this.startWait(r.resend_after_seconds);
        if (r.dev_mode) this.info.set('Test mode: the OTP is not sent. Use the test OTP from appsettings (Otp:DevCode).');
        setTimeout(() => this.focusBox(0));
      },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
  verify() {
    if (this.busy() || this.code().length !== 4) return;
    this.busy.set(true); this.error.set('');
    this.auth.verifyOtp(this.identifier.trim(), this.userType(), this.code()).subscribe({
      next: r => { this.auth.setSession(r); this.busy.set(false); this.done.emit(r); },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); this.digits = ['', '', '', '']; setTimeout(() => this.focusBox(0)); }
    });
  }
  onDigit(i: number, v: string) {
    const d = v.replace(/\D/g, '').slice(-1); this.digits[i] = d; this.boxes()[i].nativeElement.value = d;
    if (d && i < 3) this.focusBox(i + 1);
    if (this.code().length === 4) this.verify();
  }
  onKey(i: number, e: KeyboardEvent) {
    if (e.key === 'Backspace' && !this.digits[i] && i > 0) this.focusBox(i - 1);
    if (e.key === 'ArrowLeft' && i > 0) this.focusBox(i - 1);
    if (e.key === 'ArrowRight' && i < 3) this.focusBox(i + 1);
  }
  onPaste(e: ClipboardEvent) {
    const t = (e.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 4); if (!t) return;
    e.preventDefault(); this.digits = [...t.padEnd(4, ' ')].map(x => x.trim());
    this.boxes().forEach((b, k) => b.nativeElement.value = this.digits[k]);
    this.focusBox(Math.min(t.length, 3));
    if (t.length === 4) this.verify();
  }
  back() { this.step.set(1); this.error.set(''); this.info.set(''); this.digits = ['', '', '', '']; }
  reset() { this.back(); this.identifier = ''; this.touched = false; }
  private focusBox(i: number) { this.boxes()[i]?.nativeElement.focus(); }
  private startWait(s: number) {
    clearInterval(this.timer); this.wait.set(s);
    this.timer = setInterval(() => { this.wait.update(w => Math.max(0, w - 1)); if (this.wait() === 0) clearInterval(this.timer); }, 1000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
}