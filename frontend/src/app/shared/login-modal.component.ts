import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { errMsg } from '../core/services/api.service';
import { LoginPromptService } from '../core/services/login-prompt.service';

@Component({
  selector: 'app-login-modal',
  imports: [FormsModule],
  template: `@if (prompt.open()) {
  <div class="scrim" (click)="close()"></div>
  <div class="box card" role="dialog" aria-modal="true" aria-label="Login">
    <div class="row between"><h3>Login to continue</h3><button class="x" (click)="close()" aria-label="Close">&times;</button></div>
    <p class="muted small">{{ step() === 1 ? 'Enter your mobile number or email. We will send a one-time password. Your design is saved.' : 'Enter the 6-digit OTP sent to ' + identifier + '.' }}</p>
    @if (error()) { <div class="alert error">{{ error() }}</div> } @if (info()) { <div class="alert info">{{ info() }}</div> }
    @if (step() === 1) {
      <form (ngSubmit)="send()"><div class="field"><label>Mobile number or email</label><input class="form-control" name="id" [(ngModel)]="identifier" required inputmode="email" autocomplete="username" placeholder="9876543210 or you@example.com"></div>
        <button class="btn block" [disabled]="busy() || !identifier.trim()">{{ busy() ? 'Sending...' : 'Send OTP' }}</button></form>
    } @else {
      <form (ngSubmit)="verify()"><div class="field"><label>One-time password</label><input class="form-control otp" name="otp" [(ngModel)]="otp" required maxlength="6" inputmode="numeric" autocomplete="one-time-code" placeholder="------"></div>
        <button class="btn block" [disabled]="busy() || otp.length !== 6">{{ busy() ? 'Verifying...' : 'Verify & Continue' }}</button></form>
      <div class="row between links"><button class="link" (click)="send(true)" [disabled]="wait() > 0 || busy()">{{ wait() > 0 ? 'Resend in ' + wait() + 's' : 'Resend OTP' }}</button><button class="link" (click)="step.set(1)">Change</button></div>
    }
  </div> }`,
  styles: [`.scrim{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:300}.box{position:fixed;z-index:310;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,94vw)}
  .x{background:none;border:0;font-size:1.8rem;cursor:pointer;line-height:1}.otp{letter-spacing:.6em;text-align:center;font-size:1.3rem}.links{margin-top:.75rem}.link{background:none;border:0;color:var(--primary);cursor:pointer;font:inherit}.link:disabled{color:var(--muted)}`]
})
export class LoginModalComponent implements OnDestroy {
  prompt = inject(LoginPromptService); private auth = inject(AuthService);
  step = signal(1); busy = signal(false); error = signal(''); info = signal(''); wait = signal(0); identifier = ''; otp = ''; private t?: ReturnType<typeof setInterval>;
  send(resend = false) {
    this.busy.set(true); this.error.set('');
    this.auth.requestOtp(this.identifier.trim(), 'Customer', resend).subscribe({
      next: r => { this.busy.set(false); this.step.set(2); this.otp = ''; this.info.set(r.dev_mode ? 'Development mode: use the configured OTP.' : 'OTP sent.'); clearInterval(this.t); this.wait.set(r.resend_after_seconds);
        this.t = setInterval(() => { this.wait.update(w => Math.max(0, w - 1)); if (!this.wait()) clearInterval(this.t); }, 1000); },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
  verify() {
    this.busy.set(true); this.error.set('');
    this.auth.verifyOtp(this.identifier.trim(), 'Customer', this.otp.trim()).subscribe({
      next: r => { this.auth.setSession(r); this.busy.set(false); this.step.set(1); this.identifier = ''; this.prompt.close(true); },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
  close() { this.step.set(1); this.error.set(''); this.prompt.close(false); }
  ngOnDestroy() { clearInterval(this.t); }
}
