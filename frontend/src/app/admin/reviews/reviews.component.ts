import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errMsg } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Paged } from '../../core/models/models';
import { PagerComponent } from '../../shared/pager.component';
import { StarsComponent } from '../../shared/stars.component';

interface Rv { review_id: number; product_name: string; reviewer_name: string; rating: number; comment: string | null; image_url: string | null; is_verified: boolean; is_approved: boolean; created_at: string; }

@Component({
  selector: 'app-admin-reviews',
  imports: [FormsModule, DatePipe, PagerComponent, StarsComponent],
  template: `<h1>Reviews</h1>
  <form class="card filt" (ngSubmit)="load(1)"><input class="form-control" name="q" [(ngModel)]="q" placeholder="Search product, customer or text"><select class="form-control" name="s" [(ngModel)]="status"><option value="">All</option><option value="approved">Visible</option><option value="hidden">Hidden</option></select><button class="btn">Filter</button></form>
  @if (loading()) { <div class="spinner"></div> } @else if (!d()?.items?.length) { <div class="card empty">No reviews found.</div> } @else {
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Product</th><th>Customer</th><th>Rating</th><th>Review</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>
    @for (r of d()!.items; track r.review_id) { <tr><td>{{ r.product_name }}</td><td>{{ r.reviewer_name }}@if (r.is_verified) { <div class="small" style="color:#15803d">Verified</div> }</td><td><app-stars [value]="r.rating" /></td><td style="max-width:320px">{{ r.comment }}</td>
      <td>{{ r.created_at | date:'dd MMM yyyy' }}</td><td><span class="badge" [class]="r.is_approved ? 'on' : 'off'">{{ r.is_approved ? 'Visible' : 'Hidden' }}</span></td>
      <td class="num"><button class="btn ghost sm" (click)="toggle(r)">{{ r.is_approved ? 'Hide' : 'Show' }}</button> <button class="btn danger sm" (click)="remove(r)">Delete</button></td></tr> }</tbody></table></div></div>
  <app-pager [page]="d()!.page" [size]="d()!.page_size" [total]="d()!.total_count" (go)="load($event)" /> }`,
  styles: [`.filt{display:grid;grid-template-columns:2fr 1fr auto;gap:.6rem;margin:1rem 0}@media (max-width:620px){.filt{grid-template-columns:1fr}}`]
})
export class AdminReviewsComponent {
  private api = inject(Api); private toast = inject(ToastService);
  d = signal<Paged<Rv> | null>(null); loading = signal(true); q = ''; status = '';
  constructor() { this.load(1); }
  load(p: number) { this.loading.set(true); this.api.get<Paged<Rv>>('/admin/reviews', { q: this.q, status: this.status, page: p, pageSize: 15 }).subscribe({ next: d => { this.d.set(d); this.loading.set(false); }, error: () => this.loading.set(false) }); }
  toggle(r: Rv) { this.api.put(`/admin/reviews/${r.review_id}/status`, { is_approved: !r.is_approved }).subscribe({ next: () => { r.is_approved = !r.is_approved; this.toast.show(r.is_approved ? 'Review is visible' : 'Review hidden'); }, error: e => this.toast.error(errMsg(e)) }); }
  remove(r: Rv) { if (confirm('Delete this review permanently?')) this.api.delete(`/admin/reviews/${r.review_id}`).subscribe({ next: () => { this.toast.show('Review deleted'); this.load(this.d()!.page); }, error: e => this.toast.error(errMsg(e)) }); }
}
