import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { IndCartComponent } from './ind-cart.component';
import { PaymentService } from '../../../core/services/payment.service';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';

describe('IndCartComponent payment', () => {
  let fixture: ComponentFixture<IndCartComponent>;
  let http: HttpTestingController;
  let openPage: jasmine.Spy;
  let navigate: jasmine.Spy;
  let toasts: ToastMessage[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [IndCartComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    openPage = spyOn(TestBed.inject(PaymentService), 'openPage');
    navigate = spyOn(TestBed.inject(Router), 'navigate');
    toasts = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));
    fixture = TestBed.createComponent(IndCartComponent);
    fixture.detectChanges();

    fixture.componentInstance.openCheckoutModal();
    http.expectOne(r => r.url.endsWith('/addresses/my-addresses'))
      .flush({ payload: { content: [{ id: 3, city: 'İstanbul', district: 'Kadıköy', fullAddress: 'x' }], totalElement: 1 } });
    http.expectOne(r => r.url.endsWith('/payments/methods')).flush({ payload: ['STRIPE', 'IYZICO'] });
    fixture.detectChanges();
  });

  function pay() {
    fixture.nativeElement.querySelector('.checkout-confirm').click();
    http.expectOne(r => r.url.endsWith('/orders/create')).flush({ payload: { id: 9 } });
    return http.expectOne(r => r.url.endsWith('/payments/create'));
  }

  it('pays with the chosen provider on the page the backend returned', () => {
    fixture.nativeElement.querySelectorAll('app-payment-method-picker input')[1].click();
    const req = pay();
    expect(req.request.body).toEqual({ orderId: 9, provider: 'IYZICO' });
    req.flush({ payload: { status: 'PENDING', redirectUrl: 'https://pay.example/1' } });
    expect(openPage).toHaveBeenCalledOnceWith('https://pay.example/1');
  });

  it('a free order goes to the orders without a payment page', () => {
    pay().flush({ payload: { status: 'SUCCESS', redirectUrl: null } });
    expect(openPage).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledOnceWith(['/individual/orders']);
    expect(toasts.map(t => t.type)).toEqual(['success']);
  });

  it('goes to the orders when the payment cannot start, because the order already exists', () => {
    pay().flush({ exception: { message: 'down' } }, { status: 503, statusText: 'unavailable' });
    expect(navigate).toHaveBeenCalledOnceWith(['/individual/orders']);
    expect(toasts).toEqual([{ message: 'down', type: 'error' }]);
  });
});
