import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const customerGuard: CanActivateFn = (_r, state) => {
  const auth = inject(AuthService);
  return auth.isCustomer() ? true : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Checkout: guests go back to the cart, which asks them to log in with the popup and keeps their items. */
export const checkoutGuard: CanActivateFn = () => inject(AuthService).isCustomer() ? true : inject(Router).createUrlTree(['/cart']);
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() ? true : inject(Router).createUrlTree(['/admin/login']);
};
