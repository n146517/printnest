import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoginResult } from '../core/models/models';
import { OtpLoginComponent } from './otp-login.component';

/** Full-page OTP login for customers (/login) and admin (/admin/login). No passwords. */
@Component({
  selector: 'app-login',
  imports: [RouterLink, OtpLoginComponent],
  template: `
  <div class="page" [class.adm]="admin">
    <aside class="art">
      <a routerLink="/" class="brand light"><img src="assets/img/logo.svg" width="38" height="38" alt=""><span>Printnest<small>.in</small></span></a>
      @if (admin) {
        <div class="pitch"><h1>Admin panel</h1><p>Manage orders, products, pricing and website content.</p></div>
      } @else {
        <div class="pitch"><h1>Your logo on everything.</h1><p>Custom T-shirts, uniforms, badges, ID cards and corporate gifts. Order from just a few pieces.</p>
          <ul class="perks">
            <li><span>&#127912;</span><div><b>Free design preview</b><small>Approve before we print</small></div></li>
            <li><span>&#128176;</span><div><b>Bulk discounts</b><small>Lower price as you order more</small></div></li>
            <li><span>&#128666;</span><div><b>Delivery across India</b><small>Tracked shipping</small></div></li>
            <li><span>&#128274;</span><div><b>Secure OTP login</b><small>No passwords to remember</small></div></li>
          </ul></div>
      }
      <span class="ring r1"></span><span class="ring r2"></span>
    </aside>
    <main class="side">
      <a routerLink="/" class="brand mob"><img src="assets/img/logo.svg" width="34" height="34" alt=""><span>Printnest<small>.in</small></span></a>
      <div class="formbox">
        <h2>{{ admin ? 'Admin sign in' : 'Welcome' }}</h2>
        <p class="muted sub">{{ admin ? 'Sign in with your authorised mobile number or email.' : 'Log in or create an account with a one-time password.' }}</p>
        <app-otp-login [userType]="admin ? 'Admin' : 'Customer'" (done)="onDone($event)" />
        <p class="foot">@if (admin) { <a routerLink="/">&larr; Back to website</a> }
          @else { By continuing you agree to our <a routerLink="/terms">Terms</a> and <a routerLink="/privacy">Privacy Policy</a>. }</p>
      </div>
      @if (!admin) { <a routerLink="/products" class="skip">Continue shopping without login &rarr;</a> }
    </main>
  </div>`,
  styles: [`
  .page{min-height:100vh;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);background:#fff}
  .art{position:relative;overflow:hidden;background:linear-gradient(145deg,#1e1b4b 0%,#5b21b6 55%,#db2777 100%);color:#fff;padding:2.5rem 3rem;display:flex;flex-direction:column}
  .adm .art{background:linear-gradient(145deg,#0f172a 0%,#1e1b4b 60%,#4c1d95 100%)}
  .brand{display:flex;align-items:center;gap:.55rem;font-weight:800;font-size:1.4rem;color:var(--ink);text-decoration:none!important;position:relative;z-index:1}.brand small{color:var(--accent)}.brand.light{color:#fff}.brand.light small{color:#fdba74}
  .pitch{margin:auto 0;position:relative;z-index:1;max-width:460px}.pitch h1{color:#fff;font-size:clamp(2rem,3.6vw,3rem);line-height:1.1;margin-bottom:.8rem}.pitch p{color:#e9d5ff;font-size:1.05rem}
  .perks{list-style:none;padding:0;margin:2rem 0 0;display:grid;gap:.9rem}.perks li{display:flex;gap:.8rem;align-items:center;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(6px);border-radius:14px;padding:.7rem .9rem}
  .perks span{font-size:1.4rem}.perks b{display:block;font-size:.95rem}.perks small{color:#ddd6fe}
  .ring{position:absolute;border-radius:50%;border:1px solid rgba(255,255,255,.15)}.r1{width:520px;height:520px;right:-220px;top:-180px;background:rgba(255,255,255,.05)}.r2{width:340px;height:340px;left:-140px;bottom:-140px;background:rgba(249,115,22,.18);border:0;filter:blur(10px)}
  .side{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2rem 1.25rem;background:linear-gradient(180deg,#fff,#faf8ff)}
  .formbox{width:100%;max-width:400px;animation:rise .45s ease both}.formbox h2{font-size:1.9rem;margin-bottom:.3rem}.sub{margin-bottom:1.5rem}
  .foot{font-size:.8rem;color:var(--muted);text-align:center;margin-top:1.4rem}.skip{margin-top:2rem;font-size:.9rem;font-weight:600}
  .mob{display:none}
  @media (max-width:880px){.page{grid-template-columns:minmax(0,1fr)}.art{display:none}.side{justify-content:flex-start;padding-top:2rem}.mob{display:flex;margin-bottom:2.2rem}.formbox h2{font-size:1.6rem}}`]
})
export class LoginComponent {
  private router = inject(Router); private route = inject(ActivatedRoute);
  admin = !!this.route.snapshot.data['admin'];
  onDone(r: LoginResult) {
    const ret = this.route.snapshot.queryParamMap.get('returnUrl');
    const safe = ret && ret.startsWith('/') && !ret.startsWith('//') ? ret : null;
    if (this.admin) this.router.navigateByUrl('/admin/dashboard');
    else this.router.navigateByUrl(safe ?? '/');
  }
}