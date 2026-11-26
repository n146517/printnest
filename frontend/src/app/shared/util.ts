import { HttpParams } from '@angular/common/http';

/** Image URLs from the API are relative (/assets/... or /media/...). */
export function img(url: string | null | undefined): string { return url || 'assets/img/placeholder.svg'; }
export function statusClass(s: string): string { return s === 'Ready for Dispatch' ? 'Ready' : s; }
export function pages(total: number, size: number): number { return Math.max(1, Math.ceil(total / size)); }
export { HttpParams };

import { Address } from '../core/models/models';
export const emptyAddress = (): Address => ({ label: 'Home', full_name: '', mobile: '', line1: '', line2: '', city: '', state: '', pincode: '' });
/** Client-side address check (the server validates again). Returns an error message or null. */
export function addressError(a: Address): string | null {
  if (!a.full_name || a.full_name.trim().length < 2) return 'Enter the recipient name.';
  if (!/^(\+?91|0)?[6-9][0-9]{9}$/.test((a.mobile || '').replace(/[\s-]/g, ''))) return 'Enter a valid 10-digit mobile number.';
  if (!a.line1 || a.line1.trim().length < 3) return 'Enter address line 1.';
  if (!a.city?.trim()) return 'Enter the city.';
  if (!a.state?.trim()) return 'Enter the state.';
  if (!/^[1-9][0-9]{5}$/.test((a.pincode || '').trim())) return 'Enter a valid 6-digit pincode.';
  return null;
}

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
