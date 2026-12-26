import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

/**
 * Where a payment page ends when nobody is signed in in this browser (the mobile app's browser tab).
 * It does not claim a result: the address could say anything, the app asks the backend.
 */
@Component({
  selector: 'app-payment-return',
  imports: [RouterLink, TranslateModule],
  templateUrl: './payment-return.component.html',
  styleUrl: './payment-return.component.css'
})
export class PaymentReturnComponent {}
