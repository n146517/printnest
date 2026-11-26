import { Routes } from '@angular/router';
import { adminGuard, customerGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./auth/login.component').then(m => m.LoginComponent) },
  { path: 'admin/login', data: { admin: true }, loadComponent: () => import('./auth/login.component').then(m => m.LoginComponent) },
  {
    path: 'admin', canActivate: [adminGuard],
    loadComponent: () => import('./layouts/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./admin/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'orders', loadComponent: () => import('./admin/orders.component').then(m => m.AdminOrdersComponent) },
      { path: 'orders/:id', loadComponent: () => import('./admin/order-detail.component').then(m => m.AdminOrderDetailComponent) },
      { path: 'products', loadComponent: () => import('./admin/products.component').then(m => m.AdminProductsComponent) },
      { path: 'products/new', loadComponent: () => import('./admin/product-form.component').then(m => m.ProductFormComponent) },
      { path: 'products/:id', loadComponent: () => import('./admin/product-form.component').then(m => m.ProductFormComponent) },
      { path: 'categories', loadComponent: () => import('./admin/categories.component').then(m => m.AdminCategoriesComponent) },
      { path: 'customers', loadComponent: () => import('./admin/customers.component').then(m => m.AdminCustomersComponent) },
      { path: 'customers/:id', loadComponent: () => import('./admin/customer-detail.component').then(m => m.AdminCustomerDetailComponent) },
      { path: 'pricing', loadComponent: () => import('./admin/pricing.component').then(m => m.AdminPricingComponent) },
      { path: 'reviews', loadComponent: () => import('./admin/reviews.component').then(m => m.AdminReviewsComponent) },
      { path: 'coupons', loadComponent: () => import('./admin/coupons.component').then(m => m.AdminCouponsComponent) },
      { path: 'content', loadComponent: () => import('./admin/content.component').then(m => m.AdminContentComponent) }
    ]
  },
  {
    path: '', loadComponent: () => import('./layouts/customer-layout.component').then(m => m.CustomerLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./customer/home.component').then(m => m.HomeComponent) },
      { path: 'products', loadComponent: () => import('./customer/products.component').then(m => m.ProductsComponent) },
      { path: 'products/:slug', loadComponent: () => import('./customer/product-detail.component').then(m => m.ProductDetailComponent) },
      { path: 'cart', loadComponent: () => import('./customer/cart.component').then(m => m.CartComponent) },
      { path: 'checkout', canActivate: [customerGuard], loadComponent: () => import('./customer/checkout.component').then(m => m.CheckoutComponent) },
      { path: 'account', canActivate: [customerGuard], loadComponent: () => import('./customer/account.component').then(m => m.AccountComponent) },
      { path: 'orders', canActivate: [customerGuard], loadComponent: () => import('./customer/orders.component').then(m => m.OrdersComponent) },
      { path: 'orders/:id', canActivate: [customerGuard], loadComponent: () => import('./customer/order-detail.component').then(m => m.OrderDetailComponent) },
      { path: 'about', data: { page: 'about' }, loadComponent: () => import('./customer/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'contact', data: { page: 'contact' }, loadComponent: () => import('./customer/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'privacy', data: { page: 'privacy' }, loadComponent: () => import('./customer/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'terms', data: { page: 'terms' }, loadComponent: () => import('./customer/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'shipping', data: { page: 'shipping' }, loadComponent: () => import('./customer/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'returns', data: { page: 'returns' }, loadComponent: () => import('./customer/static-page.component').then(m => m.StaticPageComponent) }
    ]
  },
  { path: '**', redirectTo: '' }
];
