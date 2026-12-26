import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { IndOrdersComponent } from './ind-orders.component';
import { PaymentService } from '../../../core/services/payment.service';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';

describe('IndOrdersComponent payment', () => {
  let fixture: ComponentFixture<IndOrdersComponent>;
  let http: HttpTestingController;
  let openPage: jasmine.Spy;
  let toasts: ToastMessage[];

  function create(query: Record<string, string>, methods: string[]) {
    TestBed.configureTestingModule({
      imports: [IndOrdersComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: of(query) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    openPage = spyOn(TestBed.inject(PaymentService), 'openPage');
    toasts = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));
    fixture = TestBed.createComponent(IndOrdersComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/payments/methods')).flush({ payload: methods });
    flushOrders();
  }

  function flushOrders() {
    http.expectOne(r => r.url.endsWith('/orders/my-orders'))
      .flush({ payload: { content: [{ id: 9, status: 'PENDING', grandTotal: 10 }], totalElement: 1 } });
    fixture.detectChanges();
  }

  const click = (selector: string) => {
    fixture.nativeElement.querySelector(selector).click();
    fixture.detectChanges();
  };

  it('asks for the method, then opens the page of the chosen provider', () => {
    create({}, ['STRIPE', 'IYZICO']);
    click('.pay-btn');
    http.expectNone(r => r.url.endsWith('/payments/create'));

    fixture.nativeElement.querySelectorAll('app-payment-method-picker input')[1].click();
    click('.pay-confirm');
    const req = http.expectOne(r => r.url.endsWith('/payments/create'));
    expect(req.request.body).toEqual({ orderId: 9, provider: 'IYZICO' });
    req.flush({ payload: { status: 'PENDING', redirectUrl: 'https://pay.example/1' } });
    expect(openPage).toHaveBeenCalledOnceWith('https://pay.example/1');
  });

  it('pays at once when there is only one method', () => {
    create({}, ['STRIPE']);
    click('.pay-btn');
    const req = http.expectOne(r => r.url.endsWith('/payments/create'));
    expect(req.request.body).toEqual({ orderId: 9, provider: 'STRIPE' });
  });

  it('a free order is shown as paid without a payment page', () => {
    create({}, ['STRIPE']);
    click('.pay-btn');
    http.expectOne(r => r.url.endsWith('/payments/create')).flush({ payload: { status: 'SUCCESS', redirectUrl: null } });
    flushOrders();
    expect(openPage).not.toHaveBeenCalled();
    expect(toasts).toEqual([{ message: 'ORDERS.paid', type: 'success' }]);
  });

  it('says that the result is not known yet when the provider could not be asked', fakeAsync(() => {
    create({ payment: 'pending', orderId: '9' }, ['STRIPE']);
    expect(toasts).toEqual([{ message: 'ORDERS.payPending', type: 'info' }]);
    discardPeriodicTasks();
  }));
});
