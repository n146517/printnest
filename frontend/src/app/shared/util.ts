import { HttpParams } from '@angular/common/http';

/** Image URLs from the API are relative (/assets/... or /media/...). */
export function img(url: string | null | undefined): string { return url || 'assets/img/placeholder.svg'; }
export function statusClass(s: string): string { return s === 'Ready for Dispatch' ? 'Ready' : s; }
export function pages(total: number, size: number): number { return Math.max(1, Math.ceil(total / size)); }
export { HttpParams };

import { Address } from '../core/models/models';
export const emptyAddress = (): Address => ({ label: 'Home', full_name: '', mobile: '', line1: '', line2: '', city: '', state: '', pincode: '' });
export const INDIAN_STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
export const isMobile = (v: string | null | undefined) => /^(\+?91|0)?[6-9][0-9]{9}$/.test((v || '').replace(/[\s-]/g, ''));
export const isEmail = (v: string | null | undefined) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test((v || '').trim());
export const isName = (v: string | null | undefined) => /^[\p{L} .'-]{2,120}$/u.test((v || '').trim());
/** Per-field address errors (empty object = valid). The server validates again. */
export function addressErrors(a: Address): Partial<Record<keyof Address, string>> {
  const e: Partial<Record<keyof Address, string>> = {};
  if (!a.full_name?.trim()) e.full_name = 'Enter the recipient name.'; else if (!isName(a.full_name)) e.full_name = 'Name can contain letters and spaces only.';
  if (!a.mobile?.trim()) e.mobile = 'Enter the mobile number.'; else if (!isMobile(a.mobile)) e.mobile = 'Enter a valid 10-digit mobile number starting with 6-9.';
  if (!a.line1?.trim()) e.line1 = 'Enter house / flat no. and street.'; else if (a.line1.trim().length < 5) e.line1 = 'Address is too short.';
  if (!a.city?.trim()) e.city = 'Enter the city.'; else if (!/^[\p{L} .-]{2,80}$/u.test(a.city.trim())) e.city = 'Enter a valid city name.';
  if (!a.state?.trim()) e.state = 'Select the state.';
  if (!a.pincode?.trim()) e.pincode = 'Enter the pincode.'; else if (!/^[1-9][0-9]{5}$/.test(a.pincode.trim())) e.pincode = 'Enter a valid 6-digit pincode.';
  return e;
}
/** First address error message or null. */
export function addressError(a: Address): string | null { return Object.values(addressErrors(a))[0] ?? null; }

/** Hides internal customization rows (design preview image) from customer-facing lists. */
export function shown<T extends { option_name: string }>(list: T[]): T[] { return list.filter(z => z.option_name !== 'Design preview'); }

/** "pcs" -> "piece", "cards" -> "card", "copies" -> "copy" ... used for "/piece" price labels. */
export function unit1(label: string | null | undefined): string {
  const u = (label || 'pcs').toLowerCase();
  return u === 'pcs' ? 'piece' : u === 'copies' ? 'copy' : u.endsWith('s') ? u.slice(0, -1) : u;
}
export function dataUrlToFile(dataUrl: string, name: string): File {
  const [h, b] = dataUrl.split(','); const bin = atob(b); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new File([u], name, { type: /:(.*?);/.exec(h)![1] });
}
