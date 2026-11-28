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
  styles: [`
  .pc{background:#fff;border:1px solid #efeaf7;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;height:100%;transition:transform .2s,box-shadow .2s,border-color .2s}
  .pc:hover{box-shadow:0 18px 40px rgba(76,29,149,.14);transform:translateY(-4px);border-color:#ddd0f5}
  .pic{position:relative;display:block;aspect-ratio:4/3;background:linear-gradient(160deg,#f5f3ff,#fff7ed);overflow:hidden}.pic img{width:100%;height:100%;object-fit:cover;transition:transform .4s}.pc:hover .pic img{transform:scale(1.06)}
  .min{position:absolute;left:.6rem;bottom:.6rem;background:rgba(15,23,42,.85);backdrop-filter:blur(4px);color:#fff;font-size:.72rem;font-weight:600;padding:.2rem .65rem;border-radius:999px}
  .tag{position:absolute;top:.5rem;left:.5rem;background:var(--danger);color:#fff;font-size:.75rem;padding:.1rem .5rem;border-radius:6px}
  .body{padding:.85rem 1rem 1rem;display:flex;flex-direction:column;gap:.5rem;flex:1}h3{margin:0;font-size:.98rem;line-height:1.35;font-weight:600}h3 a{color:var(--ink);text-decoration:none!important}h3 a:hover{color:var(--primary)}
  .foot{display:flex;justify-content:space-between;align-items:flex-end;gap:.5rem;margin-top:auto}.rt{display:flex;align-items:center;gap:.4rem;font-size:.78rem;color:var(--muted)}
  .pr{display:flex;align-items:baseline;gap:.1rem .4rem;flex-wrap:wrap;min-width:0}.pr strong{font-size:1.3rem;color:var(--accent-dark);font-weight:700}.per{font-size:.82rem;color:var(--muted);font-weight:500;margin-left:-.25rem}.pr s{color:#94a3b8;font-size:.82rem}
  .off{background:#dcfce7;color:#15803d;font-weight:700;font-size:.7rem;padding:.1rem .45rem;border-radius:6px}
  .cart{width:40px;height:40px;border-radius:12px;background:var(--grad-brand);color:#fff;display:grid;place-items:center;text-decoration:none!important;flex:none;box-shadow:0 6px 14px rgba(91,33,182,.3);transition:transform .15s}.cart:hover{transform:scale(1.08)}
  @media (max-width:560px){.body{padding:.65rem .7rem .75rem;gap:.35rem}h3{font-size:.86rem}.pr strong{font-size:1.05rem}.per,.pr s{font-size:.72rem}.cart{width:34px;height:34px;border-radius:10px;font-size:.9rem}.min{font-size:.65rem;left:.4rem;bottom:.4rem;padding:.15rem .5rem}.pc:hover{transform:none}.pc{border-radius:14px}}`]
})
export class ProductCardComponent {
  p = input.required<ProductCard>();
  img = img;
  unit() { return unit1(p_unit(this.p())); }
  off() { const p = this.p(); return p.compare_price ? Math.round((1 - p.base_price / p.compare_price) * 100) : 0; }
}

