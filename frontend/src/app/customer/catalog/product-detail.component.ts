import { DecimalPipe } from '@angular/common';
import { WaitComponent } from '../../shared/wait.component';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, switchMap, debounceTime, of, catchError, firstValueFrom } from 'rxjs';
import { Api, errMsg } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { LoginPromptService } from '../../core/services/login-prompt.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { OptionValue, ProductDetail, ProductOption, Quote, Selection, SizeQty } from '../../core/models/models';
import { ColourOpt, DesignEditorComponent, DesignState } from '../../shared/design-editor.component';
import { InrPipe } from '../../shared/inr.pipe';
import { ReviewsComponent } from '../../shared/reviews.component';
import { StarsComponent } from '../../shared/stars.component';
import { GuestCartService, GuestDesign } from '../../core/services/guest-cart.service';
import { img } from '../../shared/util';

interface Range { from: number; to: number | null; price: number; off: number; }
type Design = { name: string; notes: string; previewDataUrl: string | null; state?: DesignState; plain?: File; ids?: { logo: number; preview: number | null } };

@Component({
  selector: 'app-product-detail',
  imports: [WaitComponent, FormsModule, RouterLink, InrPipe, DecimalPipe, DesignEditorComponent, ReviewsComponent, StarsComponent],
  template: `
  @if (loading()) { <app-wait /> } @else if (!p()) { <div class="container empty"><h2>Product not found</h2><a routerLink="/products" class="btn">Browse products</a></div> } @else {
  <div class="container section pd">
    <div class="layout">
      <div class="gal">
        <div class="main-img" (mousemove)="onZoom($event)" (mouseleave)="zoomPos.set(null)" (click)="zoomOpen.set(true)"><img [src]="img(gallery()[gi()])" [alt]="p()!.name">
          @if (zoomPos(); as z) { <div class="lens" [style.left.px]="z.px - 90" [style.top.px]="z.py - 90" [style.background-image]="'url(' + img(gallery()[gi()]) + ')'" [style.background-size]="z.bw + 'px ' + z.bh + 'px'" [style.background-position]="(90 - z.px * 2.5) + 'px ' + (90 - z.py * 2.5) + 'px'"></div> }
          @if (gallery().length > 1) { <button class="arr l" (click)="go(-1); $event.stopPropagation()" aria-label="Previous image">&lsaquo;</button><button class="arr r" (click)="go(1); $event.stopPropagation()" aria-label="Next image">&rsaquo;</button> }
          <span class="hint">&#128269; Hover to zoom</span><button class="zoom" (click)="zoomOpen.set(true); $event.stopPropagation()" aria-label="Open full size">&#10530;</button></div>
        @if (gallery().length > 1) { <div class="thumbs">@for (u of gallery(); track u; let i = $index) { <button (click)="gi.set(i)" [class.on]="gi() === i"><img [src]="img(u)" alt=""></button> }</div> }
      </div>

      <div class="info">
        <h1>{{ p()!.name }}</h1>
        <div class="ratingline"><app-stars [value]="p()!.rating_avg || 0" [size]="18" />@if (p()!.rating_count) { <strong>{{ p()!.rating_avg }}</strong> }<a href="#reviews">{{ p()!.rating_count ? '(' + p()!.rating_count + ' Reviews)' : 'No reviews yet' }}</a></div>
        @if (p()!.delivered_orders > 0) { <div class="deliv">{{ p()!.delivered_orders }}+ Orders Delivered</div> }
        <p class="muted small">{{ p()!.short_description }}</p>
        <div class="priceline"><span class="big">&#8377;{{ unit() | number:'1.0-2':'en-IN' }}</span><span class="per">/{{ unitName() }}</span>
          @if (compare() > unit()) { <s class="mrp">&#8377;{{ compare() | number:'1.0-2':'en-IN' }}</s><span class="save">SAVE {{ savePct() }}%</span> }</div>
        <div class="muted small"><strong>Inclusive of All Taxes</strong> &middot; Total &#8377;{{ total() | number:'1.0-2':'en-IN' }} for {{ qty() }} {{ p()!.unit_label }}</div>
        @if (!p()!.is_available) { <div class="alert error">This product is currently unavailable.</div> }

        @for (o of p()!.options; track o.code) {
          @if (o.input_type === 'select' && isSwatch(o)) {
            <section class="box"><div class="row between"><h3>Select Colour</h3><span class="pill">{{ selectedLabel(o) }}</span></div>
              <div class="swatches">@for (v of o.values; track v.value_id) { <button type="button" class="sw" [class.on]="sel()[o.option_id!] === v.value_id" (click)="pick(o, v.value_id!)" [attr.aria-label]="v.label">
                <span class="thumb" [style.background]="v.color_hex">@if (v.image_url) { <img [src]="img(v.image_url)" alt="" loading="lazy"> }@if (sel()[o.option_id!] === v.value_id) { <i class="chk">&#10003;</i> }</span><span class="lbl">{{ v.label }}</span></button> }</div></section>
          } @else if (o.input_type === 'select') {
            <section class="box"><h3>{{ o.name }}@if (o.is_required) { <span class="req"> *</span> }</h3>
              <div class="chips">@for (v of o.values; track v.value_id) { <button type="button" class="chip" [class.on]="sel()[o.option_id!] === v.value_id" (click)="pick(o, v.value_id!)"><span>{{ v.label }}</span>
                @if (v.price_adjust) { <small>{{ v.price_adjust > 0 ? '+' : '' }}{{ v.price_adjust | inr }}{{ v.price_mode === 'flat' ? ' once' : ' / ' + unitName() }}</small> }</button> }</div></section>
          } @else if (o.input_type === 'text' && o.code !== 'instructions') {
            <section class="box"><h3>{{ o.name }}@if (o.is_required) { <span class="req"> *</span> }</h3><textarea class="form-control" maxlength="500" [ngModel]="texts()[o.option_id!] || ''" (ngModelChange)="setText(o, $event)"></textarea></section>
          }
        }

        <section class="box">
          <div class="row between"><h3>Quantity</h3><span class="pill hot">{{ qty() }} {{ p()!.unit_label }}</span></div>
          <div class="qrow"><div class="qty"><button type="button" (click)="step(-1)" [disabled]="qty() <= p()!.min_quantity" aria-label="Decrease">&minus;</button>
              <input type="number" [min]="p()!.min_quantity" [step]="p()!.quantity_step" [ngModel]="qty()" (ngModelChange)="setQty($event)" aria-label="Quantity"><button type="button" (click)="step(1)" aria-label="Increase">+</button></div>
            <div><strong>&#8377;{{ total() | number:'1.0-2':'en-IN' }} total</strong></div></div>
          @if (ranges().length > 1) { <p class="cap">QUANTITY-WISE PRICE LIST</p>
            <div class="tiers">@for (r of ranges(); track r.from) { <button type="button" class="tier" [class.on]="isActive(r)" (click)="setQty(r.from)"><span class="small">{{ r.from }}{{ r.to && r.to !== r.from ? '-' + r.to : (r.to ? '' : '+') }} {{ p()!.unit_label }}</span><strong>&#8377;{{ r.price | number:'1.0-0':'en-IN' }}</strong><span class="off">{{ r.off ? r.off + '% less' : 'Base' }}</span></button> }</div> }
          @if (nudge(); as n) { <div class="nudge"><span>Add <strong>{{ n.more }} more</strong> {{ p()!.unit_label }} &rarr; pay <strong>&#8377;{{ n.price | number:'1.0-0':'en-IN' }}/{{ unitName() }}</strong> and save <strong>&#8377;{{ n.save | number:'1.0-0':'en-IN' }}</strong> on every {{ unitName() }}.</span>
            <button type="button" class="btn sm green" (click)="setQty(qty() + n.more)">Make it {{ qty() + n.more }}</button></div> }
        </section>

        @if (designable()) {
          <section class="box nb">
            @if (design(); as d) {
              <div class="ds">@if (d.previewDataUrl) { <img [src]="d.previewDataUrl" alt="Your design"> }<div><strong>Design added</strong><div class="small muted">{{ d.name }}</div><div class="small muted">{{ d.notes }}</div></div></div>
              <div class="row">@if (d.state) { <button type="button" class="btn ghost sm" (click)="editor.set(true)">Edit design</button> }<button type="button" class="btn ghost sm" (click)="removeDesign()">Remove</button></div>
            } @else {
              <button type="button" class="design" (click)="editor.set(true)"><strong>Design Your {{ p()!.name }}</strong><span>Upload logo &amp; preview instantly</span></button>
              <label class="alt"><strong>&#8679; Just Upload Your Logo</strong><span class="small muted">Our team will design &amp; share preview for approval</span><input type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.ai,.psd,.cdr" (change)="plainUpload($event)"></label>
            }
          </section>
        }

        @for (o of p()!.options; track o.code) { @if (o.input_type === 'matrix') {
          <section class="box"><div class="row between"><h3>{{ o.name }} <span class="pill soft">{{ selectedQty() }}/{{ qty() }} Selected</span></h3><button type="button" class="link" (click)="chart.set(true)">&#9638; Size chart</button></div>
            @if ((o.groups?.length ?? 0) > 1) { <div class="tabs">@for (g of o.groups!; track g) { <button type="button" [class.active]="group() === g" (click)="group.set(g)">{{ g }} ({{ groupTotal(g) }})</button> }</div> }
            <div class="sizes">@for (v of o.values; track v.value_id) { <div class="size" [class.na]="soldOut(v)"><span class="sl"><strong>{{ sz(v.label).a }}</strong>@if (sz(v.label).b) { <small class="muted"> ({{ sz(v.label).b }})</small> }@if (v.price_adjust) { <small class="muted"> +{{ v.price_adjust | inr:0 }}</small> }</span>
              <div class="stp"><button type="button" (click)="bump(group(), v.value_id!, -1)" [disabled]="soldOut(v) || !sizeQty(group(), v.value_id!)" aria-label="Decrease">&minus;</button><span>{{ sizeQty(group(), v.value_id!) }}</span><button type="button" (click)="bump(group(), v.value_id!, 1)" [disabled]="soldOut(v) || selectedQty() >= qty()" aria-label="Increase">+</button></div>@if (soldOut(v)) { <small class="nat">Not available in {{ colourLabel() }}</small> }</div> }</div>
            <div class="prog"><i [style.width.%]="qty() ? selectedQty() / qty() * 100 : 0"></i></div>
            @if (selectedQty() < qty()) { <p class="small muted need">Choose sizes for {{ qty() - selectedQty() }} more</p> }
          </section> } }

        @if (hasInstr()) { <section class="box"><h3>Additional instructions <span class="pill soft">Optional</span></h3><textarea class="form-control" maxlength="400" [ngModel]="instr()" (ngModelChange)="instr.set($event)" placeholder="Anything we should know?"></textarea></section> }
        <div class="note"><strong>We&rsquo;ll send Design for Approval after Order is Placed/Confirmed</strong><br><strong>Don&rsquo;t have a logo? No problem!</strong> Place your order with text only &mdash; our team will create and share a custom design for you.</div>
        @if (error()) { <div class="alert error">{{ error() }}</div> }
        <button class="btn block dark" [disabled]="busy() || !canAdd() || !p()!.is_available" (click)="add(false)">&#128722; {{ busy() ? 'ADDING...' : 'ADD TO CART' }}</button>
        <button class="btn ghost block" style="margin-top:.5rem" [disabled]="busy() || !canAdd() || !p()!.is_available" (click)="add(true)">Buy now</button>
      </div>
    </div>
    @if (p()!.description) { <div class="card desc"><h2>Product details</h2><p>{{ p()!.description }}</p></div> }
    <div style="margin-top:1.5rem"><app-reviews [productId]="p()!.product_id" [productName]="p()!.name" /></div>
    <section class="feat"><h2 class="center">Printed with care. Delivered with pride.</h2><div class="fgrid">@for (f of feats; track f.t) { <div class="fc"><span>{{ f.i }}</span><strong>{{ f.t }}</strong><small>{{ f.d }}</small></div> }</div></section>
    <section class="steps"><h2 class="center">Easy steps for order processing</h2><ol>@for (s of steps; track s.t; let i = $index) { <li><span class="n">{{ i + 1 }}</span><strong>{{ s.t }}</strong><small>{{ s.d }}</small></li> }</ol></section>
  </div>

  @if (editor()) { <app-design-editor [baseImage]="p()!.images[0]?.image_url || ''" [productName]="p()!.name" [colours]="colourOpts()" [colourValueId]="colourId()" [unitPrice]="(unit() | inr)" [total]="(total() | inr)" [qty]="qty()" [existing]="design()?.state ?? null" (done)="onDesign($event)" (closed)="editor.set(false)" /> }
  @if (zoomOpen()) { <div class="lb" (click)="zoomOpen.set(false)"><img [src]="img(gallery()[gi()])" alt=""></div> }
  @if (chart()) { <div class="lb" (click)="chart.set(false)"><div class="card chartbox" (click)="$event.stopPropagation()"><h3>Size chart (chest, inches)</h3>
    <div class="table-wrap"><table><thead><tr><th>Size</th><th>Chest</th><th>Length</th></tr></thead><tbody>@for (r of chartRows; track r[0]) { <tr><td>{{ r[0] }}</td><td>{{ r[1] }}</td><td>{{ r[2] }}</td></tr> }</tbody></table></div><button class="btn block" (click)="chart.set(false)">Close</button></div></div> }
  }`,
  styles: [`.pd{padding-bottom:2rem}.ratingline{display:flex;align-items:center;gap:.5rem;margin:.2rem 0}.ratingline a{color:var(--muted);font-size:.9rem}.deliv{font-weight:600;color:#78716c;font-size:.88rem;margin-bottom:.3rem}.main-img{cursor:zoom-in}.lens{position:absolute;width:180px;height:180px;border-radius:50%;border:3px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.4);background-repeat:no-repeat;pointer-events:none;z-index:2}.hint{position:absolute;left:.7rem;bottom:.7rem;background:rgba(15,23,42,.75);color:#fff;font-size:.72rem;padding:.2rem .6rem;border-radius:999px;pointer-events:none;z-index:3}
  .gender{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:.6rem}.gender button{display:flex;flex-direction:column;align-items:center;gap:.1rem;background:#fff;border:2px solid var(--border);border-radius:14px;padding:.7rem;cursor:pointer;font:inherit}.gender button.on{border-color:#ea580c;background:#fff7ed;box-shadow:0 6px 16px rgba(234,88,12,.15)}.gender .gi{font-size:1.6rem}.gender small{color:var(--muted)}
  .feat{margin-top:2.5rem}.fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.8rem;margin-top:1rem}.fc{display:flex;flex-direction:column;gap:.2rem;background:linear-gradient(135deg,#f5f3ff,#fff7ed);border:1px solid #efeaf7;border-radius:16px;padding:1rem}.fc span{font-size:1.6rem}.fc small{color:var(--muted)}
  .steps{margin-top:2.5rem;background:#fff;border:1px solid #efeaf7;border-radius:20px;padding:1.5rem;box-shadow:var(--shadow)}.steps ol{list-style:none;padding:0;margin:1.2rem 0 0;display:grid;grid-template-columns:repeat(5,1fr);gap:1rem;position:relative}.steps li{display:flex;flex-direction:column;align-items:center;text-align:center;gap:.25rem}.steps small{color:var(--muted);font-size:.78rem}
  .n{width:48px;height:48px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center;font-weight:800;box-shadow:0 8px 18px rgba(239,68,68,.3)}@media (max-width:760px){.steps ol{grid-template-columns:1fr 1fr}}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2rem;align-items:start}
  .gal{position:sticky;top:84px}.main-img{position:relative;border-radius:18px;overflow:hidden;border:1px solid var(--border);background:#fff;aspect-ratio:4/3}.main-img>img{width:100%;height:100%;object-fit:cover}
  .arr{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;border:2px solid #0f172a;background:#fff;font-size:1.6rem;line-height:1;cursor:pointer}.arr.l{left:.7rem}.arr.r{right:.7rem}.zoom{position:absolute;right:.7rem;bottom:.7rem;width:36px;height:36px;border-radius:8px;border:1px solid var(--border);background:#fff;cursor:pointer}
  .thumbs{display:flex;gap:.5rem;margin-top:.5rem;overflow-x:auto}.thumbs button{border:2px solid transparent;padding:0;border-radius:8px;overflow:hidden;width:72px;height:56px;cursor:pointer;background:none;flex:none}.thumbs button.on{border-color:var(--accent)}.thumbs img{width:100%;height:100%;object-fit:cover}
  h1{font-size:clamp(1.3rem,2.6vw,1.7rem);margin-bottom:.3rem}.priceline{display:flex;align-items:center;gap:.7rem;flex-wrap:wrap;margin-top:.5rem}.big{font-size:2.1rem;font-weight:800;letter-spacing:-.02em}.per{font-size:1.05rem;font-weight:600;color:var(--muted);margin-left:-.35rem}.mrp{color:var(--muted);font-size:1.05rem}.save{background:#ea580c;color:#fff;font-weight:800;font-size:.78rem;padding:.2rem .55rem;border-radius:6px}
  .box{background:#f6f5f1;border:1px solid #e7e5e4;border-radius:16px;padding:1rem;margin-top:.9rem}.box.nb{background:none;border:0;padding:0}.box h3{margin:0 0 .6rem;font-size:1rem}.req{color:var(--danger)}
  .pill{display:inline-block;background:#0f172a;color:#fff;font-size:.78rem;font-weight:700;border-radius:8px;padding:.15rem .6rem}.pill.hot{background:#ea580c}.pill.soft{background:#e7e5e4;color:#44403c;margin-left:.4rem}
  .swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:.55rem .4rem}.sw{display:flex;flex-direction:column;align-items:center;gap:.25rem;background:none;border:0;cursor:pointer;font:inherit;padding:0}
  .thumb{position:relative;width:50px;height:50px;border-radius:10px;border:2px solid #e2e8f0;overflow:hidden;display:block;background:#fff}.thumb img{width:100%;height:100%;object-fit:cover}.sw.on .thumb{border-color:#ea580c}
  .chk{position:absolute;top:2px;right:2px;width:16px;height:16px;border-radius:50%;background:#ea580c;color:#fff;font-size:.65rem;font-style:normal;display:grid;place-items:center}.lbl{font-size:.7rem;color:var(--muted);text-align:center;line-height:1.1}.sw.on .lbl{color:var(--text);font-weight:700}
  .chips{display:flex;flex-wrap:wrap;gap:.5rem}.chip{display:flex;flex-direction:column;border:1.5px solid var(--border);border-radius:10px;padding:.5rem .8rem;cursor:pointer;background:#fff;font:inherit;font-weight:600;min-height:44px;justify-content:center;text-align:left}.chip.on{border-color:#ea580c;background:#fff7ed}.chip small{font-weight:400;color:var(--muted)}
  .qrow{display:flex;align-items:center;gap:1.1rem;flex-wrap:wrap}.qty{display:flex;border:1.5px solid var(--border);border-radius:10px;overflow:hidden;background:#fff}.qty button{width:42px;border:0;background:#e7e5e4;font-size:1.3rem;cursor:pointer}.qty button:disabled{opacity:.4}.qty input{width:58px;border:0;text-align:center;font:inherit;font-weight:700;font-size:1.1rem;outline:none;-moz-appearance:textfield}
  .big2{font-size:1.35rem;font-weight:800}.cap{font-size:.7rem;letter-spacing:.06em;color:var(--muted);margin:.8rem 0 .4rem;font-weight:700}.tiers{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.45rem}
  .tier{display:flex;flex-direction:column;align-items:center;background:#fff;border:1.5px solid var(--border);border-radius:10px;padding:.4rem .15rem;cursor:pointer;font:inherit}.tier.on{border-color:#ea580c;background:#fff1e8}.off{font-size:.7rem;font-weight:700;color:var(--success)}
  .nudge{display:flex;justify-content:space-between;align-items:center;gap:.75rem;background:#ecfdf5;border:1px solid #bbf7d0;border-radius:10px;padding:.6rem .75rem;margin-top:.7rem;font-size:.9rem;flex-wrap:wrap}.green{background:#15803d}
  .design{display:flex;flex-direction:column;align-items:center;width:100%;border:0;border-radius:12px;padding:.85rem;cursor:pointer;color:#fff;font:inherit;background:linear-gradient(90deg,#f25c1d,#ff7a2f);box-shadow:0 4px 14px rgba(242,92,29,.35)}.design strong{font-size:1.05rem}.design span{font-size:.85rem;opacity:.95}
  .alt{display:flex;flex-direction:column;align-items:center;background:#fff;border:1px solid var(--border);border-radius:12px;padding:.7rem;margin-top:.6rem;cursor:pointer;text-align:center}
  .ds{display:flex;gap:.75rem;align-items:center;text-align:left;margin-bottom:.6rem;background:#fff;border:1px solid var(--border);border-radius:12px;padding:.6rem}.ds img{width:120px;height:60px;object-fit:cover;border-radius:8px;border:1px solid var(--border)}
  .size.na{opacity:.5;background:#f8fafc}.nat{font-size:.65rem;color:var(--danger);line-height:1.1}.tabs{margin-bottom:.6rem}.sizes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.5rem}.size{background:#fff;border:1px solid var(--border);border-radius:10px;padding:.5rem;text-align:center;display:flex;flex-direction:column;gap:.3rem}
  .stp{display:flex;align-items:center;justify-content:space-between;gap:.2rem}.stp button{width:30px;height:30px;border-radius:8px;border:0;background:#e7e5e4;cursor:pointer;font-size:1.1rem}.stp button:disabled{opacity:.4;cursor:default}.stp span{font-weight:700;min-width:18px}
  .prog{height:6px;background:#e7e5e4;border-radius:4px;margin-top:.8rem;overflow:hidden}.prog i{display:block;height:100%;background:#ea580c;transition:width .2s}.need{margin:.5rem 0 0}.link{background:none;border:0;color:#ea580c;font:inherit;font-weight:600;cursor:pointer;text-decoration:underline}
  .note{background:linear-gradient(90deg,#fff1e6,#fff7ed);border:1px solid #fed7aa;border-radius:12px;padding:.8rem;margin:.9rem 0;font-size:.88rem;line-height:1.5}.dark{background:#0f172a;margin-top:.5rem;font-weight:800;letter-spacing:.03em}.desc{margin-top:1.5rem;white-space:pre-line}
  .sticky{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:60;width:min(700px,94vw);display:flex;align-items:center;gap:.75rem;background:#fff;border:1px solid var(--border);border-radius:14px;padding:.5rem .75rem;box-shadow:0 8px 30px rgba(15,23,42,.18)}
  .sticky img{width:44px;height:44px;object-fit:cover;border-radius:8px}.sd{display:flex;flex-direction:column;flex:1;min-width:0;line-height:1.25;font-size:.85rem}.sd strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.off2{background:#dcfce7;color:#166534;font-weight:700;font-size:.72rem;padding:.05rem .4rem;border-radius:4px}
  .lb{position:fixed;inset:0;background:rgba(15,23,42,.8);z-index:300;display:grid;place-items:center;padding:1rem}.lb>img{max-width:94vw;max-height:90vh;border-radius:12px;background:#fff}.chartbox{width:min(420px,94vw)}
  @media (max-width:860px){.layout{grid-template-columns:minmax(0,1fr)}.gal{position:static}}@media (max-width:520px){.sizes{grid-template-columns:repeat(2,minmax(0,1fr))}.tiers{grid-template-columns:repeat(3,minmax(0,1fr))}.sticky .btn{padding:.5rem .8rem}}`]
})
export class ProductDetailComponent implements OnDestroy {
  private api = inject(Api); private route = inject(ActivatedRoute); private router = inject(Router);
  private auth = inject(AuthService); private prompt = inject(LoginPromptService); private cart = inject(CartService); private toast = inject(ToastService); private site = inject(SettingsService);
  img = img; zoomPos = signal<{ px: number; py: number; bw: number; bh: number } | null>(null); private guest = inject(GuestCartService);
  feats = [{ i: '\u{1F3AF}', t: 'Custom logo printing', d: 'Front and back, any placement' }, { i: '\u{1F9F5}', t: 'Quality material', d: 'Soft, durable and colour-fast' }, { i: '\u{1F46B}', t: 'Men and women sizes', d: 'Order both in a single order' }, { i: '\u{1F4B0}', t: 'Bulk discounts', d: 'Price drops as quantity grows' }, { i: '\u{1F4E6}', t: 'Packed with care', d: 'Safe packing, tracked shipping' }, { i: '\u{1F9FE}', t: 'GST invoice', d: 'Proper tax invoice for business' }];
  steps = [{ t: 'Order received', d: 'We confirm your order' }, { t: 'Order preview', d: 'Design preview shared for approval' }, { t: 'Processing order', d: 'Takes 24-48 hours' }, { t: 'Packed with care', d: 'Quality checked and packed' }, { t: 'Dispatch', d: 'Delivery in 4-6 working days' }];
  p = signal<ProductDetail | null>(null); loading = signal(true); current = signal(''); gi = signal(0); zoomOpen = signal(false); chart = signal(false);
  qty = signal(1); sel = signal<Record<number, number>>({}); texts = signal<Record<number, string>>({});
  sizes = signal<Record<string, number>>({}); group = signal('');
  design = signal<Design | null>(null); editor = signal(false); instr = signal('');
  quote = signal<Quote | null>(null); error = signal(''); busy = signal(false); uploading = signal(false);
  chartRows = [['S', '36', '27'], ['M', '38', '28'], ['L', '40', '29'], ['XL', '42', '30'], ['2XL', '44', '31'], ['3XL', '46', '32'], ['4XL', '48', '33']];
  private trigger = new Subject<void>();
  private sub = this.trigger.pipe(debounceTime(200), switchMap(() => {
    const p = this.p(); if (!p || this.qty() < p.min_quantity || (this.matrix() && this.selectedQty() !== this.qty())) return of(null);
    return this.api.post<Quote>('/catalog/quote', { product_id: p.product_id, quantity: this.qty(), selections: this.selections() })
      .pipe(catchError(e => { this.quote.set(null); this.error.set(errMsg(e)); return of(null); }));
  })).subscribe(q => { this.quote.set(q); if (q) this.error.set(''); });

  matrix = computed(() => this.p()?.options.find(o => o.input_type === 'matrix') ?? null);
  selectedQty = computed(() => Object.values(this.sizes()).reduce((a, b) => a + b, 0));
  ranges = computed<Range[]>(() => {
    const p = this.p(); if (!p) return [];
    const pts = [{ from: p.min_quantity, price: p.base_price }, ...p.price_tiers.map(t => ({ from: t.min_qty, price: t.unit_price }))].sort((a, b) => a.from - b.from);
    return pts.map((x, i) => ({ from: x.from, to: pts[i + 1] ? pts[i + 1].from - 1 : null, price: x.price, off: Math.max(0, Math.round((1 - x.price / p.base_price) * 100)) }));
  });
  private rangeFor(q: number) { const r = this.ranges(); return [...r].reverse().find(x => q >= x.from) ?? r[0]; }
  private q1() { return Math.max(this.qty(), this.p()?.min_quantity ?? 1); }
  /** Instant local estimate (same rules as the server) so the price updates while choosing colour, sizes and options. */
  private estimate = computed(() => {
    const p = this.p(); if (!p) return { unit: 0, total: 0 }; const q = this.q1(); let per = 0, flat = 0;
    for (const o of p.options) {
      if (o.input_type === 'select') { const v = o.values.find(x => x.value_id === this.sel()[o.option_id!]); if (v) { if (v.price_mode === 'flat') flat += v.price_adjust; else per += v.price_adjust; } }
      else if (o.input_type === 'matrix') for (const [k, n] of Object.entries(this.sizes())) { const v = o.values.find(x => x.value_id === Number(k.split('|')[1])); if (v && n > 0) flat += v.price_mode === 'flat' ? v.price_adjust : v.price_adjust * n; }
    }
    const total = (this.rangeFor(q).price + per) * q + flat; return { unit: total / q, total };
  });
  unit = computed(() => this.quote()?.unit_price ?? this.estimate().unit);
  total = computed(() => this.quote()?.line_total ?? this.estimate().total);
  compare = computed(() => this.p()?.compare_price ?? 0);
  savePct = computed(() => this.compare() > 0 ? Math.max(0, Math.round((1 - this.unit() / this.compare()) * 100)) : 0);
  nudge = computed(() => {
    const p = this.p(); const q = this.qty(); if (!p || q < p.min_quantity) return null;
    const cur = this.rangeFor(q); const next = this.ranges().find(r => r.from > q);
    return next && next.from - q <= Math.max(3, Math.ceil(q * 0.5)) ? { more: next.from - q, price: next.price, save: Math.max(0, cur.price - next.price) } : null;
  });
  designable = computed(() => !!this.p()?.options.find(o => o.code === 'artwork' && o.input_type === 'file'));
  hasInstr = computed(() => !!this.p()?.options.find(o => o.code === 'instructions'));
  gallery = computed(() => {
    const p = this.p(); const cur = this.current(); if (!p) return [];
    const m = cur.match(/^(.*\/)([a-z]+)-([a-z0-9-]+)\.svg$/); const list = [cur];
    if (m && !/-(front|back)-/.test(cur) && /^(tshirt|polo|schooltee|schoolshirt)$/.test(m[2])) list.push(`${m[1]}${m[2]}-back-${m[3]}.svg`);
    for (const i of p.images.slice(1)) if (!list.includes(i.image_url)) list.push(i.image_url);
    return list.filter(x => !!x);
  });

  constructor() {
    this.route.paramMap.subscribe(m => {
      this.loading.set(true);
      this.api.get<ProductDetail>('/catalog/products/' + m.get('slug')).subscribe({
        next: p => {
          this.p.set(p); this.current.set(p.images[0]?.image_url ?? ''); this.gi.set(0); this.qty.set(p.min_quantity); this.sizes.set({}); this.design.set(null); this.instr.set('');
          this.group.set(p.options.find(o => o.input_type === 'matrix')?.groups?.[0] ?? '');
          const s: Record<number, number> = {};
          for (const o of p.options) if (o.input_type === 'select' && o.values.length) { const d = o.values.find(v => v.is_default) ?? o.values[0]; s[o.option_id!] = d.value_id!; if (d.image_url) this.current.set(d.image_url); }
          this.sel.set(s); this.loading.set(false); this.recalc();
        }, error: () => { this.p.set(null); this.loading.set(false); }
      });
    });
  }
  onZoom(e: MouseEvent) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); this.zoomPos.set({ px: e.clientX - r.left, py: e.clientY - r.top, bw: r.width * 2.5, bh: r.height * 2.5 }); }
  go(d: number) { const n = this.gallery().length; this.gi.set((this.gi() + d + n) % n); }
  sz(label: string) { const m = label.match(/^(.*?)\s*\((.*)\)$/); return m ? { a: m[1], b: m[2] } : { a: label, b: '' }; }
  tax() { return this.site.get('tax_percent', '18'); }
  unitName() { const u = this.p()?.unit_label ?? 'pc'; return u === 'pcs' ? 'piece' : u.endsWith('s') ? u.slice(0, -1) : u; }
  isSwatch(o: ProductOption) { return o.values.some(v => !!v.color_hex); }
  selectedLabel(o: ProductOption) { return o.values.find(v => v.value_id === this.sel()[o.option_id!])?.label ?? ''; }
  selectedColour() { const o = this.p()?.options.find(x => x.input_type === 'select' && this.isSwatch(x)); return o ? this.selectedLabel(o) : ''; }
  isActive(r: Range) { const q = this.qty(); return q >= r.from && (!r.to || q <= r.to); }
  canAdd() { const p = this.p(); return !!p && this.qty() >= p.min_quantity && (!this.matrix() || this.selectedQty() === this.qty()) && !this.uploading(); }
  recalc() { this.trigger.next(); }

  selections(ids?: { logo: number; preview: number | null }): Selection[] {
    const out: Selection[] = []; const d = this.design();
    for (const o of this.p()?.options ?? []) {
      const id = o.option_id!;
      if (o.input_type === 'select' && this.sel()[id]) out.push({ option_id: id, value_id: this.sel()[id] });
      else if (o.input_type === 'matrix') {
        const quantities: SizeQty[] = Object.entries(this.sizes()).filter(([, q]) => q > 0).map(([k, q]) => { const [group, vid] = k.split('|'); return { group, value_id: Number(vid), qty: q }; });
        out.push({ option_id: id, quantities });
      }
      else if (o.code === 'artwork' && ids) out.push({ option_id: id, file_id: ids.logo });
      else if (o.code === 'design_preview' && ids?.preview) out.push({ option_id: id, file_id: ids.preview });
      else if (o.code === 'instructions') { const t = [d?.notes, this.instr().trim()].filter(x => x).join(' | '); if (t) out.push({ option_id: id, text: t }); }
      else if (o.input_type === 'text' && this.texts()[id]?.trim()) out.push({ option_id: id, text: this.texts()[id] });
    }
    return out;
  }
  colourLabel(): string { const o = this.p()?.options.find(x => x.code === 'colour'); return o?.values.find(v => v.value_id === this.sel()[o.option_id!])?.label ?? ''; }
  soldOut(v: OptionValue): boolean { const c = this.colourLabel(); return !!c && !!v.unavailable_colours?.includes(c); }
  private dropSoldOutSizes() {
    const m = this.matrix(); if (!m) return;
    const bad = new Set(m.values.filter(v => this.soldOut(v)).map(v => String(v.value_id)));
    if (!bad.size) return;
    this.sizes.update(s => Object.fromEntries(Object.entries(s).filter(([k]) => !bad.has(k.split('|')[1]))));
  }
  pick(o: ProductOption, valueId: number) {
    this.sel.update(s => ({ ...s, [o.option_id!]: valueId }));
    if (o.code === 'colour') this.dropSoldOutSizes();
    const i = o.values.find(v => v.value_id === valueId)?.image_url; if (i) { this.current.set(i); this.gi.set(0); }
    this.recalc();
  }
  setText(o: ProductOption, t: string) { this.texts.update(x => ({ ...x, [o.option_id!]: t })); }
  setQty(v: number | string) {
    const p = this.p()!; let n = Math.floor(Number(v)); if (!Number.isFinite(n)) n = p.min_quantity; n = Math.max(p.min_quantity, Math.min(100000, n));
    this.qty.set(n); if (this.matrix() && this.selectedQty() > n) this.sizes.set({}); this.recalc();
  }
  step(dir: number) { this.setQty(this.qty() + dir * this.p()!.quantity_step); }
  sizeQty(g: string, vid: number) { return this.sizes()[g + '|' + vid] ?? 0; }
  groupTotal(g: string) { return Object.entries(this.sizes()).filter(([k]) => k.startsWith(g + '|')).reduce((a, [, q]) => a + q, 0); }
  bump(g: string, vid: number, d: number) { if (d > 0 && this.selectedQty() >= this.qty()) return; const k = g + '|' + vid; const n = Math.max(0, (this.sizes()[k] ?? 0) + d); this.sizes.update(s => ({ ...s, [k]: n })); this.recalc(); }

  colourId = () => { const o = this.p()?.options.find(x => x.input_type === 'select' && this.isSwatch(x)); return o ? this.sel()[o.option_id!] ?? null : null; };
  colourOpts = (): ColourOpt[] => { const o = this.p()?.options.find(x => x.input_type === 'select' && this.isSwatch(x)); return (o?.values ?? []).filter(v => v.color_hex).map(v => ({ value_id: v.value_id!, label: v.label, hex: v.color_hex!, image_url: v.image_url || this.p()!.images[0]?.image_url || '' })); };
  onDesign(s: DesignState) {
    this.editor.set(false);
    this.design.set({ name: s.original.name, notes: s.notes, previewDataUrl: s.previewDataUrl, state: s });
    const p = this.p()!; const co = p.options.find(x => x.input_type === 'select' && this.isSwatch(x));
    if (co && s.colourValueId) this.pick(co, s.colourValueId);
    const pa = p.options.find(x => x.code === 'print_area');
    if (pa) { const v = s.hasBack ? pa.values.find(x => /back/i.test(x.label)) : (pa.values.find(x => x.is_default) ?? pa.values[0]); if (v) this.pick(pa, v.value_id!); }
    this.recalc();
  }
  removeDesign() { this.design.set(null); this.recalc(); }
  plainUpload(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0]; if (!f) return;
    this.design.set({ name: f.name, notes: 'Logo uploaded. Please design and share a preview for approval.', previewDataUrl: null, plain: f }); (ev.target as HTMLInputElement).value = ''; this.recalc();
  }
  private toFile(dataUrl: string, name: string): File {
    const [h, b] = dataUrl.split(','); const bin = atob(b); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], name, { type: /:(.*?);/.exec(h)![1] });
  }
  /** Uploads the design files (only now, after login) and returns their ids. */
  private async uploadDesign(): Promise<{ logo: number; preview: number | null } | undefined> {
    const d = this.design(); if (!d) return undefined; if (d.ids) return d.ids;
    this.uploading.set(true);
    try {
      let logoFile: File, previewFile: File | null = null;
      if (d.state) { logoFile = d.state.logoUrl ? this.toFile(d.state.logoUrl, 'logo.png') : d.state.original; previewFile = this.toFile(d.state.previewDataUrl, 'design-preview.png'); } else logoFile = d.plain!;
      const l = await firstValueFrom(this.api.upload<{ file_id: number }>('/files', logoFile));
      const pr = previewFile ? await firstValueFrom(this.api.upload<{ file_id: number }>('/files', previewFile)) : null;
      d.ids = { logo: l.file_id, preview: pr?.file_id ?? null }; return d.ids;
    } finally { this.uploading.set(false); }
  }
  async add(buyNow: boolean) {
    this.error.set(''); this.busy.set(true);
    try {
      if (!this.auth.isCustomer()) { await this.addAsGuest(); }
      else {
        const ids = await this.uploadDesign();
        const c = await firstValueFrom(this.cart.add(this.p()!.product_id, this.qty(), this.selections(ids)));
        this.cart.cart.set(c);
      }
      this.toast.show('Added to cart'); if (buyNow) this.router.navigate(['/cart']);
    } catch (e) { this.error.set(e instanceof Error ? e.message : errMsg(e)); }
    finally { this.busy.set(false); }
  }
  /** Visitors can add to cart without logging in; the cart moves into their account at checkout. */
  private async addAsGuest() {
    const d = this.design(); const p = this.p()!; let design: GuestDesign | undefined;
    if (d) {
      const art = p.options.find(o => o.code === 'artwork'), prev = p.options.find(o => o.code === 'design_preview');
      const logo = d.state ? d.state.logoUrl : await this.readUrl(d.plain!);
      design = { name: d.name, notes: d.notes, logoDataUrl: logo, previewDataUrl: d.previewDataUrl, artworkOptionId: art!.option_id!, previewOptionId: prev?.option_id ?? null };
    }
    const ok = this.guest.add({ id: Date.now(), product_id: p.product_id, quantity: this.qty(), selections: this.selections(), design });
    if (!ok) throw new Error('Your browser storage is full. Please log in to save this item to your account cart.');
  }
  private readUrl(f: File): Promise<string> { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(new Error('Could not read the logo file.')); r.readAsDataURL(f); }); }  ngOnDestroy() { this.sub.unsubscribe(); }
}


