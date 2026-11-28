import { Component, inject, viewChild } from '@angular/core';
import { LoginPromptService } from '../core/services/login-prompt.service';
import { OtpLoginComponent } from '../auth/otp-login.component';

/** Login popup shown when a guest proceeds to checkout (or taps the account icon). The guest cart is kept and moved to the account after login. */
@Component({
  selector: 'app-login-modal',
  imports: [OtpLoginComponent],
  template: `@if (prompt.open()) {
  <div class="scrim" (click)="close()"></div>
  <div class="box" role="dialog" aria-modal="true" aria-labelledby="lm-title">
    <button class="x" (click)="close()" aria-label="Close">&times;</button>
    <div class="head"><img src="assets/img/logo.svg" width="40" height="40" alt=""><div><h3 id="lm-title">{{ prompt.title() }}</h3><p>{{ prompt.subtitle() }}</p></div></div>
    <app-otp-login userType="Customer" (done)="prompt.close(true)" />
    <p class="safe">&#128274; Your cart is saved. We never share your number.</p>
  </div> }`,
  styles: [`.scrim{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);z-index:300;animation:fade .2s ease}
  .box{position:fixed;z-index:310;left:50%;top:50%;transform:translate(-50%,-50%);width:min(430px,94vw);max-height:94vh;overflow-y:auto;background:#fff;border-radius:22px;padding:1.6rem 1.5rem 1.2rem;box-shadow:0 30px 70px rgba(15,23,42,.3);animation:pop .22s ease}
  .x{position:absolute;right:.8rem;top:.6rem;width:36px;height:36px;border-radius:50%;border:0;background:#f1f5f9;font-size:1.4rem;line-height:1;cursor:pointer;color:#475569}.x:hover{background:#e2e8f0}
  .head{display:flex;gap:.8rem;align-items:center;margin-bottom:1.2rem;padding-right:2rem}.head h3{margin:0;font-size:1.2rem}.head p{margin:.1rem 0 0;font-size:.85rem;color:var(--muted)}
  .safe{text-align:center;font-size:.78rem;color:var(--muted);margin:1rem 0 0}
  @keyframes pop{from{opacity:0;transform:translate(-50%,-46%)}to{opacity:1;transform:translate(-50%,-50%)}}@keyframes fade{from{opacity:0}}
  @media (max-width:520px){.box{top:auto;bottom:0;transform:translateX(-50%);width:100vw;border-radius:22px 22px 0 0;animation:none}}`]
})
export class LoginModalComponent {
  prompt = inject(LoginPromptService);
  private form = viewChild(OtpLoginComponent);
  close() { this.form()?.reset(); this.prompt.close(false); }
}