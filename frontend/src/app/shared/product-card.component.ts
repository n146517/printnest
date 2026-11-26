import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductCard } from '../core/models/models';
import { StarsComponent } from './stars.component';
import { img, unit1 } from './util';
const p_unit = (p: ProductCard) => p.unit_label;

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, DecimalPipe, StarsComponent],
  template: `
  <article class="pc">
    <a [routerLink]="['/products', p().slug]" class="pic"><img [src]="img(p().image_url)" [alt]="p().name" loading="lazy">
      @if (!p().is_available) { <span class="tag">Unavailable</span> } @else { <span class="min">Min. {{ p().min_quantity }} {{ p().unit_label }}</span> }</a>
    <div class="body">
      <h3><a [routerLink]="['/products', p().slug]">{{ p().name }}</a></h3>
      @if (p().rating_count) { <div class="rt"><app-stars [value]="p().rating_avg || 0" [size]="13" /><span>{{ p().rating_avg }} ({{ p().rating_count }})</span></div> }
      <div class="foot">
        <div class="pr"><strong>&#8377;{{ p().base_price | number:'1.0-2':'en-IN' }}</strong><span class="per">/{{ unit() }}</span>
          @if (p().compare_price && p().compare_price! > p().base_price) { <s>&#8377;{{ p().compare_price | number:'1.0-2':'en-IN' }}</s><span class="off">{{ off() }}% OFF</span> }</div>
        <a class="cart" [routerLink]="['/products', p().slug]" aria-label="View product">&#128722;</a>
      </div>
    </div>
  </article>`,
  styles: [`.pc{background:#fff;border:1px solid var(--border);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;height:100%;transition:box-shadow .15s}.pc:hover{box-shadow:var(--shadow)}
  .pic{position:relative;display:block;aspect-ratio:4/3;background:#f1f5f9}.pic img{width:100%;height:100%;object-fit:cover}
  .min{position:absolute;left:.6rem;bottom:.6rem;background:rgba(15,23,42,.88);color:#fff;font-size:.74rem;font-weight:700;padding:.15rem .6rem;border-radius:999px}
  .tag{position:absolute;top:.5rem;left:.5rem;background:var(--danger);color:#fff;font-size:.75rem;padding:.1rem .5rem;border-radius:6px}
  .body{padding:.8rem .9rem 1rem;display:flex;flex-direction:column;gap:.5rem;flex:1}h3{margin:0;font-size:1rem;line-height:1.3}h3 a{color:var(--text);text-decoration:none}
  .foot{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-top:auto}.rt{display:flex;align-items:center;gap:.4rem;font-size:.78rem;color:var(--muted)}.pr{display:flex;align-items:baseline;gap:.4rem;flex-wrap:wrap}.pr strong{font-size:1.35rem;color:#ea580c}.per{font-size:.85rem;color:var(--muted);font-weight:600;margin-left:-.25rem}.pr s{color:var(--muted);font-size:.85rem}.off{color:#15803d;font-weight:700;font-size:.8rem}
  .cart{width:40px;height:40px;border-radius:50%;background:#0f172a;color:#fff;display:grid;place-items:center;text-decoration:none!important;flex:none}`]
})
export class ProductCardComponent {
  p = input.required<ProductCard>();
  img = img;
  unit() { return unit1(p_unit(this.p())); }
  off() { const p = this.p(); return p.compare_price ? Math.round((1 - p.base_price / p.compare_price) * 100) : 0; }
}
