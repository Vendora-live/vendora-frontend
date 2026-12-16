import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { IndStoreDetailComponent } from './ind-store-detail.component';
import { AuthService } from '../../../core/services/auth.service';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';

describe('IndStoreDetailComponent add to cart', () => {
  let fixture: ComponentFixture<IndStoreDetailComponent>;
  let http: HttpTestingController;
  let router: Router;
  let toasts: ToastMessage[];
  let alertSpy: jasmine.Spy;

  const store = { id: 7, name: 'Acme', status: 'ACTIVE' };
  const product = { id: 42, name: 'Widget', description: 'd', unitPrice: 10, stockQuantity: 20 };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndStoreDetailComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '7' } } } },
      ],
    }).compileComponents();

    spyOn(TestBed.inject(AuthService), 'getRole').and.returnValue('INDIVIDUAL');
    alertSpy = spyOn(window, 'alert');
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl');
    http = TestBed.inject(HttpTestingController);
    toasts = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));

    fixture = TestBed.createComponent(IndStoreDetailComponent);
    fixture.detectChanges();
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/stores/7'))
      .flush({ status: 200, payload: store });
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/products/store/7'))
      .flush({ status: 200, payload: { content: [product], totalElement: 1 } });
    http.match(() => true); // score + reviews requests
    fixture.detectChanges();
  });

  function clickAdd(): void {
    const btn: HTMLButtonElement = fixture.nativeElement.querySelector('.add-to-cart-btn');
    btn.click();
  }

  it('sends one add-item request with the product id and quantity 1, without opening the product', () => {
    clickAdd();

    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/carts/add-item'));
    expect(req.request.body).toEqual({ productId: 42, quantity: 1 });
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    req.flush({ status: 200, payload: { id: 1, items: [] } });
  });

  it('shows the success toast only after the response and never calls alert', () => {
    clickAdd();
    const req = http.expectOne(r => r.url.endsWith('/carts/add-item'));
    expect(toasts.length).toBe(0);

    req.flush({ status: 200, payload: { id: 1, items: [] } });

    expect(toasts).toEqual([{ message: 'PRODUCTS.added', type: 'success' }]);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('shows the error toast and no success toast when the request fails', () => {
    clickAdd();
    http.expectOne(r => r.url.endsWith('/carts/add-item'))
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(toasts).toEqual([{ message: 'PRODUCTS.addError', type: 'error' }]);
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
