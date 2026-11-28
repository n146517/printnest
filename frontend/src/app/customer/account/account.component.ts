import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Address, Profile } from '../../core/models/models';
import { AddressFormComponent } from '../../shared/address-form.component';
import { addressError, emptyAddress, isEmail, isMobile, isName } from '../../shared/util';

/** One page: personal details (name + the login contact) and saved delivery addresses. */
@Component({
  selector: 'app-account',
  imports: [FormsModule, RouterLink, AddressFormComponent],
  template: `
  <div class="container section">
    <div class="head"><div class="avatar">{{ initial() }}</div><div><h1>{{ p.full_name || 'My Account' }}</h1><p class="muted">{{ p.mobile ? '+91 ' + p.mobile : p.email }}</p></div>
      <div class="row act"><a routerLink="/orders" class="btn ghost sm">My orders</a><button class="btn ghost sm" (click)="auth.logout()">Logout</button></div></div>
    <div class="cols">
      <section class="card">
        <h3>Your details</h3>
        <form (ngSubmit)="save()" novalidate>
          @if (err()) { <div class="alert error">{{ err() }}</div> }
          <div class="field"><label for="n">Full name *</label><input id="n" class="form-control" [class.bad]="pe().full_name" name="full_name" [(ngModel)]="p.full_name" (blur)="pt.full_name = true" maxlength="120" autocomplete="name">@if (pe().full_name) { <div class="error-text">{{ pe().full_name }}</div> }</div>
          <div class="field"><label for="m">Mobile number</label><div class="pre"><span>+91</span><input id="m" class="form-control" [class.bad]="pe().mobile" [readonly]="lockedMobile" name="mobile" [ngModel]="p.mobile" (ngModelChange)="setMobile($event)" (blur)="pt.mobile = true" inputmode="numeric" maxlength="13" placeholder="10-digit mobile"></div>@if (pe().mobile) { <div class="error-text">{{ pe().mobile }}</div> }</div>
          <div class="field"><label for="e">Email</label><input id="e" class="form-control" [class.bad]="pe().email" [readonly]="lockedEmail" type="email" name="email" [(ngModel)]="p.email" (blur)="pt.email = true" maxlength="200" placeholder="you@example.com">@if (pe().email) { <div class="error-text">{{ pe().email }}</div> }</div>
          @if (lockedMobile || lockedEmail) { <p class="small muted">&#10003; The number or email you logged in with is verified and cannot be changed.</p> }
          <button class="btn" [disabled]="busy()">{{ busy() ? 'Saving...' : 'Save details' }}</button>
        </form>
      </section>
      <section class="card">
        <div class="row between"><h3>Delivery addresses</h3>@if (!form()) { <button class="btn sm" (click)="edit(null)">+ Add address</button> }</div>
        @if (!form()) {
          @if (!addrs().length) { <p class="muted">No saved address yet. Add one to check out faster.</p> }
          <div class="alist">@for (a of addrs(); track a.address_id) { <div class="addr"><div class="row between"><strong>{{ a.label }}</strong>@if (a.is_default) { <span class="badge on">Default</span> }</div>
            <p class="small">{{ a.full_name }} &middot; {{ a.mobile }}<br>{{ a.line1 }}{{ a.line2 ? ', ' + a.line2 : '' }}<br>{{ a.city }}, {{ a.state }} - {{ a.pincode }}</p>
            <div class="row"><button class="btn ghost sm" (click)="edit(a)">Edit</button><button class="btn ghost sm" (click)="remove(a)">Delete</button></div></div> }</div>
        } @else {
          <h4 class="ft">{{ form()!.address_id ? 'Edit address' : 'New address' }}</h4>
          @if (aerr()) { <div class="alert error">{{ aerr() }}</div> }
          <app-address-form [a]="form()!" [showLabel]="true" [showErrors]="addrSubmitted()" />
          <label class="chk"><input type="checkbox" [(ngModel)]="form()!.is_default"> Make this my default address</label>
          <div class="row"><button class="btn" (click)="saveAddr()" [disabled]="busy()">Save address</button><button class="btn ghost" (click)="form.set(null); aerr.set('')">Cancel</button></div>
        }
      </section>
    </div>
  </div>`,
  styles: [`.head{display:flex;align-items:center;gap:1rem;margin-bottom:1.5rem;flex-wrap:wrap}.head h1{margin:0;font-size:1.6rem}.head p{margin:0}.act{margin-left:auto}
  .avatar{width:60px;height:60px;border-radius:50%;background:var(--grad-brand);color:#fff;display:grid;place-items:center;font-size:1.6rem;font-weight:700;box-shadow:0 8px 20px rgba(91,33,182,.3)}
  .cols{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:1.25rem;align-items:start}@media (max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}}
  h3{margin-bottom:1rem}.ft{margin:.2rem 0 .8rem}.bad{border-color:var(--danger)!important}
  .pre{display:flex}.pre span{display:grid;place-items:center;padding:0 .7rem;border:1px solid #ddd6ea;border-right:0;border-radius:12px 0 0 12px;background:#f8fafc;color:var(--muted);font-weight:600}.pre input{border-radius:0 12px 12px 0}
  input[readonly]{background:#f8fafc;color:var(--muted)}
  .alist{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:.8rem}.addr{border:1.5px solid var(--border);border-radius:14px;padding:.9rem}.addr p{margin:.4rem 0 .7rem}
  .chk{display:flex;gap:.5rem;align-items:center;font-weight:500;margin:.5rem 0 1rem}.chk input{width:18px;height:18px}`]
})
export class AccountComponent {
  auth = inject(AuthService); private api = inject(Api); private toast = inject(ToastService);
  p: Partial<Profile> = {}; addrs = signal<Address[]>([]); form = signal<Address | null>(null);
  busy = signal(false); err = signal(''); aerr = signal(''); lockedMobile = false; lockedEmail = false;
  pt: { full_name?: boolean; mobile?: boolean; email?: boolean; all?: boolean } = {}; addrSubmitted = signal(false);
  constructor() {
    this.api.get<Profile>('/account/profile').subscribe(p => { this.p = p; this.lockedMobile = !!p.mobile; this.lockedEmail = !!p.email; });
    this.loadAddrs();
  }
  initial = () => (this.p.full_name || this.p.email || 'U').trim().charAt(0).toUpperCase();
  setMobile(v: string) { if (!this.lockedMobile) this.p.mobile = (v || '').replace(/\D/g, '').slice(-10); }
  pe(): { full_name?: string; mobile?: string; email?: string } {
    const e: { full_name?: string; mobile?: string; email?: string } = {}, p = this.p, all = this.pt.all;
    if (all || this.pt.full_name) { if (!p.full_name?.trim()) e.full_name = 'Enter your full name.'; else if (!isName(p.full_name)) e.full_name = 'Name can contain letters and spaces only.'; }
    if ((all || this.pt.mobile) && p.mobile && !isMobile(p.mobile)) e.mobile = 'Enter a valid 10-digit mobile number starting with 6-9.';
    if ((all || this.pt.email) && p.email && !isEmail(p.email)) e.email = 'Enter a valid email address.';
    return e;
  }
  private loadAddrs() { this.api.get<Address[]>('/account/addresses').subscribe(a => this.addrs.set(a)); }
  save() {
    this.pt.all = true; if (Object.keys(this.pe()).length) return;
    this.busy.set(true); this.err.set('');
    this.api.put<Profile>('/account/profile', { full_name: this.p.full_name, email: this.p.email || null, mobile: this.p.mobile || null }).subscribe({
      next: p => { this.p = p; this.busy.set(false); this.auth.updateUser({ full_name: p.full_name, email: p.email, mobile: p.mobile, is_new: false }); this.toast.show('Details saved'); },
      error: e => { this.busy.set(false); this.err.set(errMsg(e)); }
    });
  }
  edit(a: Address | null) { this.aerr.set(''); this.addrSubmitted.set(false); this.form.set(a ? { ...a } : { ...emptyAddress(), is_default: !this.addrs().length, full_name: this.p.full_name ?? '', mobile: this.p.mobile ?? '' }); }
  saveAddr() {
    const a = this.form()!; this.addrSubmitted.set(true); const e = addressError(a); if (e) { this.aerr.set('Please fix the highlighted fields.'); return; }
    this.busy.set(true);
    const req = a.address_id ? this.api.put<Address[]>('/account/addresses/' + a.address_id, a) : this.api.post<Address[]>('/account/addresses', a);
    req.subscribe({ next: list => { this.addrs.set(list); this.form.set(null); this.busy.set(false); this.toast.show('Address saved'); }, error: er => { this.busy.set(false); this.aerr.set(errMsg(er)); } });
  }
  remove(a: Address) {
    if (!confirm('Delete this address?')) return;
    this.api.delete<Address[]>('/account/addresses/' + a.address_id).subscribe({ next: l => { this.addrs.set(l); this.toast.show('Address deleted'); }, error: e => this.toast.error(errMsg(e)) });
  }
}