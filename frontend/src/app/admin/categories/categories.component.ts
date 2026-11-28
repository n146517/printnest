import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Category } from '../../core/models/models';
import { ImageUploadComponent } from '../../shared/image-upload.component';
import { img } from '../../shared/util';

@Component({
  selector: 'app-admin-categories',
  imports: [FormsModule, ImageUploadComponent],
  template: `<div class="row between"><h1>Categories</h1>@if (!form()) { <button class="btn" (click)="edit(null)">+ Add category</button> }</div>
  @if (form(); as c) { <form class="card narrow" (ngSubmit)="save()" #f="ngForm"><h3>{{ c.category_id ? 'Edit category' : 'New category' }}</h3>
    @if (err()) { <div class="alert error">{{ err() }}</div> }
    <div class="field"><label>Name *</label><input class="form-control" name="n" [(ngModel)]="c.name" required minlength="2" maxlength="120"></div>
    <div class="field"><label>Description</label><textarea class="form-control" name="d" [(ngModel)]="c.description" maxlength="2000"></textarea></div>
    <div class="field"><label>Image</label><app-image-upload [(url)]="c.image_url" /></div>
    <div class="grid cols-2"><div class="field"><label>Sort order</label><input class="form-control" type="number" name="s" [(ngModel)]="c.sort_order"></div>
      <div class="field"><label>Status</label><select class="form-control" name="a" [(ngModel)]="c.is_active"><option [ngValue]="true">Enabled</option><option [ngValue]="false">Disabled</option></select></div></div>
    <label class="chk"><input type="checkbox" name="m" [(ngModel)]="c.show_in_menu"> Show in website header menu</label>
    <div class="row"><button class="btn" [disabled]="f.invalid || busy()">Save</button><button type="button" class="btn ghost" (click)="form.set(null)">Cancel</button></div></form> }
  @if (list().length) { <div class="card" style="margin-top:1rem"><div class="table-wrap"><table><thead><tr><th></th><th>Name</th><th class="num">Products</th><th>Order</th><th>In menu</th><th>Status</th><th></th></tr></thead><tbody>
    @for (c of list(); track c.category_id) { <tr><td><img [src]="img(c.image_url)" alt="" class="th"></td><td><strong>{{ c.name }}</strong><div class="small muted">{{ c.slug }}</div></td><td class="num">{{ c.product_count }}</td><td>{{ c.sort_order }}</td><td><span class="badge" [class]="c.show_in_menu ? 'on' : 'off'">{{ c.show_in_menu ? 'Yes' : 'No' }}</span></td>
      <td><span class="badge" [class]="c.is_active ? 'on' : 'off'">{{ c.is_active ? 'Enabled' : 'Disabled' }}</span></td>
      <td class="num"><button class="btn ghost sm" (click)="edit(c)">Edit</button> <button class="btn ghost sm" (click)="toggle(c)">{{ c.is_active ? 'Disable' : 'Enable' }}</button> <button class="btn danger sm" (click)="remove(c)">Delete</button></td></tr> }</tbody></table></div></div> }`,
  styles: [`.narrow{max-width:640px;margin-top:1rem}.chk{display:flex;gap:.5rem;align-items:center;font-weight:500;margin:.25rem 0 1rem}.chk input{width:18px;height:18px}.th{width:56px;height:42px;object-fit:cover;border-radius:6px}`]
})
export class AdminCategoriesComponent {
  private api = inject(Api); private toast = inject(ToastService); img = img;
  list = signal<Category[]>([]); form = signal<Category | null>(null); busy = signal(false); err = signal('');
  constructor() { this.load(); }
  load() { this.api.get<Category[]>('/admin/categories').subscribe(l => this.list.set(l)); }
  edit(c: Category | null) { this.err.set(''); this.form.set(c ? { ...c } : { category_id: 0, name: '', slug: '', description: '', image_url: '', sort_order: this.list().length + 1, is_active: true, show_in_menu: false }); }
  save() {
    const c = this.form()!; this.busy.set(true); this.err.set('');
    const req = c.category_id ? this.api.put('/admin/categories/' + c.category_id, c) : this.api.post('/admin/categories', c);
    req.subscribe({ next: () => { this.busy.set(false); this.form.set(null); this.toast.show('Category saved'); this.load(); }, error: e => { this.busy.set(false); this.err.set(errMsg(e)); } });
  }
  toggle(c: Category) { this.api.put('/admin/categories/' + c.category_id, { ...c, is_active: !c.is_active }).subscribe({ next: () => this.load(), error: e => this.toast.error(errMsg(e)) }); }
  remove(c: Category) {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    this.api.delete('/admin/categories/' + c.category_id).subscribe({ next: () => { this.toast.show('Category deleted'); this.load(); }, error: e => this.toast.error(errMsg(e)) });
  }
}
