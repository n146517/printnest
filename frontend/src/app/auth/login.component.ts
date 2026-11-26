import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { errMsg } from '../core/services/api.service';

/** OTP login used by both customers (/login) and admin (/admin/login). No passwords. */
@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
  <div class="wrap"><div class="card box">
    <a routerLink="/" class="brand"><img src="assets/img/logo.svg" width="40" height="40" alt=""><span>Printnest<small>.in</small></span></a>
    <h2>{{ admin ? 'Admin Login' : 'Login or Sign up' }}</h2>
    <p class="muted small">{{ step() === 1 ? (admin ? 'Enter your authorized mobile number or email to receive an OTP.' : 'Enter your mobile number or email. We will send a one-time password. New here? An account is created automatically.') : 'Enter the 6-digit OTP sent to ' + identifier + '.' }}</p>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (info()) { <div class="alert info">{{ info() }}</div> }
    @if (step() === 1) {
      <form (ngSubmit)="send()" #f="ngForm">
        <div class="field"><label for="id">Mobile number or email</label>
          <input id="id" class="form-control" name="identifier" [(ngModel)]="identifier" required autocomplete="username" inputmode="email" placeholder="9876543210 or you@example.com"></div>
        <button class="btn block" [disabled]="busy() || f.invalid">{{ busy() ? 'Sending...' : 'Send OTP' }}</button>
      </form>
    } @else {
      <form (ngSubmit)="verify()" #g="ngForm">
        <div class="field"><label for="otp">One-time password</label>
          <input id="otp" class="form-control otp" name="otp" [(ngModel)]="otp" required minlength="6" maxlength="6" pattern="[0-9]{6}" inputmode="numeric" autocomplete="one-time-code" placeholder="------"></div>
        <button class="btn block" [disabled]="busy() || g.invalid">{{ busy() ? 'Verifying...' : 'Verify & Continue' }}</button>
      </form>
      <div class="row between links">
        <button class="link" (click)="resend()" [disabled]="wait() > 0 || busy()">{{ wait() > 0 ? 'Resend OTP in ' + wait() + 's' : 'Resend OTP' }}</button>
        <button class="link" (click)="step.set(1); error.set(''); info.set('')">Change number / email</button>
      </div>
    }
    <p class="small center muted switch">@if (admin) { <a routerLink="/login">Customer login</a> } @else { <a routerLink="/admin/login">Admin login</a> }</p>
  </div></div>`,
  styles: [`.wrap{min-height:100vh;display:grid;place-items:center;padding:1rem;background:linear-gradient(135deg,var(--primary-soft),#fff7ed)}
  .box{width:100%;max-width:420px;padding:1.5rem}.brand{display:flex;align-items:center;gap:.5rem;font-weight:800;font-size:1.4rem;color:var(--primary-dark);text-decoration:none!important;margin-bottom:1rem}.brand small{color:var(--accent)}
  .otp{letter-spacing:.6em;text-align:center;font-size:1.3rem}.links{margin-top:1rem}.link{background:none;border:0;color:var(--primary);cursor:pointer;font:inherit;padding:.4rem 0}.link:disabled{color:var(--muted);cursor:default}.switch{margin-top:1rem}`]
})
export class LoginComponent implements OnDestroy {
  private auth = inject(AuthService); private router = inject(Router); private route = inject(ActivatedRoute);
  admin = !!this.route.snapshot.data['admin'];
  step = signal(1); busy = signal(false); error = signal(''); info = signal(''); wait = signal(0);
  identifier = ''; otp = ''; private timer?: ReturnType<typeof setInterval>;
  private type = (this.admin ? 'Admin' : 'Customer') as 'Admin' | 'Customer';

  send(resend = false) {
    this.busy.set(true); this.error.set(''); this.info.set('');
    this.auth.requestOtp(this.identifier.trim(), this.type, resend).subscribe({
      next: r => { this.busy.set(false); this.step.set(2); this.otp = ''; this.startWait(r.resend_after_seconds);
        this.info.set(r.dev_mode ? 'Development mode: use the OTP configured in appsettings (Otp:DevCode).' : 'OTP sent. It is valid for ' + Math.round(r.expires_in_seconds / 60) + ' minutes.'); },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
  resend() { this.send(true); }
  verify() {
    this.busy.set(true); this.error.set('');
    this.auth.verifyOtp(this.identifier.trim(), this.type, this.otp.trim()).subscribe({
      next: r => {
        this.auth.setSession(r);
        const ret = this.route.snapshot.queryParamMap.get('returnUrl');
        if (this.admin) this.router.navigateByUrl('/admin/dashboard');
        else if (r.user.is_new) this.router.navigate(['/account'], { queryParams: { welcome: 1, returnUrl: ret } });
        else this.router.navigateByUrl(ret && ret.startsWith('/') ? ret : '/');
      },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
  private startWait(s: number) {
    clearInterval(this.timer); this.wait.set(s);
    this.timer = setInterval(() => { this.wait.update(w => Math.max(0, w - 1)); if (this.wait() === 0) clearInterval(this.timer); }, 1000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
}
