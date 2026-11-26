import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from './api.service';
import { LoginResult, User } from '../models/models';

const TOKEN_KEY = 'pn_token', USER_KEY = 'pn_user', EXP_KEY = 'pn_exp';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(Api);
  private router = inject(Router);
  readonly user = signal<User | null>(this.load());
  readonly isCustomer = computed(() => this.user()?.role === 'Customer');
  readonly isAdmin = computed(() => this.user()?.role === 'Admin');

  private load(): User | null {
    const exp = Number(localStorage.getItem(EXP_KEY) || 0);
    if (!localStorage.getItem(TOKEN_KEY) || exp < Date.now()) { this.clear(); return null; }
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
  }
  get token(): string | null { return localStorage.getItem(TOKEN_KEY); }

  requestOtp(identifier: string, userType: 'Customer' | 'Admin', resend = false) {
    return this.api.post<{ expires_in_seconds: number; resend_after_seconds: number; dev_mode: boolean }>(
      resend ? '/auth/otp/resend' : '/auth/otp/request', { identifier, user_type: userType });
  }
  verifyOtp(identifier: string, userType: 'Customer' | 'Admin', otp: string) {
    return this.api.post<LoginResult>('/auth/otp/verify', { identifier, user_type: userType, otp });
  }
  setSession(r: LoginResult) {
    localStorage.setItem(TOKEN_KEY, r.token);
    localStorage.setItem(EXP_KEY, String(new Date(r.expires_at).getTime()));
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
    this.user.set(r.user);
  }
  updateUser(patch: Partial<User>) {
    const u = this.user(); if (!u) return;
    const n = { ...u, ...patch }; localStorage.setItem(USER_KEY, JSON.stringify(n)); this.user.set(n);
  }
  private clear() { [TOKEN_KEY, USER_KEY, EXP_KEY].forEach(k => localStorage.removeItem(k)); }
  logout(redirect = true) {
    const admin = this.isAdmin();
    this.clear(); this.user.set(null);
    if (redirect) this.router.navigate([admin ? '/admin/login' : '/']);
  }
}
