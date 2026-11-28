import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
  <div class="shell">
    <header class="top"><button class="burger" (click)="open.set(!open())" aria-label="Menu">&#9776;</button>
      <a routerLink="/admin/dashboard" class="brand"><img src="assets/img/logo.svg" alt="" width="28" height="28"><span>Printnest<small>.in</small></span><em>Admin</em></a>
      <span class="grow"></span>
      <span class="user"><i>{{ initial() }}</i><span class="small hide-sm">{{ auth.user()?.full_name }}</span></span>
      <button class="btn ghost sm" (click)="auth.logout()">Logout</button></header>
    @if (open()) { <div class="scrim" (click)="open.set(false)"></div> }
    <aside class="side" [class.open]="open()" (click)="open.set(false)">
      <span class="grp">Overview</span>
      <a routerLink="/admin/dashboard" routerLinkActive="on"><i>&#128202;</i>Dashboard</a>
      <a routerLink="/admin/orders" routerLinkActive="on"><i>&#128230;</i>Orders</a>
      <span class="grp">Catalogue</span>
      <a routerLink="/admin/products" routerLinkActive="on"><i>&#128085;</i>Products</a>
      <a routerLink="/admin/categories" routerLinkActive="on"><i>&#128193;</i>Categories</a>
      <a routerLink="/admin/pricing" routerLinkActive="on"><i>&#8377;</i>Pricing</a>
      <span class="grp">Customers</span>
      <a routerLink="/admin/customers" routerLinkActive="on"><i>&#128101;</i>Customers</a>
      <a routerLink="/admin/coupons" routerLinkActive="on"><i>&#127991;</i>Offers &amp; Coupons</a>
      <a routerLink="/admin/reviews" routerLinkActive="on"><i>&#11088;</i>Reviews</a>
      <span class="grp">Website</span>
      <a routerLink="/admin/content" routerLinkActive="on"><i>&#127912;</i>Website Content</a>
      <a routerLink="/" target="_blank"><i>&#127760;</i>View Website</a>
    </aside>
    <main class="main adm"><router-outlet /></main>
  </div>`,
  styles: [`
  .shell{display:grid;grid-template-columns:248px minmax(0,1fr);grid-template-rows:62px 1fr;min-height:100vh;background:#f6f4fb}
  .top{grid-column:1/3;display:flex;align-items:center;gap:.75rem;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);border-bottom:1px solid #ece8f5;padding:0 1.1rem;position:sticky;top:0;z-index:40}.grow{flex:1}
  .brand{display:flex;align-items:center;gap:.5rem;font-weight:800;font-size:1.15rem;color:var(--ink);text-decoration:none!important}.brand small{color:var(--accent);font-size:1rem}
  .brand em{font-style:normal;font-size:.7rem;font-weight:700;background:var(--primary-soft);color:var(--primary);padding:.15rem .55rem;border-radius:999px}
  .user{display:flex;align-items:center;gap:.5rem;font-weight:600}.user i{width:34px;height:34px;border-radius:50%;background:var(--grad-brand);color:#fff;display:grid;place-items:center;font-style:normal;font-weight:700}
  .burger{display:none;background:#fff;border:1px solid #e5e0f0;border-radius:10px;width:40px;height:40px;font-size:1.3rem;cursor:pointer}
  .side{background:linear-gradient(180deg,#0f172a,#1e1b4b);padding:1rem .75rem;display:flex;flex-direction:column;gap:.15rem;position:sticky;top:62px;height:calc(100vh - 62px);overflow-y:auto}
  .grp{font-size:.68rem;letter-spacing:.08em;text-transform:uppercase;color:#64748b;font-weight:700;padding:.9rem .8rem .3rem}.grp:first-child{padding-top:.2rem}
  .side a{display:flex;align-items:center;gap:.65rem;color:#cbd5e1;padding:.6rem .8rem;border-radius:10px;text-decoration:none!important;font-weight:500;font-size:.93rem;transition:background .15s,color .15s}
  .side a i{font-style:normal;width:22px;text-align:center}.side a:hover{background:rgba(255,255,255,.07);color:#fff}
  .side a.on{background:var(--grad-brand);color:#fff;font-weight:600;box-shadow:0 6px 16px rgba(91,33,182,.4)}
  .scrim{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:44}
  .main{padding:1.5rem;min-width:0}
  @media (max-width: 860px){.shell{grid-template-columns:minmax(0,1fr)}.top{grid-column:1}.burger{display:block}.hide-sm{display:none}
    .side{display:none;position:fixed;top:62px;left:0;bottom:0;height:auto;width:260px;z-index:45}.side.open{display:flex}.main{padding:.9rem}}`]
})
export class AdminLayoutComponent { auth = inject(AuthService); open = signal(false); initial = () => (this.auth.user()?.full_name || 'A').trim().charAt(0).toUpperCase(); }
