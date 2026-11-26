import { Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Address } from '../core/models/models';

@Component({
  selector: 'app-address-form',
  imports: [FormsModule],
  template: `
  <div class="grid cols-2">
    @if (showLabel()) { <div class="field"><label>Label</label><input class="form-control" [(ngModel)]="a().label" [ngModelOptions]="{standalone:true}" placeholder="Home / Office" maxlength="40"></div> }
    <div class="field"><label>Full name *</label><input class="form-control" [(ngModel)]="a().full_name" [ngModelOptions]="{standalone:true}" autocomplete="name" maxlength="120"></div>
    <div class="field"><label>Mobile *</label><input class="form-control" [(ngModel)]="a().mobile" [ngModelOptions]="{standalone:true}" inputmode="tel" autocomplete="tel" maxlength="15"></div>
    <div class="field"><label>Address line 1 *</label><input class="form-control" [(ngModel)]="a().line1" [ngModelOptions]="{standalone:true}" autocomplete="address-line1" maxlength="200"></div>
    <div class="field"><label>Address line 2</label><input class="form-control" [(ngModel)]="a().line2" [ngModelOptions]="{standalone:true}" autocomplete="address-line2" maxlength="200"></div>
    <div class="field"><label>City *</label><input class="form-control" [(ngModel)]="a().city" [ngModelOptions]="{standalone:true}" autocomplete="address-level2" maxlength="80"></div>
    <div class="field"><label>State *</label><input class="form-control" [(ngModel)]="a().state" [ngModelOptions]="{standalone:true}" autocomplete="address-level1" maxlength="80"></div>
    <div class="field"><label>Pincode *</label><input class="form-control" [(ngModel)]="a().pincode" [ngModelOptions]="{standalone:true}" inputmode="numeric" autocomplete="postal-code" maxlength="6"></div>
  </div>`
})
export class AddressFormComponent { a = input.required<Address>(); showLabel = input(false); }
