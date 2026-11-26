import { Component, input } from '@angular/core';

/** Read-only star rating with partial fill (value 0-5). */
@Component({
  selector: 'app-stars',
  template: `<span class="st" [style.font-size.px]="size()" [attr.aria-label]="value() + ' out of 5'"><span class="bg">&#9733;&#9733;&#9733;&#9733;&#9733;</span><span class="fg" [style.width.%]="(value() || 0) / 5 * 100">&#9733;&#9733;&#9733;&#9733;&#9733;</span></span>`,
  styles: [`.st{position:relative;display:inline-block;line-height:1;letter-spacing:1px;white-space:nowrap}.bg{color:#e2e8f0}.fg{position:absolute;left:0;top:0;overflow:hidden;color:#f97316;white-space:nowrap}`]
})
export class StarsComponent { value = input<number | null>(0); size = input(16); }
