import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'inr' })
export class InrPipe implements PipeTransform {
  transform(v: number | string | null | undefined, decimals = 2): string {
    const n = Number(v ?? 0);
    return '\u20B9' + n.toLocaleString('en-IN', { minimumFractionDigits: decimals === 0 ? 0 : (Number.isInteger(n) ? 0 : 2), maximumFractionDigits: decimals });
  }
}
