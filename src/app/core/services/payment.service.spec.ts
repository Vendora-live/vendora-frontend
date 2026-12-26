import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PaymentService } from './payment.service';
import { PaymentProvider } from '../../shared/models/payment';
import { environment } from '../../../environments/environment';

describe('PaymentService', () => {
  let service: PaymentService;
  let http: HttpTestingController;
  const apiUrl = `${environment.baseUrl}/payments`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PaymentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('returns the payment methods the backend offers', () => {
    let methods: PaymentProvider[] = [];
    service.getMethods().subscribe(m => methods = m);
    http.expectOne(`${apiUrl}/methods`).flush({ payload: ['STRIPE', 'IYZICO'] });
    expect(methods).toEqual([PaymentProvider.STRIPE, PaymentProvider.IYZICO]);
  });

  it('falls back to Stripe when the methods cannot be loaded', () => {
    let methods: PaymentProvider[] = [];
    service.getMethods().subscribe(m => methods = m);
    http.expectOne(`${apiUrl}/methods`).flush(null, { status: 500, statusText: 'error' });
    expect(methods).toEqual([PaymentProvider.STRIPE]);
  });

  it('sends the chosen provider', () => {
    service.create({ orderId: 5, provider: PaymentProvider.IYZICO }).subscribe();
    const req = http.expectOne(`${apiUrl}/create`);
    expect(req.request.body).toEqual({ orderId: 5, provider: 'IYZICO' });
    req.flush({ payload: {} });
  });
});
