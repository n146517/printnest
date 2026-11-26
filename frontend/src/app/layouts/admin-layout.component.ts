import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
  <div class="shell">
    <header class="top"><button class="burger" (click)="open.set(!open())" aria-label="Menu">&#9776;</button><strong>Printnest.in Admin</strong>
      <span class="grow"></span><span class="small hide-sm">{{ auth.user()?.full_name }}</span><button class="btn ghost sm" (click)="auth.logout()">Logout</button></header>
    <aside class="side" [class.open]="open()" (click)="open.set(false)">
      <a routerLink="/admin/dashboard" routerLinkActive="on">&#128202; Dashboard</a>
      <a routerLink="/admin/orders" routerLinkActive="on">&#128230; Orders</a>
      <a routerLink="/admin/products" routerLinkActive="on">&#128424; Products</a>
      <a routerLink="/admin/categories" routerLinkActive="on">&#128193; Categories</a>
      <a routerLink="/admin/customers" routerLinkActive="on">&#128101; Customers</a>
      <a routerLink="/admin/pricing" routerLinkActive="on">&#8377; Pricing</a>
      <a routerLink="/admin/coupons" routerLinkActive="on">&#127991; Offers &amp; Coupons</a>
      <a routerLink="/admin/reviews" routerLinkActive="on">&#11088; Reviews</a>
      <a routerLink="/admin/content" routerLinkActive="on">&#127912; Website Content</a>
      <a routerLink="/" target="_blank">&#127760; View Website</a>
    </aside>
    <main class="main"><router-outlet /></main>
  </div>`,
  styles: [`
  .shell{display:grid;grid-template-columns:230px minmax(0,1fr);grid-template-rows:56px 1fr;min-height:100vh}
  .top{grid-column:1/3;display:flex;align-items:center;gap:.75rem;background:#fff;border-bottom:1px solid var(--border);padding:0 1rem;position:sticky;top:0;z-index:40}.grow{flex:1}
  .burger{display:none;background:none;border:1px solid var(--border);border-radius:8px;width:40px;height:40px;font-size:1.3rem;cursor:pointer}
  .side{background:#0f172a;padding:1rem .6rem;display:flex;flex-direction:column;gap:.2rem}.side a{color:#cbd5e1;padding:.65rem .8rem;border-radius:8px;text-decoration:none!important;font-weight:600}.side a:hover,.side a.on{background:#1e293b;color:#fff}
  .main{padding:1.25rem;min-width:0}
  @media (max-width: 860px){.shell{grid-template-columns:minmax(0,1fr)}.top{grid-column:1}.burger{display:block}.hide-sm{display:none}
    .side{display:none;position:fixed;top:56px;left:0;bottom:0;width:240px;z-index:45}.side.open{display:flex}.main{padding:.9rem}}`]
})
export class AdminLayoutComponent { auth = inject(AuthService); open = signal(false); }
