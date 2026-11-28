import { Routes } from '@angular/router';
import { adminGuard, checkoutGuard, customerGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./auth/login.component').then(m => m.LoginComponent) },
  { path: 'admin/login', data: { admin: true }, loadComponent: () => import('./auth/login.component').then(m => m.LoginComponent) },
  {
    path: 'admin', canActivate: [adminGuard],
    loadComponent: () => import('./layouts/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./admin/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'orders', loadComponent: () => import('./admin/orders/orders.component').then(m => m.AdminOrdersComponent) },
      { path: 'orders/:id', loadComponent: () => import('./admin/orders/order-detail.component').then(m => m.AdminOrderDetailComponent) },
      { path: 'products', loadComponent: () => import('./admin/products/products.component').then(m => m.AdminProductsComponent) },
      { path: 'products/new', loadComponent: () => import('./admin/products/product-form.component').then(m => m.ProductFormComponent) },
      { path: 'products/:id', loadComponent: () => import('./admin/products/product-form.component').then(m => m.ProductFormComponent) },
      { path: 'categories', loadComponent: () => import('./admin/categories/categories.component').then(m => m.AdminCategoriesComponent) },
      { path: 'customers', loadComponent: () => import('./admin/customers/customers.component').then(m => m.AdminCustomersComponent) },
      { path: 'customers/:id', loadComponent: () => import('./admin/customers/customer-detail.component').then(m => m.AdminCustomerDetailComponent) },
      { path: 'pricing', loadComponent: () => import('./admin/pricing/pricing.component').then(m => m.AdminPricingComponent) },
      { path: 'reviews', loadComponent: () => import('./admin/reviews/reviews.component').then(m => m.AdminReviewsComponent) },
      { path: 'coupons', loadComponent: () => import('./admin/coupons/coupons.component').then(m => m.AdminCouponsComponent) },
      { path: 'content', loadComponent: () => import('./admin/content/content.component').then(m => m.AdminContentComponent) }
    ]
  },
  {
    path: '', loadComponent: () => import('./layouts/customer-layout.component').then(m => m.CustomerLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./customer/home/home.component').then(m => m.HomeComponent) },
      { path: 'products', loadComponent: () => import('./customer/catalog/products.component').then(m => m.ProductsComponent) },
      { path: 'products/:slug', loadComponent: () => import('./customer/catalog/product-detail.component').then(m => m.ProductDetailComponent) },
      { path: 'cart', loadComponent: () => import('./customer/cart/cart.component').then(m => m.CartComponent) },
      { path: 'checkout', canActivate: [checkoutGuard], loadComponent: () => import('./customer/checkout/checkout.component').then(m => m.CheckoutComponent) },
      { path: 'account', canActivate: [customerGuard], loadComponent: () => import('./customer/account/account.component').then(m => m.AccountComponent) },
      { path: 'orders', canActivate: [customerGuard], loadComponent: () => import('./customer/orders/orders.component').then(m => m.OrdersComponent) },
      { path: 'orders/:id', canActivate: [customerGuard], loadComponent: () => import('./customer/orders/order-detail.component').then(m => m.OrderDetailComponent) },
      { path: 'track-order', loadComponent: () => import('./customer/orders/track-order.component').then(m => m.TrackOrderComponent) },
      { path: 'about', data: { page: 'about' }, loadComponent: () => import('./customer/info/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'contact', data: { page: 'contact' }, loadComponent: () => import('./customer/info/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'privacy', data: { page: 'privacy' }, loadComponent: () => import('./customer/info/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'terms', data: { page: 'terms' }, loadComponent: () => import('./customer/info/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'shipping', data: { page: 'shipping' }, loadComponent: () => import('./customer/info/static-page.component').then(m => m.StaticPageComponent) },
      { path: 'returns', data: { page: 'returns' }, loadComponent: () => import('./customer/info/static-page.component').then(m => m.StaticPageComponent) }
    ]
  },
  { path: '**', redirectTo: '' }
];
