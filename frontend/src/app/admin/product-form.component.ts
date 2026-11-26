import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errMsg } from '../core/services/api.service';
import { ToastService } from '../core/services/toast.service';
import { Category, OptionValue, ProductDetail, ProductOption } from '../core/models/models';
import { ImageUploadComponent } from '../shared/image-upload.component';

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
    <section class="card"><h3>Pricing &amp; quantity</h3><div class="grid cols-3">
      <div class="field"><label>Base price per unit (&#8377;) *</label><input class="form-control" type="number" step="0.01" min="0" name="bp" [(ngModel)]="p.base_price" required></div>
      <div class="field"><label>MRP per unit (&#8377;, optional, shown struck-through)</label><input class="form-control" type="number" step="0.01" min="0" name="cp" [(ngModel)]="p.compare_price"></div>
      <div class="field"><label>Minimum order quantity *</label><input class="form-control" type="number" min="1" name="mq" [(ngModel)]="p.min_quantity" required></div>
      <div class="field"><label>Quantity step *</label><input class="form-control" type="number" min="1" name="qs" [(ngModel)]="p.quantity_step" required></div>
      <div class="field"><label>Unit label</label><input class="form-control" name="ul" [(ngModel)]="p.unit_label" maxlength="20" placeholder="pcs, cards, sheets"></div></div>
      <h4>Quantity-based pricing</h4><p class="small muted">Price per piece used when the quantity is at least the given amount. Left box: from quantity. Right box: price per piece (&#8377;).</p>
      @for (t of p.price_tiers; track $index; let i = $index) { <div class="row tier"><input class="form-control" type="number" min="1" [name]="'tq' + i" [(ngModel)]="t.min_qty" placeholder="Min qty"><input class="form-control" type="number" step="0.01" min="0" [name]="'tp' + i" [(ngModel)]="t.unit_price" placeholder="Unit price"><button type="button" class="btn ghost sm" (click)="p.price_tiers.splice(i, 1)">Remove</button></div> }
      <button type="button" class="btn ghost sm" (click)="p.price_tiers.push({ min_qty: p.min_quantity * 5, unit_price: p.base_price })">+ Add price tier</button></section>
    <section class="card"><h3>Images</h3>
      @for (im of p.images; track $index; let i = $index) { <div class="row" style="margin-bottom:.5rem"><app-image-upload [(url)]="im.image_url" /><button type="button" class="btn ghost sm" (click)="p.images.splice(i, 1)">Delete</button>@if (i === 0) { <span class="badge on">Primary</span> }</div> }
      <button type="button" class="btn ghost sm" (click)="p.images.push({ image_url: '', is_primary: false })">+ Add image</button></section>
    <section class="card"><h3>Customization options</h3><p class="small muted">Everything the customer can choose on this product. Add a colour here and it appears on the website automatically. Price changes apply per unit or once per order line (flat).</p>
      @for (o of p.options; track $index; let oi = $index) { <div class="opt">
        <div class="grid cols-3"><div class="field"><label>Option name *</label><input class="form-control" [name]="'on' + oi" [(ngModel)]="o.name" maxlength="80"></div>
          <div class="field"><label>Code *</label><input class="form-control" [name]="'oc' + oi" [(ngModel)]="o.code" maxlength="30" placeholder="colour, sizes, material" [readonly]="!!o.option_id"></div>
          <div class="field"><label>Type</label><select class="form-control" [name]="'ot' + oi" [(ngModel)]="o.input_type"><option value="select">Choose from list</option><option value="matrix">Size grid (quantity per size)</option><option value="file">File upload</option><option value="text">Text</option></select></div></div>
        <label class="chk"><input type="checkbox" [name]="'or' + oi" [(ngModel)]="o.is_required"> Required</label>
        @if (o.input_type === 'matrix') { <div class="field"><label>Groups (comma separated, e.g. Men, Women)</label><input class="form-control" [name]="'og' + oi" [ngModel]="(o.groups || []).join(', ')" (ngModelChange)="setGroups(o, $event)"></div> }
        @if (o.input_type === 'select' || o.input_type === 'matrix') { @for (v of o.values; track $index; let vi = $index) { <div class="row val">
          @if (o.code === 'colour') { <input type="color" class="clr" [name]="'vh' + oi + '_' + vi" [ngModel]="v.color_hex || '#000000'" (ngModelChange)="v.color_hex = $event" title="Swatch colour"> }
          <input class="form-control" [name]="'vl' + oi + '_' + vi" [(ngModel)]="v.label" [placeholder]="o.input_type === 'matrix' ? 'Size (S, M, L)' : 'Label'" maxlength="120"><input class="form-control" type="number" step="0.01" [name]="'va' + oi + '_' + vi" [(ngModel)]="v.price_adjust" placeholder="+/- price">
          <select class="form-control" [name]="'vm' + oi + '_' + vi" [(ngModel)]="v.price_mode"><option value="per_unit">per unit</option><option value="flat">flat (once)</option></select>
          @if (o.input_type === 'select') { <label class="chk"><input type="checkbox" [name]="'vd' + oi + '_' + vi" [(ngModel)]="v.is_default" (ngModelChange)="onDefault(o, v)"> Default</label> }<label class="chk"><input type="checkbox" [name]="'vx' + oi + '_' + vi" [(ngModel)]="v.is_active"> Active</label>
          <button type="button" class="btn ghost sm" (click)="o.values.splice(vi, 1)">&times;</button>
          @if (o.code === 'colour') { <div class="vimg"><span class="small muted">Product image for this colour:</span><app-image-upload [(url)]="v.image_url" /></div> }</div> }
          <button type="button" class="btn ghost sm" (click)="addValue(o)">+ Add {{ o.code === 'colour' ? 'colour' : o.input_type === 'matrix' ? 'size' : 'value' }}</button> }
        <div><button type="button" class="btn danger sm" style="margin-top:.5rem" (click)="p.options.splice(oi, 1)">Remove option</button></div></div> }
      <div class="row"><button type="button" class="btn ghost sm" (click)="addOption()">+ Add option</button><button type="button" class="btn ghost sm" (click)="addColourOption()">+ Colour option</button><button type="button" class="btn ghost sm" (click)="addSizeOption()">+ Size grid (Men / Women)</button><button type="button" class="btn ghost sm" (click)="addLogoOptions()">+ Logo upload</button></div></section>
    <div class="row"><button class="btn" [disabled]="busy() || f.invalid">{{ busy() ? 'Saving...' : 'Save product' }}</button><a routerLink="/admin/products" class="btn ghost">Cancel</a></div>
  </form> }`,
  styles: [`.chk{display:flex;gap:.4rem;align-items:center;font-weight:500;margin:0}.chk input{width:18px;height:18px}.tier input{max-width:180px}.opt{border:1px solid var(--border);border-radius:10px;padding:.8rem;margin-bottom:.8rem;background:#fafbff}
  .clr{width:44px;height:44px;border:0;padding:0;background:none;cursor:pointer}.vimg{flex:1 1 100%;margin:.2rem 0 .6rem}.val{margin-top:.4rem}.val input.form-control,.val select{flex:1;min-width:110px}`]
})
export class ProductFormComponent {
  private api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router); private toast = inject(ToastService);
  id = this.route.snapshot.paramMap.get('id');
  cats = signal<Category[]>([]); loading = signal(true); busy = signal(false); err = signal('');
  p: any = { category_id: null, name: '', short_description: '', description: '', base_price: 0, min_quantity: 1, quantity_step: 1, unit_label: 'pcs', is_available: true, is_featured: false, images: [{ image_url: '', is_primary: true }], price_tiers: [], options: [] };
  constructor() {
    this.api.get<Category[]>('/admin/categories').subscribe(c => { this.cats.set(c); if (!this.id) { this.p.category_id = c[0]?.category_id; this.loading.set(false); } });
    if (this.id) this.api.get<ProductDetail>('/admin/products/' + this.id).subscribe(p => { this.p = p; this.loading.set(false); });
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
