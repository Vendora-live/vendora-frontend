import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { PaymentMethodPickerComponent } from './payment-method-picker.component';
import { PaymentProvider } from '../../models/payment';

describe('PaymentMethodPickerComponent', () => {
  let fixture: ComponentFixture<PaymentMethodPickerComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [PaymentMethodPickerComponent, TranslateModule.forRoot()] });
    fixture = TestBed.createComponent(PaymentMethodPickerComponent);
  });

  const radios = (): HTMLInputElement[] => Array.from(fixture.nativeElement.querySelectorAll('input[type=radio]'));

  it('offers every method and reports the chosen one', () => {
    const chosen: PaymentProvider[] = [];
    fixture.componentInstance.methods = [PaymentProvider.STRIPE, PaymentProvider.IYZICO];
    fixture.componentInstance.selectedChange.subscribe(p => chosen.push(p));
    fixture.detectChanges();

    expect(radios().map(r => r.checked)).toEqual([true, false]);
    radios()[1].click();
    expect(chosen).toEqual([PaymentProvider.IYZICO]);
  });

  it('shows nothing when there is only one method', () => {
    fixture.componentInstance.methods = [PaymentProvider.STRIPE];
    fixture.detectChanges();
    expect(radios().length).toBe(0);
  });
});
