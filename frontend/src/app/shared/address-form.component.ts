import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/services/api.service';
import { Address } from '../core/models/models';
import { INDIAN_STATES, addressErrors } from './util';
import { CITIES_BY_STATE } from './india-locations';

interface PinInfo { pincode: string; state: string; country: string; cities: string[]; areas: string[]; }

/** Address fields with inline validation. Entering a pincode fills state, country and the city list automatically. */
@Component({
  selector: 'app-address-form',
  imports: [FormsModule],
  template: `
  <div class="grid cols-2">
    @if (showLabel()) { <div class="field full"><label>Save as</label><div class="tags">@for (l of labels; track l) { <button type="button" class="tag" [class.on]="a().label === l" (click)="a().label = l">{{ l }}</button> }</div></div> }
    <div class="field"><label>Full name *</label><input class="form-control" [class.bad]="err('full_name')" [(ngModel)]="a().full_name" [ngModelOptions]="{standalone:true}" (blur)="t.full_name = true" autocomplete="name" maxlength="120" placeholder="Receiver's name">
      @if (err('full_name')) { <div class="error-text">{{ err('full_name') }}</div> }</div>
    <div class="field"><label>Mobile *</label><div class="pre"><span>+91</span><input class="form-control" [class.bad]="err('mobile')" [ngModel]="a().mobile" (ngModelChange)="a().mobile = digits($event, 10)" [ngModelOptions]="{standalone:true}" (blur)="t.mobile = true" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="10-digit mobile"></div>
      @if (err('mobile')) { <div class="error-text">{{ err('mobile') }}</div> }</div>
    <div class="field"><label>Pincode *</label><div class="pin"><input class="form-control" [class.bad]="err('pincode')" [ngModel]="a().pincode" (ngModelChange)="onPin($event)" [ngModelOptions]="{standalone:true}" (blur)="t.pincode = true" inputmode="numeric" autocomplete="postal-code" maxlength="6" placeholder="6-digit pincode">
      @if (looking()) { <span class="spin" aria-label="Looking up pincode"></span> }</div>
      @if (err('pincode')) { <div class="error-text">{{ err('pincode') }}</div> } @else if (pinMsg()) { <div class="error-text">{{ pinMsg() }}</div> }</div>
    <div class="field"><label>Country</label><input class="form-control" value="India" readonly tabindex="-1"></div>
    <div class="field"><label>State *</label><select class="form-control" [class.bad]="err('state')" [ngModel]="a().state" (ngModelChange)="onState($event)" [ngModelOptions]="{standalone:true}" (blur)="t.state = true" autocomplete="address-level1">
      <option value="" disabled>Select state</option>@for (s of states; track s) { <option [value]="s">{{ s }}</option> }</select>
      @if (err('state')) { <div class="error-text">{{ err('state') }}</div> }</div>
    <div class="field"><label>City / District *</label>
      <select class="form-control" [class.bad]="err('city')" [disabled]="!a().state" [ngModel]="citySel()" (ngModelChange)="onCity($event)" [ngModelOptions]="{standalone:true}" (blur)="t.city = true" autocomplete="address-level2">
        <option value="" disabled>{{ a().state ? 'Select city' : 'Select state first' }}</option>@for (c of cityList(); track c) { <option [value]="c">{{ c }}</option> }<option value="__other" [hidden]="!a().state">Other (type city)</option></select>
      @if (citySel() === '__other') { <input class="form-control" style="margin-top:.4rem" [class.bad]="err('city')" [(ngModel)]="a().city" [ngModelOptions]="{standalone:true}" maxlength="80" placeholder="Enter your city"> }
      @if (err('city')) { <div class="error-text">{{ err('city') }}</div> }</div>    <div class="field full"><label>House / flat no., street *</label><input class="form-control" [class.bad]="err('line1')" [(ngModel)]="a().line1" [ngModelOptions]="{standalone:true}" (blur)="t.line1 = true" autocomplete="address-line1" maxlength="200" placeholder="e.g. 12, Sector 5, MG Road">
      @if (err('line1')) { <div class="error-text">{{ err('line1') }}</div> }</div>
    <div class="field full"><label>Area / landmark <span class="opt">(optional)</span></label><input class="form-control" [(ngModel)]="a().line2" [ngModelOptions]="{standalone:true}" autocomplete="address-line2" maxlength="200" list="pn-areas" placeholder="Near ...">
      <datalist id="pn-areas">@for (x of areas(); track x) { <option [value]="x"></option> }</datalist></div>
  </div>`,
  styles: [`.full{grid-column:1/-1}.bad{border-color:var(--danger)!important}.opt{font-weight:400;color:var(--muted)}
  .pre{display:flex}.pre span{display:grid;place-items:center;padding:0 .7rem;border:1px solid #ddd6ea;border-right:0;border-radius:12px 0 0 12px;background:#f8fafc;color:var(--muted);font-weight:600}.pre input{border-radius:0 12px 12px 0}
  .pin{position:relative}.spin{position:absolute;right:.8rem;top:50%;margin-top:-9px;width:18px;height:18px;border:2px solid #ddd6fe;border-top-color:#7c3aed;border-radius:50%;animation:spin .7s linear infinite}
  input[readonly]{background:#f8fafc;color:var(--muted)}
  .tags{display:flex;gap:.5rem}.tag{border:1.5px solid var(--border);background:#fff;border-radius:999px;padding:.35rem 1rem;font:inherit;font-size:.88rem;font-weight:600;cursor:pointer}.tag.on{border-color:#7c3aed;background:#f5f3ff;color:var(--primary)}
  @media (max-width:720px){.full{grid-column:auto}}`]
})
export class AddressFormComponent {
  private api = inject(Api);
  a = input.required<Address>(); showLabel = input(false); showErrors = input(false);
  states = INDIAN_STATES; labels = ['Home', 'Office', 'Other']; t: Partial<Record<keyof Address, boolean>> = {};
  other = signal(false);
  cityList(): string[] { const base = CITIES_BY_STATE[this.a().state] ?? []; const extra = this.cities().filter(c => !base.some(b => b.toLowerCase() === c.toLowerCase())); return [...extra, ...base].sort((x, y) => x.localeCompare(y)); }
  citySel(): string { const c = this.a().city; return this.other() ? '__other' : (c && this.cityList().some(x => x.toLowerCase() === c.toLowerCase()) ? this.cityList().find(x => x.toLowerCase() === c.toLowerCase())! : (c ? '__other' : '')); }
  onState(s: string) { const prev = this.a().state; this.a().state = s; if (prev !== s) { this.a().city = ''; this.other.set(false); this.cities.set([]); } }
  onCity(v: string) { if (v === '__other') { this.other.set(true); this.a().city = ''; } else { this.other.set(false); this.a().city = v; } }
  looking = signal(false); pinMsg = signal(''); cities = signal<string[]>([]); areas = signal<string[]>([]);
  private seq = 0;
  digits(v: string, n: number) { return (v || '').replace(/\D/g, '').slice(0, n); }
  err(k: keyof Address): string { return (this.showErrors() || this.t[k]) ? addressErrors(this.a())[k] ?? '' : ''; }
  onPin(v: string) {
    const pin = this.digits(v, 6); this.a().pincode = pin; this.pinMsg.set('');
    if (pin.length < 6) { this.cities.set([]); this.areas.set([]); return; }
    const id = ++this.seq; this.looking.set(true);
    this.api.get<PinInfo>('/catalog/pincode/' + pin).subscribe({
      next: p => {
        if (id !== this.seq) return; this.looking.set(false);
        this.cities.set(p.cities); this.areas.set(p.areas);
        const st = this.states.find(s => s.toLowerCase() === p.state.toLowerCase().replace(/&/g, 'and'));
        this.a().state = st ?? p.state;
        if (!this.states.includes(this.a().state)) this.a().state = '';
        this.other.set(false); this.a().city = p.cities[0] ?? '';
      },
      error: () => { if (id !== this.seq) return; this.looking.set(false); this.cities.set([]); this.areas.set([]); this.pinMsg.set('Could not find this pincode. Please check it or enter city and state yourself.'); }
    });
  }
}