import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, OptionValue, ProductDetail, ProductOption } from '../../core/models/models';
import { ImageUploadComponent } from '../../shared/image-upload.component';

@Component({
  selector: 'app-product-form',
  imports: [FormsModule, RouterLink, ImageUploadComponent],
  template: `<p class="small"><a routerLink="/admin/products">&larr; Products</a></p><h1>{{ id ? 'Edit product' : 'Add product' }}</h1>
  @if (loading()) { <div class="spinner"></div> } @else {
  <form (ngSubmit)="save()" #f="ngForm" class="stack">
    @if (err()) { <div class="alert error">{{ err() }}</div> }
    <section class="card"><h3>Basic details</h3><div class="grid cols-2">
      <div class="field"><label>Product name *</label><input class="form-control" name="name" [(ngModel)]="p.name" required minlength="2" maxlength="160"></div>
      <div class="field"><label>Category *</label><select class="form-control" name="cat" [(ngModel)]="p.category_id" required>@for (c of cats(); track c.category_id) { <option [ngValue]="c.category_id">{{ c.name }}</option> }</select></div></div>
      <div class="field"><label>Short description</label><input class="form-control" name="sd" [(ngModel)]="p.short_description" maxlength="300"></div>
      <div class="field"><label>Detailed description</label><textarea class="form-control" name="desc" [(ngModel)]="p.description" rows="5"></textarea></div>
      <div class="row"><label class="chk"><input type="checkbox" name="av" [(ngModel)]="p.is_available"> Available for ordering</label><label class="chk"><input type="checkbox" name="ft" [(ngModel)]="p.is_featured"> Featured on home page</label></div></section>
    <section class="card"><h3>Pricing &amp; offer</h3>
      <p class="small muted">Enter the MRP and the offer % of this product. The selling price is calculated for you. You can also type the selling price and the % is calculated. Each product has its own offer, e.g. Round Neck 5%, Polo 8%.</p>
      <div class="grid cols-3">
      <div class="field"><label>MRP per unit (&#8377;)</label><input class="form-control" type="number" step="0.01" min="0" name="cp" [ngModel]="p.compare_price" (ngModelChange)="onMrp($event)"></div>
      <div class="field"><label>Offer / discount (%)</label><input class="form-control" type="number" step="0.1" min="0" max="95" name="disc" [ngModel]="disc" (ngModelChange)="onDisc($event)" placeholder="e.g. 5"></div>
      <div class="field"><label>Selling price per unit (&#8377;) *</label><input class="form-control" type="number" step="0.01" min="0" name="bp" [ngModel]="p.base_price" (ngModelChange)="onSell($event)" required></div></div>
      @if (p.compare_price > 0 && p.base_price > 0 && p.compare_price > p.base_price) { <div class="alert success">Customer will see: <b>&#8377;{{ p.base_price }}</b>&nbsp; <s>&#8377;{{ p.compare_price }}</s>&nbsp; <b>{{ disc }}% OFF</b> (saves &#8377;{{ round2(p.compare_price - p.base_price) }} per piece)</div> }
      <div class="grid cols-3">
      <div class="field"><label>Minimum order quantity *</label><input class="form-control" type="number" min="1" name="mq" [(ngModel)]="p.min_quantity" required></div>
      <div class="field"><label>Quantity step *</label><input class="form-control" type="number" min="1" name="qs" [(ngModel)]="p.quantity_step" required></div>
      <div class="field"><label>Unit label</label><input class="form-control" name="ul" [(ngModel)]="p.unit_label" maxlength="20" placeholder="pcs, cards, sheets"></div></div>
      <h4>Bulk discount (quantity-based pricing)</h4><p class="small muted">Customer pays less per piece when ordering more. Fill any one of: % off or price per piece, the other is calculated from the selling price. Changing the selling price above updates these prices and keeps the same %.</p>
      @if (p.price_tiers.length) { <div class="row tierh small muted"><span>From qty</span><span>% off</span><span>Price per piece (&#8377;)</span><span></span></div> }
      @for (t of p.price_tiers; track $index; let i = $index) { <div class="row tier"><input class="form-control" type="number" min="1" [name]="'tq' + i" [(ngModel)]="t.min_qty" placeholder="From qty" aria-label="From quantity"><input class="form-control" type="number" step="0.1" min="0" max="95" [name]="'tpc' + i" [ngModel]="tierPct(t)" (ngModelChange)="setTierPct(t, $event)" placeholder="% off" aria-label="Percent off"><input class="form-control" type="number" step="0.01" min="0" [name]="'tp' + i" [(ngModel)]="t.unit_price" placeholder="Unit price" aria-label="Unit price"><button type="button" class="btn ghost sm" (click)="p.price_tiers.splice(i, 1)">Remove</button></div> }
      <div class="row"><button type="button" class="btn ghost sm" (click)="addTier()">+ Add price tier</button><button type="button" class="btn ghost sm" (click)="autoTiers()">&#9889; Auto-fill bulk discounts</button></div></section>
    <section class="card"><h3>Images</h3>
      @for (im of p.images; track $index; let i = $index) { <div class="row" style="margin-bottom:.5rem"><app-image-upload [(url)]="im.image_url" /><button type="button" class="btn ghost sm" (click)="p.images.splice(i, 1)">Delete</button>@if (i === 0) { <span class="badge on">Primary</span> }</div> }
      <button type="button" class="btn ghost sm" (click)="p.images.push({ image_url: '', is_primary: false })">+ Add image</button></section>
    <section class="card"><h3>Customization options</h3><p class="small muted">Everything the customer can choose on this product. Add a colour here and it appears on the website automatically. Price changes apply per unit or once per order line (flat).</p>
      <div class="tip"><div><b>Adding a T-shirt?</b> One click adds colours, sizes (Men / Women) and logo upload.</div><button type="button" class="btn sm" (click)="tshirtSetup()">&#9889; T-shirt quick setup</button></div>
      <datalist id="clrnames">@for (c of colourList; track c.n) { <option [value]="c.n"></option> }</datalist>
      @for (o of p.options; track $index; let oi = $index) { <div class="opt">
        @if (nameKey(o) === '__other') {
        <div class="grid cols-2"><div class="field"><label>Option name *</label><select class="form-control" [name]="'os' + oi" [ngModel]="nameKey(o)" (ngModelChange)="pickName(o, $event)">@for (n of namePresets; track n.name) { <option [value]="n.name">{{ n.name }}</option> }<option value="__other">Other (type your own)</option></select>@if (nameKey(o) === '__other') { <input class="form-control" style="margin-top:.4rem" [name]="'on' + oi" [ngModel]="o.name" (ngModelChange)="onName(o, $event)" maxlength="80" placeholder="Type option name, e.g. Fabric"> }</div>
          <div class="field"><label>How does the customer choose?</label><select class="form-control" [name]="'ot' + oi" [(ngModel)]="o.input_type"><option value="select">Pick from a list</option><option value="matrix">Enter quantity per size</option><option value="file">Upload a file</option><option value="text">Type some text</option></select>
            <small class="muted hint">{{ typeHelp(o.input_type) }}</small></div></div>
        } @else { <h4 class="otitle">{{ o.name }} <small class="muted">{{ typeHelp(o.input_type) }}</small></h4> }
        <label class="chk"><input type="checkbox" [name]="'or' + oi" [(ngModel)]="o.is_required"> Required</label>
        @if (o.input_type === 'matrix') { <div class="field"><label>Groups (comma separated, e.g. Men, Women)</label><input class="form-control" [name]="'og' + oi" [ngModel]="(o.groups || []).join(', ')" (ngModelChange)="setGroups(o, $event)"></div> }
        @if (o.input_type === 'select' || o.input_type === 'matrix') { @for (v of o.values; track $index; let vi = $index) { <div class="row val">
          @if (o.code === 'colour') { <input type="color" class="clr" [name]="'vh' + oi + '_' + vi" [ngModel]="v.color_hex || '#000000'" (ngModelChange)="v.color_hex = $event" title="Swatch colour (click to change)"><code class="hex">{{ v.color_hex || '#000000' }}</code> }
          @if (o.code === 'colour') { <select class="form-control" [name]="'vs' + oi + '_' + vi" [ngModel]="colourKey(v)" (ngModelChange)="pickColour(v, $event)"><option value="" disabled>Select colour</option>@for (c of colourList; track c.n) { <option [value]="c.n">{{ c.n }}</option> }<option value="__other">Other (custom colour)</option></select>@if (colourKey(v) === '__other') { <input class="form-control" [name]="'vl' + oi + '_' + vi" [(ngModel)]="v.label" placeholder="Colour name" maxlength="120"> } } @else { <input class="form-control" [name]="'vl' + oi + '_' + vi" [(ngModel)]="v.label" [placeholder]="o.input_type === 'matrix' ? 'Size (S, M, L)' : 'Label'" maxlength="120"> }<input class="form-control" type="number" step="0.01" [name]="'va' + oi + '_' + vi" [(ngModel)]="v.price_adjust" placeholder="+/- price">
          <select class="form-control" [name]="'vm' + oi + '_' + vi" [(ngModel)]="v.price_mode"><option value="per_unit">per unit</option><option value="flat">flat (once)</option></select>
          @if (o.input_type === 'select') { <label class="chk"><input type="checkbox" [name]="'vd' + oi + '_' + vi" [(ngModel)]="v.is_default" (ngModelChange)="onDefault(o, v)"> Default</label> }<label class="chk"><input type="checkbox" [name]="'vx' + oi + '_' + vi" [(ngModel)]="v.is_active"> Active</label>
          <button type="button" class="btn ghost sm" (click)="o.values.splice(vi, 1)">&times;</button>
          @if (o.input_type === 'matrix' && colourNames().length) { <div class="vimg"><span class="small muted">Not available in (tap a colour to mark it):</span><div class="chips">@for (cn of colourNames(); track cn) { <button type="button" class="chip" [class.off]="isNa(v, cn)" (click)="toggleNa(v, cn)">{{ isNa(v, cn) ? '&#10005; ' : '' }}{{ cn }}</button> }</div></div> }
          @if (o.code === 'colour') { <div class="vimg"><span class="small muted">Product image for this colour:</span><app-image-upload [(url)]="v.image_url" /></div> }</div> }
          @if (o.code === 'colour') { <div class="chips"><span class="small muted">Quick add:</span>@for (c of colourList; track c.n) { <button type="button" class="chip" [disabled]="hasColour(o, c.n)" (click)="addPreset(o, c)"><i [style.background]="c.h"></i>{{ c.n }}</button> }</div> }
          <button type="button" class="btn ghost sm" (click)="addValue(o)">+ Add {{ o.code === 'colour' ? 'custom colour' : o.input_type === 'matrix' ? 'size' : 'value' }}</button> }
        <div><button type="button" class="btn danger sm" style="margin-top:.5rem" (click)="p.options.splice(oi, 1)">Remove option</button></div></div> }
      <div class="row"><select class="form-control addsel" aria-label="Add option" (change)="addPresetOption($any($event.target).value); $any($event.target).value = ''"><option value="">+ Add option...</option><option value="colour">Colour</option><option value="sizes">Sizes (Men / Women)</option><option value="logo">Logo upload</option><option value="material">Material</option><option value="paper">Paper type</option><option value="finish">Finish (matte / glossy)</option><option value="text">Name / text from customer</option><option value="other">Something else (blank)</option></select></div></section>
    <div class="row"><button class="btn" [disabled]="busy() || f.invalid">{{ busy() ? 'Saving...' : 'Save product' }}</button><a routerLink="/admin/products" class="btn ghost">Cancel</a></div>
  </form> }`,
  styles: [`.chk{display:flex;gap:.4rem;align-items:center;font-weight:500;margin:0}.chk input{width:18px;height:18px}.tier input{max-width:180px}.opt{border:1px solid var(--border);border-radius:10px;padding:.8rem;margin-bottom:.8rem;background:#fafbff}
  .clr{width:44px;height:44px;border:0;padding:0;background:none;cursor:pointer}.vimg{flex:1 1 100%;margin:.2rem 0 .6rem}.hex{font-size:.75rem;color:var(--muted);background:#f1f5f9;padding:.15rem .4rem;border-radius:6px}.tier input{flex:1;min-width:90px}.tierh span{flex:1;min-width:90px}.tierh span:last-child{flex:none;width:76px}
  .tip{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;background:#f5f3ff;border:1px dashed #c4b5fd;border-radius:12px;padding:.7rem .9rem;margin-bottom:.9rem;font-size:.9rem}
  .hint{display:block;margin-top:.25rem;line-height:1.3}.chips{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;margin:.6rem 0}
  .chip{display:inline-flex;align-items:center;gap:.35rem;border:1px solid var(--border);background:#fff;border-radius:999px;padding:.25rem .65rem;font-size:.8rem;cursor:pointer}.chip i{width:14px;height:14px;border-radius:50%;border:1px solid rgba(0,0,0,.2)}.chip.off{background:#fee2e2;border-color:#fca5a5;color:#991b1b;text-decoration:line-through}.chip:disabled{opacity:.4;cursor:default}.chip:not(:disabled):hover{background:var(--primary-soft)}
  .val{margin-top:.4rem}.otitle{margin:0 0 .5rem}.otitle small{display:block;font-weight:400;font-size:.8rem}.addsel{max-width:260px;font-weight:600;color:var(--primary)}.val input.form-control,.val select{flex:1;min-width:110px}`]
})
export class ProductFormComponent {
  private api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router); private toast = inject(ToastService);
  id = this.route.snapshot.paramMap.get('id');
  cats = signal<Category[]>([]); loading = signal(true); busy = signal(false); err = signal('');
  p: any = { category_id: null, name: '', short_description: '', description: '', base_price: 0, min_quantity: 1, quantity_step: 1, unit_label: 'pcs', is_available: true, is_featured: false, images: [{ image_url: '', is_primary: true }], price_tiers: [], options: [] };
  constructor() {
    this.api.get<Category[]>('/admin/categories').subscribe(c => { this.cats.set(c); if (!this.id) { this.p.category_id = c[0]?.category_id; this.loading.set(false); } });
    if (this.id) this.api.get<ProductDetail>('/admin/products/' + this.id).subscribe(p => { this.p = p; this.disc = p.compare_price && p.compare_price > p.base_price ? this.round2((1 - p.base_price / p.compare_price) * 100) : null; this.loading.set(false); });
  }
  disc: number | null = null;
  colourNames(): string[] { const o = this.p.options.find((x: ProductOption) => x.code === 'colour'); return (o?.values ?? []).map((v: OptionValue) => (v.label || '').trim()).filter((x: string) => x); }
  isNa(v: OptionValue, c: string) { return !!v.unavailable_colours?.includes(c); }
  toggleNa(v: OptionValue, c: string) { const l = v.unavailable_colours ?? []; v.unavailable_colours = l.includes(c) ? l.filter(x => x !== c) : [...l, c]; }
  colourKey(v: OptionValue) { const l = v.label ?? ''; if (l === '') return ''; const m = this.colourList.find(c => c.n.toLowerCase() === l.trim().toLowerCase()); return m ? m.n : '__other'; }
  pickColour(v: OptionValue, key: string) {
    if (key === '__other') { v.label = ' '; return; }
    const c = this.colourList.find(x => x.n === key); if (c) { v.label = c.n; v.color_hex = c.h; }
  }
  namePresets = [
    { name: 'Select Colour', code: 'colour', type: 'select' }, { name: 'Sizes', code: 'sizes', type: 'matrix' },
    { name: 'Your logo / artwork', code: 'artwork', type: 'file' }, { name: 'Design preview', code: 'design_preview', type: 'file' },
    { name: 'Special Instructions', code: 'instructions', type: 'text' }, { name: 'Material', code: 'material', type: 'select' },
    { name: 'Paper Type', code: 'paper_type', type: 'select' }, { name: 'Finish', code: 'finish', type: 'select' }, { name: 'Name / Text', code: 'custom_text', type: 'text' }];
  nameKey(o: ProductOption) { return this.namePresets.some(n => n.name === o.name) ? o.name : '__other'; }
  pickName(o: ProductOption, key: string) {
    if (key === '__other') { o.name = ''; return; }
    const n = this.namePresets.find(x => x.name === key); if (!n) return;
    if (this.p.options.some((x: ProductOption) => x !== o && x.code === n.code)) { this.toast.show(n.name + ' is already added'); return; }
    o.name = n.name; o.input_type = n.type as ProductOption['input_type'];
    if (!o.option_id) o.code = n.code;
    if (n.type === 'matrix' && !o.groups?.length) o.groups = ['Men', 'Women'];
  }
  slug(s: string) { return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30); }
  onName(o: ProductOption, name: string) {
    const prev = o.name; o.name = name;
    if (!o.option_id && (!o.code || o.code === this.slug(prev))) o.code = this.slug(name) || 'option';
  }
  addPresetOption(k: string) {
    const mk = (name: string, code: string, input_type: string, values: unknown[] = []) => { if (this.has(code)) { this.toast.show(name + ' is already added'); return; } this.p.options.push({ name, code, input_type, is_required: false, values }); };
    switch (k) {
      case 'colour': this.addColourOption(); break;
      case 'sizes': this.addSizeOption(); break;
      case 'logo': this.addLogoOptions(); break;
      case 'material': mk('Material', 'material', 'select'); break;
      case 'paper': mk('Paper Type', 'paper_type', 'select'); break;
      case 'finish': mk('Finish', 'finish', 'select', [{ label: 'Matte', price_adjust: 0, price_mode: 'per_unit', is_default: true, is_active: true }, { label: 'Glossy', price_adjust: 0, price_mode: 'per_unit', is_default: false, is_active: true }]); break;
      case 'text': mk('Name / Text', 'custom_text', 'text'); break;
      case 'other': this.addOption(); break;
    }
  }
  colourList = [
    { n: 'Black', h: '#111827' }, { n: 'White', h: '#ffffff' }, { n: 'Navy', h: '#1e3a8a' }, { n: 'Royal Blue', h: '#2563eb' }, { n: 'Sky Blue', h: '#38bdf8' },
    { n: 'Red', h: '#dc2626' }, { n: 'Maroon', h: '#7f1d1d' }, { n: 'Grey', h: '#9ca3af' }, { n: 'Charcoal', h: '#374151' }, { n: 'Orange', h: '#f97316' },
    { n: 'Yellow', h: '#facc15' }, { n: 'Green', h: '#16a34a' }, { n: 'Bottle Green', h: '#14532d' }, { n: 'Pink', h: '#ec4899' }, { n: 'Purple', h: '#7c3aed' },
    { n: 'Brown', h: '#78350f' }, { n: 'Beige', h: '#e7d3b0' }, { n: 'Teal', h: '#0d9488' }];
  round2 = (n: number) => Math.round(n * 100) / 100;
  typeHelp(t: string) {
    return ({ select: 'Customer picks one value from a list (colour, material, paper type).', matrix: 'Customer enters a quantity for each size (S, M, L...). Total quantity comes from here.', file: 'Customer uploads a file (logo / artwork).', text: 'Customer types free text (name, instructions).' } as Record<string, string>)[t] ?? '';
  }
  private rescaleTiers(oldBase: number, newBase: number) {
    if (!(oldBase > 0) || !(newBase > 0)) return;
    for (const t of this.p.price_tiers) t.unit_price = this.round2(t.unit_price * newBase / oldBase);
  }
  private setBase(b: number) { const old = Number(this.p.base_price) || 0; this.p.base_price = b; this.rescaleTiers(old, b); }
  onMrp(v: number | null) {
    this.p.compare_price = v ?? null;
    if (v && this.disc != null && this.disc >= 0) this.setBase(this.round2(v * (1 - this.disc / 100)));
    else if (v && this.p.base_price > 0) this.disc = this.round2((1 - this.p.base_price / v) * 100);
  }
  onDisc(v: number | null) {
    this.disc = v;
    if (this.p.compare_price > 0 && v != null && v >= 0) this.setBase(this.round2(this.p.compare_price * (1 - v / 100)));
  }
  onSell(v: number | null) {
    this.setBase(Number(v) || 0);
    this.disc = this.p.compare_price > 0 && this.p.base_price > 0 ? Math.max(0, this.round2((1 - this.p.base_price / this.p.compare_price) * 100)) : null;
  }
  tierPct(t: { unit_price: number }) { const b = Number(this.p.base_price); return b > 0 ? this.round2((1 - t.unit_price / b) * 100) : 0; }
  setTierPct(t: { unit_price: number }, pct: number | null) { t.unit_price = this.round2(this.p.base_price * (1 - (pct ?? 0) / 100)); }
  addTier() { const last = this.p.price_tiers[this.p.price_tiers.length - 1]; this.p.price_tiers.push({ min_qty: last ? last.min_qty * 2 : this.p.min_quantity * 2, unit_price: last ? last.unit_price : this.p.base_price }); }
  autoTiers() {
    const f = Math.max(1, Number(this.p.min_quantity) / 2);
    this.p.price_tiers = [[3, 8], [6, 15], [11, 23], [15, 28], [20, 33], [30, 38], [50, 43], [76, 48]]
      .map(([q, pc]) => ({ min_qty: Math.round(q * f), unit_price: this.round2(this.p.base_price * (1 - pc / 100)) }));
  }
  hasColour(o: ProductOption, name: string) { return o.values.some(v => v.label.trim().toLowerCase() === name.toLowerCase()); }
  addPreset(o: ProductOption, c: { n: string; h: string }) {
    o.values.push({ label: c.n, color_hex: c.h, image_url: '', price_adjust: 0, price_mode: 'per_unit', is_default: o.values.length === 0, is_active: true } as OptionValue);
  }
  onLabel(o: ProductOption, v: OptionValue, label: string) {
    v.label = label;
    if (o.code === 'colour') { const m = this.colourList.find(c => c.n.toLowerCase() === label.trim().toLowerCase()); if (m) v.color_hex = m.h; }
  }
  tshirtSetup() {
    if (!this.has('colour')) {
      this.addColourOption(); const o = this.p.options.find((x: ProductOption) => x.code === 'colour') as ProductOption;
      o.values = []; for (const n of ['Black', 'Navy', 'Red', 'Grey', 'White', 'Maroon', 'Royal Blue', 'Orange']) this.addPreset(o, this.colourList.find(c => c.n === n)!);
    }
    this.addSizeOption(); this.addLogoOptions();
    if (this.p.price_tiers.length === 0 && this.p.base_price > 0) this.autoTiers();
    if (!(this.p.min_quantity > 1)) this.p.min_quantity = 2;
    this.toast.show('T-shirt options added. Upload an image for each colour.');
  }
  addOption() { this.p.options.push({ name: '', code: '', input_type: 'select', is_required: false, values: [] } as ProductOption); }
  setGroups(o: ProductOption, s: string) { o.groups = s.split(',').map(x => x.trim()).filter(x => x); }
  has(code: string) { return this.p.options.some((o: ProductOption) => o.code === code); }
  addColourOption() { if (this.has('colour')) return; this.p.options.unshift({ name: 'Select Colour', code: 'colour', input_type: 'select', is_required: true, values: [{ label: 'Black', color_hex: '#111827', image_url: '', price_adjust: 0, price_mode: 'per_unit', is_default: true, is_active: true }] }); }
  addSizeOption() { if (this.has('sizes')) return; this.p.options.push({ name: 'Sizes', code: 'sizes', input_type: 'matrix', is_required: true, groups: ['Men', 'Women'], values: ['S', 'M', 'L', 'XL', '2XL'].map(s => ({ label: s, price_adjust: 0, price_mode: 'per_unit', is_default: false, is_active: true })) }); }
  addLogoOptions() { for (const [code, name] of [['artwork', 'Your logo / artwork'], ['design_preview', 'Design preview'], ['instructions', 'Special Instructions']]) if (!this.has(code)) this.p.options.push({ name, code, input_type: code === 'instructions' ? 'text' : 'file', is_required: false, values: [] }); }
  addValue(o: ProductOption) { o.values.push({ label: '', price_adjust: 0, price_mode: 'per_unit', is_default: o.values.length === 0, is_active: true, color_hex: o.code === 'colour' ? '#808080' : null, image_url: '' } as OptionValue); }
  onDefault(o: ProductOption, v: OptionValue) { if (v.is_default) o.values.forEach(x => { if (x !== v) x.is_default = false; }); }
  save() {
    this.busy.set(true); this.err.set('');
    const body = { ...this.p, images: this.p.images.filter((i: { image_url: string }) => i.image_url).map((i: { image_url: string }, idx: number) => ({ image_url: i.image_url, is_primary: idx === 0 })) };
    const req = this.id ? this.api.put<ProductDetail>('/admin/products/' + this.id, body) : this.api.post<ProductDetail>('/admin/products', body);
    req.subscribe({ next: () => { this.toast.show('Product saved'); this.router.navigate(['/admin/products']); }, error: e => { this.busy.set(false); this.err.set(errMsg(e)); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
  }
}





