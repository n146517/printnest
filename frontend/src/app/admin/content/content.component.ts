import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errMsg } from '../../core/services/api.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { Banner, Paged, ProductCard } from '../../core/models/models';
import { ImageUploadComponent } from '../../shared/image-upload.component';

@Component({
  selector: 'app-admin-content',
  imports: [FormsModule, ImageUploadComponent],
  template: `<h1>Website Content</h1>
  <div class="tabs"><button [class.active]="tab() === 'b'" (click)="tab.set('b')">Banners &amp; promotions</button><button [class.active]="tab() === 'f'" (click)="tab.set('f')">Featured products</button><button [class.active]="tab() === 's'" (click)="tab.set('s')">Site information</button></div>
  @if (tab() === 'b') {
    @if (!form()) { <p><button class="btn" (click)="edit(null)">+ Add banner</button></p> }
    @if (form(); as b) { <form class="card narrow" (ngSubmit)="saveBanner()" #bf="ngForm"><h3>{{ b.banner_id ? 'Edit banner' : 'New banner' }}</h3>
      @if (err()) { <div class="alert error">{{ err() }}</div> }
      <div class="field"><label>Title *</label><input class="form-control" name="t" [(ngModel)]="b.title" required maxlength="160"></div>
      <div class="field"><label>Subtitle</label><input class="form-control" name="s" [(ngModel)]="b.subtitle" maxlength="300"></div>
      <div class="field"><label>Image</label><app-image-upload [(url)]="b.image_url" /></div>
      <div class="grid cols-2"><div class="field"><label>Button text</label><input class="form-control" name="bt" [(ngModel)]="b.button_text" maxlength="40"></div>
        <div class="field"><label>Link (e.g. /products?category=stationery)</label><input class="form-control" name="l" [(ngModel)]="b.link_url" maxlength="300"></div>
        <div class="field"><label>Position</label><select class="form-control" name="p" [(ngModel)]="b.position"><option value="hero">Hero slider</option><option value="promo">Promotional banner</option></select></div>
        <div class="field"><label>Sort order</label><input class="form-control" type="number" name="o" [(ngModel)]="b.sort_order"></div></div>
      <label class="chk"><input type="checkbox" name="a" [(ngModel)]="b.is_active"> Visible on website</label>
      <div class="row"><button class="btn" [disabled]="bf.invalid">Save</button><button type="button" class="btn ghost" (click)="form.set(null)">Cancel</button></div></form> }
    <div class="grid cols-2" style="margin-top:1rem">@for (b of banners(); track b.banner_id) { <div class="card"><img [src]="b.image_url || 'assets/img/placeholder.svg'" alt="" class="bn"><div class="row between"><strong>{{ b.title }}</strong><span class="badge" [class]="b.is_active ? 'on' : 'off'">{{ b.is_active ? 'Visible' : 'Hidden' }}</span></div>
      <p class="small muted">{{ b.position === 'hero' ? 'Hero slider' : 'Promo banner' }} | order {{ b.sort_order }}</p><div class="row"><button class="btn ghost sm" (click)="edit(b)">Edit</button><button class="btn danger sm" (click)="delBanner(b)">Delete</button></div></div> }</div>
  }
  @if (tab() === 'f') { <div class="card"><p class="small muted">Featured products appear in the "Featured products" section of the home page.</p>
    <div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Featured</th></tr></thead><tbody>@for (p of products(); track p.product_id) { <tr><td>{{ p.name }}</td><td>{{ p.category_name }}</td>
      <td><label class="chk"><input type="checkbox" [checked]="p.is_featured" (change)="feature(p)"> {{ p.is_featured ? 'Featured' : 'Not featured' }}</label></td></tr> }</tbody></table></div></div> }
  @if (tab() === 's') { <form class="card narrow" (ngSubmit)="saveSite()"><h3>Basic website information</h3>
    @for (f of fields; track f.k) { <div class="field"><label>{{ f.l }}</label>@if (f.area) { <textarea class="form-control" [name]="f.k" [(ngModel)]="s[f.k]" maxlength="2000"></textarea> } @else { <input class="form-control" [name]="f.k" [(ngModel)]="s[f.k]" maxlength="2000"> }</div> }
    <button class="btn">Save information</button></form> }`,
  styles: [`.narrow{max-width:700px;margin-bottom:1rem}.bn{width:100%;aspect-ratio:12/5;object-fit:cover;border-radius:8px;margin-bottom:.5rem}.chk{display:flex;gap:.5rem;align-items:center;font-weight:500;margin:.25rem 0 1rem}.chk input{width:18px;height:18px}td .chk{margin:0}`]
})
export class AdminContentComponent {
  private api = inject(Api); private toast = inject(ToastService); private site = inject(SettingsService);
  tab = signal<'b' | 'f' | 's'>('b'); banners = signal<Banner[]>([]); products = signal<ProductCard[]>([]); form = signal<Banner | null>(null); err = signal('');
  s: Record<string, string> = {};
  fields = [{ k: 'site_name', l: 'Site name' }, { k: 'tagline', l: 'Tagline' }, { k: 'promo_text', l: 'Top promotional message' }, { k: 'about_text', l: 'About text', area: true },
    { k: 'contact_phone', l: 'Phone' }, { k: 'contact_email', l: 'Email' }, { k: 'whatsapp', l: 'WhatsApp number (with country code)' }, { k: 'contact_address', l: 'Address', area: true }, { k: 'upi_id', l: 'UPI ID' }];
  constructor() {
    this.loadBanners();
    this.api.get<Paged<ProductCard>>('/admin/products', { pageSize: 100 }).subscribe(d => this.products.set(d.items));
    this.api.get<Record<string, string>>('/catalog/settings').subscribe(s => this.s = s);
  }
  loadBanners() { this.api.get<Banner[]>('/admin/banners').subscribe(b => this.banners.set(b)); }
  edit(b: Banner | null) { this.err.set(''); this.form.set(b ? { ...b } : { banner_id: 0, title: '', subtitle: '', image_url: '', link_url: '/products', button_text: 'Shop now', position: 'hero', sort_order: this.banners().length + 1, is_active: true }); }
  saveBanner() {
    const b = this.form()!; this.err.set('');
    const req = b.banner_id ? this.api.put<Banner[]>('/admin/banners/' + b.banner_id, b) : this.api.post<Banner[]>('/admin/banners', b);
    req.subscribe({ next: l => { this.banners.set(l); this.form.set(null); this.toast.show('Banner saved'); }, error: e => this.err.set(errMsg(e)) });
  }
  delBanner(b: Banner) { if (confirm('Delete this banner?')) this.api.delete<Banner[]>('/admin/banners/' + b.banner_id).subscribe({ next: l => { this.banners.set(l); this.toast.show('Banner deleted'); }, error: e => this.toast.error(errMsg(e)) }); }
  feature(p: ProductCard) { this.api.patch('/admin/products/' + p.product_id, { is_featured: !p.is_featured }).subscribe({ next: () => { p.is_featured = !p.is_featured; }, error: e => this.toast.error(errMsg(e)) }); }
  saveSite() {
    const settings: Record<string, string> = {}; for (const f of this.fields) settings[f.k] = this.s[f.k] ?? '';
    this.api.put('/admin/settings', { settings }).subscribe({ next: () => { this.toast.show('Website information saved'); this.site.reload(); }, error: e => this.toast.error(errMsg(e)) });
  }
}
