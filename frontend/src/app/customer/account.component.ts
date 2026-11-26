import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errMsg } from '../core/services/api.service';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { Address, Profile } from '../core/models/models';
import { AddressFormComponent } from '../shared/address-form.component';
import { addressError, emptyAddress } from '../shared/util';

@Component({
  selector: 'app-account',
  imports: [FormsModule, RouterLink, AddressFormComponent],
  template: `
  <div class="container section"><div class="page-title row between"><h1>My Account</h1><div class="row"><a routerLink="/orders" class="btn ghost sm">My orders</a><button class="btn ghost sm" (click)="auth.logout()">Logout</button></div></div>
  @if (welcome) { <div class="alert info">Welcome to Printnest! Please complete your profile to continue.</div> }
  <div class="tabs"><button [class.active]="tab() === 'p'" (click)="tab.set('p')">Profile</button><button [class.active]="tab() === 'a'" (click)="tab.set('a')">Delivery addresses</button></div>
  @if (tab() === 'p') {
    <form class="card narrow" (ngSubmit)="save()" #f="ngForm">
      @if (err()) { <div class="alert error">{{ err() }}</div> }
      <div class="field"><label for="n">Full name *</label><input id="n" class="form-control" name="full_name" [(ngModel)]="p.full_name" required minlength="2" maxlength="120" autocomplete="name"></div>
      <div class="field"><label for="m">Mobile number</label><input id="m" class="form-control" name="mobile" [(ngModel)]="p.mobile" inputmode="tel" maxlength="15" autocomplete="tel"></div>
      <div class="field"><label for="e">Email</label><input id="e" class="form-control" type="email" name="email" [(ngModel)]="p.email" maxlength="200" autocomplete="email"></div>
      <button class="btn" [disabled]="f.invalid || busy()">{{ busy() ? 'Saving...' : 'Save profile' }}</button>
    </form>
  } @else {
    <div class="grid cols-2">
      @for (a of addrs(); track a.address_id) { <div class="card"><div class="row between"><strong>{{ a.label }}</strong>@if (a.is_default) { <span class="badge on">Default</span> }</div>
        <p class="small">{{ a.full_name }}<br>{{ a.line1 }}{{ a.line2 ? ', ' + a.line2 : '' }}<br>{{ a.city }}, {{ a.state }} - {{ a.pincode }}<br>{{ a.mobile }}</p>
        <div class="row"><button class="btn ghost sm" (click)="edit(a)">Edit</button><button class="btn ghost sm" (click)="remove(a)">Delete</button></div></div> }
    </div>
    @if (!form()) { <p style="margin-top:1rem"><button class="btn" (click)="edit(null)">+ Add new address</button></p> }
    @else { <div class="card narrow" style="margin-top:1rem"><h3>{{ form()!.address_id ? 'Edit address' : 'New address' }}</h3>
      @if (err()) { <div class="alert error">{{ err() }}</div> }
      <app-address-form [a]="form()!" [showLabel]="true" />
      <label class="chk"><input type="checkbox" [(ngModel)]="form()!.is_default"> Make this my default address</label>
      <div class="row"><button class="btn" (click)="saveAddr()" [disabled]="busy()">Save address</button><button class="btn ghost" (click)="form.set(null); err.set('')">Cancel</button></div></div> }
  }</div>`,
  styles: [`.narrow{max-width:640px}.chk{display:flex;gap:.5rem;align-items:center;font-weight:500;margin:.5rem 0 1rem}.chk input{width:18px;height:18px}`]
})
export class AccountComponent {
  auth = inject(AuthService); private api = inject(Api); private toast = inject(ToastService); private route = inject(ActivatedRoute); private router = inject(Router);
  tab = signal<'p' | 'a'>('p'); p: Partial<Profile> = {}; addrs = signal<Address[]>([]); form = signal<Address | null>(null);
  busy = signal(false); err = signal(''); welcome = !!this.route.snapshot.queryParamMap.get('welcome');
  constructor() {
    this.api.get<Profile>('/account/profile').subscribe(p => this.p = p);
    this.loadAddrs();
  }
  private loadAddrs() { this.api.get<Address[]>('/account/addresses').subscribe(a => this.addrs.set(a)); }
  save() {
    this.busy.set(true); this.err.set('');
    this.api.put<Profile>('/account/profile', { full_name: this.p.full_name, email: this.p.email || null, mobile: this.p.mobile || null }).subscribe({
      next: p => { this.p = p; this.busy.set(false); this.auth.updateUser({ full_name: p.full_name, email: p.email, mobile: p.mobile, is_new: false }); this.toast.show('Profile saved');
        const ret = this.route.snapshot.queryParamMap.get('returnUrl'); if (this.welcome) this.router.navigateByUrl(ret && ret.startsWith('/') ? ret : '/'); },
      error: e => { this.busy.set(false); this.err.set(errMsg(e)); }
    });
  }
  edit(a: Address | null) { this.err.set(''); this.form.set(a ? { ...a } : { ...emptyAddress(), full_name: this.p.full_name ?? '', mobile: this.p.mobile ?? '' }); }
  saveAddr() {
    const a = this.form()!; const e = addressError(a); if (e) { this.err.set(e); return; }
    this.busy.set(true);
    const req = a.address_id ? this.api.put<Address[]>('/account/addresses/' + a.address_id, a) : this.api.post<Address[]>('/account/addresses', a);
    req.subscribe({ next: list => { this.addrs.set(list); this.form.set(null); this.busy.set(false); this.toast.show('Address saved'); }, error: er => { this.busy.set(false); this.err.set(errMsg(er)); } });
  }
  remove(a: Address) {
    if (!confirm('Delete this address?')) return;
    this.api.delete<Address[]>('/account/addresses/' + a.address_id).subscribe({ next: l => { this.addrs.set(l); this.toast.show('Address deleted'); }, error: e => this.toast.error(errMsg(e)) });
  }
}
