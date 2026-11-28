import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api } from '../core/services/api.service';
import { AuthService } from '../core/services/auth.service';
import { CartService } from '../core/services/cart.service';
import { SettingsService } from '../core/services/settings.service';
import { LoginPromptService } from '../core/services/login-prompt.service';
import { Category } from '../core/models/models';

@Component({
  selector: 'app-customer-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  template: `
  @if (promos().length) { <div class="promo">@if (promos().length > 1) { <button (click)="promo(-1)" aria-label="Previous">&lsaquo;</button> }<span>{{ promos()[pi() % promos().length] }}</span>@if (promos().length > 1) { <button (click)="promo(1)" aria-label="Next">&rsaquo;</button> }</div> }
  <header class="hdr">
    <div class="container bar">
      <button class="icon burger" (click)="menu.set(true)" aria-label="Open menu">&#9776;</button>
      <a routerLink="/" class="logo"><img src="assets/img/logo.svg" alt="" width="32" height="32"><span>Printnest<small>.in</small></span></a>
      <nav class="nav">
        <a routerLink="/products" routerLinkActive="on" [routerLinkActiveOptions]="allOpts">All Products</a>
        @for (c of menuCats(); track c.slug) { <a [routerLink]="['/products']" [queryParams]="{category: c.slug}" routerLinkActive="on" [routerLinkActiveOptions]="catOpts">{{ c.name }}</a> }
      </nav>
      <div class="actions">
        <button class="icon" (click)="searching.set(!searching())" aria-label="Search">&#128269;</button>
        <a class="icon track" routerLink="/track-order" aria-label="Track order" title="Track order">&#128666;</a>
        @if (auth.isCustomer()) { <a class="icon" routerLink="/account" aria-label="My account">&#128100;</a> } @else { <button class="icon" (click)="login()" aria-label="Login">&#128100;</button> }
        <a class="icon cart" routerLink="/cart" aria-label="Cart">&#128722;<span class="cnt">{{ cart.count() }}</span></a>
        @if (cart.cart()?.item_count) { <a routerLink="/cart" class="amt">&#8377;{{ cart.cart()!.totals.total_amount }}</a> }
      </div>
    </div>
    @if (searching()) { <form class="container sbar" (ngSubmit)="search()"><input class="form-control" name="q" [(ngModel)]="q" placeholder="Search visiting cards, flyers, T-shirts..." aria-label="Search products" autofocus><button class="btn">Search</button></form> }
  </header>

  @if (menu()) { <div class="scrim" (click)="menu.set(false)"></div> }
  <aside class="drawer" [class.open]="menu()" (click)="menu.set(false)">
    <div class="row between dh"><strong>Menu</strong><button class="icon" aria-label="Close">&times;</button></div>
    <a routerLink="/">Home</a><a routerLink="/products">All Products</a><a routerLink="/track-order">Track Order</a>
    @for (c of cats(); track c.slug) { <a [routerLink]="['/products']" [queryParams]="{category: c.slug}">{{ c.name }}</a> }
    <hr>
    @if (auth.isCustomer()) { <a routerLink="/orders">My Orders</a><a routerLink="/account">My Account</a><a href="#" (click)="logout($event)">Logout</a> } @else { <a href="#" (click)="$event.preventDefault(); login()">Login / Sign up</a> }
  </aside>

  <main><router-outlet /></main>
  <footer class="ftr">
    <div class="container cols">
      <div><div class="logo light"><img src="assets/img/logo.svg" alt="" width="30" height="30"><span>Printnest<small>.in</small></span></div>
        <p class="small">{{ settings.get('tagline') }}</p></div>
      <div><h4>Shop</h4>@for (c of cats(); track c.slug) { <a [routerLink]="['/products']" [queryParams]="{category: c.slug}">{{ c.name }}</a> }</div>
      <div><h4>Company</h4><a routerLink="/about">About Us</a><a routerLink="/contact">Contact Us</a><a routerLink="/track-order">Track Order</a></div>
      <div><h4>Policies</h4><a routerLink="/privacy">Privacy Policy</a><a routerLink="/terms">Terms &amp; Conditions</a><a routerLink="/shipping">Shipping Policy</a><a routerLink="/returns">Return &amp; Refund Policy</a></div>
      <div><h4>Contact</h4><p class="small">{{ settings.get('contact_address') }}</p><p class="small">{{ settings.get('contact_phone') }}<br>{{ settings.get('contact_email') }}</p></div>
    </div>
    <div class="copy">&copy; {{ year }} Printnest.in. All rights reserved.</div>
  </footer>`,
  styles: [`
  .promo{background:linear-gradient(90deg,#1e1b4b,#5b21b6 55%,#be185d);color:#fff;display:flex;justify-content:center;align-items:center;gap:1.2rem;font-size:.85rem;font-weight:600;padding:.45rem .5rem}.promo button{background:none;border:0;color:#fff;font-size:1.3rem;line-height:1;cursor:pointer}
  .hdr{background:rgba(255,255,255,.88);backdrop-filter:saturate(180%) blur(14px);border-bottom:1px solid rgba(124,58,237,.1);box-shadow:0 6px 24px rgba(76,29,149,.05);position:sticky;top:0;z-index:50}
  .bar{display:flex;align-items:center;gap:1.25rem;height:72px}
  .logo{display:flex;align-items:center;gap:.5rem;font-weight:800;font-size:1.3rem;color:#0f172a;text-decoration:none!important;white-space:nowrap}.logo small{color:var(--accent);font-size:1.05rem}.logo.light{color:#fff}
  .nav{display:flex;gap:1.5rem;flex:1;justify-content:center;font-weight:600;font-size:.95rem}.nav a{color:#334155;padding:.3rem 0;border-bottom:2px solid transparent;text-decoration:none!important}.nav a{position:relative;padding:.5rem .1rem!important;border-bottom:0!important}.nav a::after{content:'';position:absolute;left:0;right:0;bottom:0;height:3px;border-radius:3px;background:var(--grad);transform:scaleX(0);transition:transform .2s}.nav a:hover,.nav a.on{color:var(--primary)}.nav a:hover::after,.nav a.on::after{transform:scaleX(1)}
  .actions{display:flex;align-items:center;gap:.25rem;margin-left:auto}.icon{position:relative;display:inline-grid;place-items:center;width:42px;height:42px;border-radius:10px;border:0;background:none;font-size:1.25rem;cursor:pointer;color:#0f172a;text-decoration:none!important}.icon:hover{background:var(--primary-soft)}
  .cnt{position:absolute;top:2px;right:0;background:var(--accent);color:#fff;border-radius:999px;font-size:.68rem;min-width:18px;height:18px;line-height:18px;text-align:center;font-weight:700}
  .amt{font-weight:700;font-size:.85rem;color:var(--ink);text-decoration:none!important;background:#faf5ff;border:1px solid #e9d5ff;border-radius:999px;padding:.25rem .65rem}.burger{display:none}.track{font-size:1.15rem}.sbar{display:flex;gap:.5rem;padding-bottom:.75rem}.sbar input{flex:1;min-width:0}
  .scrim{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:90}
  .drawer{position:fixed;top:0;bottom:0;left:0;width:290px;max-width:85vw;background:#fff;z-index:100;transform:translateX(-100%);transition:transform .2s;padding:1rem;overflow-y:auto;display:flex;flex-direction:column}.drawer.open{transform:none}
  .drawer a.on{color:var(--primary)}.drawer a{padding:.9rem .25rem;color:var(--text);font-weight:600;border-bottom:1px solid var(--border);text-decoration:none!important}.dh{margin-bottom:.5rem}.drawer hr{border:0;margin:.5rem 0}
  main{min-height:60vh}
  .ftr{background:radial-gradient(900px 300px at 85% -10%,rgba(124,58,237,.35),transparent 60%),linear-gradient(180deg,#0b1020,#16123a);border-top:4px solid transparent;border-image:var(--grad) 1;color:#cbd5e1;margin-top:3rem;padding-top:2.5rem}.cols{display:grid;grid-template-columns:2fr 1.2fr 1fr 1.2fr 1.5fr;gap:1.5rem}
  .ftr h4{color:#fff;margin-bottom:.8rem;font-size:.82rem;text-transform:uppercase;letter-spacing:.1em;opacity:.9}.ftr a{display:block;color:#cbd5e1;font-size:.92rem;padding:.2rem 0;text-decoration:none!important;transition:color .15s,transform .15s}.ftr a:hover{color:#fff;transform:translateX(3px)}.copy{border-top:1px solid #1e293b;margin-top:2rem;padding:1rem;text-align:center;font-size:.85rem}
  @media (max-width: 900px){.nav{display:none}.burger{display:inline-grid}.bar{gap:.25rem}.actions{margin-left:auto}.logo{margin-left:.25rem}.cols{grid-template-columns:1fr 1fr}}
  @media (max-width: 560px){.cols{grid-template-columns:1fr 1fr}.cols>div:first-child{grid-column:1/-1}.bar{height:58px}.logo{font-size:1.15rem}.amt{display:none}.promo{font-size:.75rem}.ftr{margin-top:2rem}}`]
})
export class CustomerLayoutComponent {
  auth = inject(AuthService); cart = inject(CartService); settings = inject(SettingsService); router = inject(Router);
  q = ''; menu = signal(false); searching = signal(false); year = new Date().getFullYear();
  cats = signal<Category[]>([]);
  pi = signal(0); promos = () => this.settings.get('promo_text').split('|').map(s => s.trim()).filter(s => s);
  promo(d: number) { const n = this.promos().length; this.pi.set((this.pi() + d + n) % n); }
  allOpts = { paths: 'exact', queryParams: 'exact', fragment: 'ignored', matrixParams: 'ignored' } as const;
  catOpts = { paths: 'exact', queryParams: 'subset', fragment: 'ignored', matrixParams: 'ignored' } as const;
  menuCats = () => this.cats().filter(c => c.show_in_menu);
  constructor() {
    effect(() => { this.auth.user(); this.cart.refresh(); });
    setInterval(() => { if (this.promos().length > 1) this.promo(1); }, 4000);
    inject(Api).getCached<Category[]>('/catalog/categories').subscribe(c => this.cats.set(c));
  }
  search() { this.router.navigate(['/products'], { queryParams: { q: this.q || null } }); this.searching.set(false); }
  private prompt = inject(LoginPromptService);
  login() { this.prompt.request('Login or sign up', 'Track orders and save addresses. New here? Your account is created automatically.'); }
  logout(e: Event) { e.preventDefault(); this.auth.logout(); }
}


