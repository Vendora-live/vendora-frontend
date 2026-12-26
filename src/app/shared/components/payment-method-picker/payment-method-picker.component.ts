import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { PaymentProvider } from '../../models/payment';

/** Radio cards for the payment provider; renders nothing when there is no choice. */
@Component({
  selector: 'app-payment-method-picker',
  imports: [TranslateModule],
  templateUrl: './payment-method-picker.component.html',
  styleUrl: './payment-method-picker.component.css'
})
export class PaymentMethodPickerComponent {
  @Input() methods: PaymentProvider[] = [];
  @Input() selected = PaymentProvider.STRIPE;
  @Output() selectedChange = new EventEmitter<PaymentProvider>();

  select(method: PaymentProvider): void {
    this.selected = method;
    this.selectedChange.emit(method);
  }
}
