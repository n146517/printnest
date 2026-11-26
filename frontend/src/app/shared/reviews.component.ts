import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errMsg } from '../core/services/api.service';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { Review, ReviewList } from '../core/models/models';
import { StarsComponent } from './stars.component';
import { img } from './util';

/** Product reviews: summary, photo cards, "see all" and a form for customers who received the product. */
@Component({
  selector: 'app-reviews',
  imports: [FormsModule, DatePipe, StarsComponent],
  template: `
  <section class="rv" id="reviews">
    <div class="row between head"><div class="sum"><span class="avg">{{ data()?.summary?.avg ?? '-' }}</span><div><app-stars [value]="data()?.summary?.avg ?? 0" [size]="18" /><div class="small muted">{{ data()?.summary?.count ?? 0 }} reviews</div></div></div>
      <div class="row">@if (can()) { <button class="btn sm" (click)="openForm()">&#9998; {{ mine() ? 'Edit your review' : 'Write a review' }}</button> }@if ((data()?.total_count ?? 0) > 3) { <button class="btn ghost sm" (click)="all.set(true)">See all &rsaquo;</button> }</div></div>
    @if (!data()?.items?.length) { <p class="muted small">No reviews yet. Customers who received this product can share their experience here.</p> }
    <div class="rail">@for (r of (data()?.items ?? []).slice(0, 8); track r.review_id) { <article class="rc">@if (r.image_url) { <img [src]="img(r.image_url)" alt="Customer photo" loading="lazy"> }
      <div class="b"><app-stars [value]="r.rating" /><p class="t">{{ r.comment || 'Great product.' }}</p><div class="by"><strong>{{ r.reviewer_name }}</strong>@if (r.is_verified) { <span class="vf">&#10003; Verified</span> }</div></div></article> }</div>
    @if (data()?.summary?.count) { <div class="dist">@for (s of [5,4,3,2,1]; track s) { <div class="drow"><span class="small">{{ s }} &#9733;</span><i><b [style.width.%]="pct(s)"></b></i><span class="small muted">{{ data()!.summary.dist[s] || 0 }}</span></div> }</div> }
  </section>
  @if (all()) { <div class="scrim" (click)="all.set(false)"></div><div class="modal"><div class="row between"><h3>All reviews</h3><button class="x" (click)="all.set(false)" aria-label="Close">&times;</button></div>
    <div class="list">@for (r of allItems(); track r.review_id) { <div class="li">@if (r.image_url) { <img [src]="img(r.image_url)" alt=""> }<div><app-stars [value]="r.rating" /> <span class="small muted">{{ r.created_at | date:'dd MMM yyyy' }}</span><p>{{ r.comment }}</p><strong class="small">{{ r.reviewer_name }}</strong>@if (r.is_verified) { <span class="vf"> &#10003; Verified</span> }</div></div> }</div>
    @if (allItems().length < (data()?.total_count ?? 0)) { <button class="btn ghost block" (click)="more()">Load more</button> }</div> }
  @if (form()) { <div class="scrim" (click)="form.set(false)"></div><div class="modal"><div class="row between"><h3>Rate {{ productName() }}</h3><button class="x" (click)="form.set(false)" aria-label="Close">&times;</button></div>
    <div class="pick">@for (s of [1,2,3,4,5]; track s) { <button type="button" [class.on]="s <= rating" (click)="rating = s" [attr.aria-label]="s + ' stars'">&#9733;</button> }</div>
    <textarea class="form-control" [(ngModel)]="comment" maxlength="1000" rows="4" placeholder="Share your experience (print quality, fabric, delivery...)"></textarea>
    <div class="field" style="margin-top:.6rem"><label>Add a photo (optional)</label><input type="file" accept=".png,.jpg,.jpeg,.webp" (change)="photo($event)">@if (imageUrl) { <img [src]="img(imageUrl)" class="pv" alt=""> }</div>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    <button class="btn accent block" [disabled]="busy() || !rating" (click)="submit()">{{ busy() ? 'Submitting...' : 'Submit review' }}</button></div> }`,
  styles: [`.rv{background:#fff;border:1px solid #efeaf7;border-radius:20px;padding:1.2rem;box-shadow:var(--shadow)}.head{margin-bottom:.9rem}.sum{display:flex;align-items:center;gap:.7rem}.avg{font-size:2.4rem;font-weight:800;color:var(--ink);line-height:1}
  .rail{display:flex;gap:.9rem;overflow-x:auto;padding-bottom:.5rem;scroll-snap-type:x mandatory}.rc{flex:0 0 min(270px,80%);border:1px solid var(--border);border-radius:16px;overflow:hidden;background:#fff;scroll-snap-align:start;display:flex;flex-direction:column}
  .rc img{width:100%;height:150px;object-fit:cover}.b{padding:.8rem;display:flex;flex-direction:column;gap:.35rem;flex:1}.t{margin:0;font-size:.9rem;flex:1;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.by{display:flex;align-items:center;gap:.5rem;font-size:.82rem}
  .vf{background:#dcfce7;color:#166534;font-size:.7rem;font-weight:700;padding:.05rem .45rem;border-radius:5px}.dist{margin-top:.8rem;display:grid;gap:.25rem;max-width:380px}.drow{display:grid;grid-template-columns:34px 1fr 30px;gap:.5rem;align-items:center}.drow i{height:7px;background:#f1f5f9;border-radius:4px;overflow:hidden}.drow b{display:block;height:100%;background:var(--grad)}
  .scrim{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:300}.modal{position:fixed;z-index:310;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,94vw);max-height:90vh;overflow:auto;background:#fff;border-radius:18px;padding:1.2rem}
  .x{background:none;border:0;font-size:1.8rem;cursor:pointer;line-height:1}.list{display:grid;gap:.8rem;margin:.8rem 0}.li{display:flex;gap:.8rem;border-bottom:1px solid var(--border);padding-bottom:.8rem}.li img{width:84px;height:84px;object-fit:cover;border-radius:10px}.li p{margin:.25rem 0}
  .pick{display:flex;gap:.2rem;margin:.6rem 0}.pick button{background:none;border:0;font-size:2.2rem;color:#e2e8f0;cursor:pointer;line-height:1}.pick button.on{color:#f97316}.pv{width:90px;height:90px;object-fit:cover;border-radius:10px;margin-top:.5rem}`]
})
export class ReviewsComponent {
  productId = input.required<number>(); productName = input(''); refreshKey = input(0);
  private api = inject(Api); private auth = inject(AuthService); private toast = inject(ToastService);
  data = signal<ReviewList | null>(null); all = signal(false); form = signal(false); allItems = signal<Review[]>([]); private pg = 1;
  can = signal(false); mine = signal(false); busy = signal(false); error = signal('');
  rating = 0; comment = ''; imageUrl = ''; img = img;
  constructor() {
    effect(() => { const id = this.productId(); this.refreshKey(); this.api.get<ReviewList>(`/catalog/products/${id}/reviews`, { pageSize: 8 }).subscribe(d => { this.data.set(d); this.allItems.set(d.items); this.pg = 1; }); });
    effect(() => { const id = this.productId(); if (this.auth.isCustomer()) this.api.get<{ can_review: boolean; review: { rating: number; comment: string | null; image_url: string | null } | null }>('/reviews/eligibility', { productId: id })
      .subscribe(e => { this.can.set(e.can_review); this.mine.set(!!e.review); if (e.review) { this.rating = e.review.rating; this.comment = e.review.comment ?? ''; this.imageUrl = e.review.image_url ?? ''; } }); else this.can.set(false); });
  }
  pct(s: number) { const d = this.data(); return d && d.summary.count ? (d.summary.dist[s] || 0) / d.summary.count * 100 : 0; }
  more() { this.api.get<ReviewList>(`/catalog/products/${this.productId()}/reviews`, { page: ++this.pg, pageSize: 8 }).subscribe(d => this.allItems.update(l => [...l, ...d.items])); }
  openForm() { this.error.set(''); this.form.set(true); }
  photo(e: Event) { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; this.api.upload<{ url: string }>('/reviews/image', f).subscribe({ next: r => this.imageUrl = r.url, error: er => this.error.set(errMsg(er)) }); }
  submit() {
    this.busy.set(true); this.error.set('');
    this.api.post<ReviewList>('/reviews', { product_id: this.productId(), rating: this.rating, comment: this.comment, image_url: this.imageUrl || null }).subscribe({
      next: d => { this.data.set(d); this.allItems.set(d.items); this.form.set(false); this.busy.set(false); this.mine.set(true); this.toast.show('Thanks for your review!'); },
      error: e => { this.busy.set(false); this.error.set(errMsg(e)); }
    });
  }
}
