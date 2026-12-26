import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule } from '@ngx-translate/core';
import { Subject, of } from 'rxjs';
import { NotificationService } from '../core/services/notification.service';
import { ToastMessage, ToastService } from '../core/services/toast.service';
import { CorpOrdersComponent } from './corporate/corp-orders/corp-orders.component';
import { IndOrdersComponent } from './individual/ind-orders/ind-orders.component';
import { IndRefundsComponent } from './individual/ind-refunds/ind-refunds.component';

/** The lists that read themselves again when a live update arrives. */
describe('live lists', () => {
  let http: HttpTestingController;
  let live: Subject<void>;
  let toasts: ToastMessage[];

  function create<T>(component: Type<T>, query: Record<string, string> = {}): T {
    live = new Subject<void>();
    TestBed.configureTestingModule({
      imports: [component, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { queryParams: of(query), queryParamMap: of(convertToParamMap(query)) } },
        { provide: NotificationService, useValue: { changes: () => live } }],
    });
    http = TestBed.inject(HttpTestingController);
    toasts = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const answer = (path: string, content: unknown[]) =>
    http.expectOne(r => r.url.endsWith(path)).flush({ payload: { content, totalElement: content.length } });
  const fail = (path: string) =>
    http.expectOne(r => r.url.endsWith(path)).flush({}, { status: 500, statusText: 'x' });
  const paid = (count: number) => Array.from({ length: count }, (_, i) => ({ id: i + 1, status: 'PAID', items: [] }));

  it('my orders: keeps the page; the last page may disappear', () => {
    const orders = create(IndOrdersComponent);
    answer('/orders/my-orders', paid(11));
    orders.nextPage();
    live.next();
    expect(orders.isLoading).toBeFalse();
    answer('/orders/my-orders', paid(12));
    expect(orders.orders.map(o => o.id)).toEqual([11, 12]);
    live.next();
    answer('/orders/my-orders', paid(3));
    expect(orders.orders.length).toBe(3);
  });

  it('my orders: a failed live update keeps the list and stays silent', () => {
    const orders = create(IndOrdersComponent);
    answer('/orders/my-orders', paid(2));
    live.next();
    fail('/orders/my-orders');
    expect(orders.orders.length).toBe(2);
    expect(toasts).toEqual([]);
  });

  it('my refunds', () => {
    const refunds = create(IndRefundsComponent);
    answer('/refunds/my-requests', [{ id: 1, status: 'PENDING' }]);
    live.next();
    expect(refunds.isLoading).toBeFalse();
    answer('/refunds/my-requests', [{ id: 1, status: 'REFUNDED' }]);
    expect(refunds.refunds[0].status as string).toBe('REFUNDED');
    live.next();
    fail('/refunds/my-requests');
    expect(refunds.refunds.length).toBe(1);
    expect(toasts).toEqual([]);
  });

  it('the seller\'s orders, with the order from the bell unfolded', () => {
    const orders = create(CorpOrdersComponent, { orderId: '872' });
    answer('/stores/my-stores', [{ id: 7 }]);
    answer('/orders/store/7', [{ id: 871, status: 'PAID', items: [] }]);
    live.next();
    expect(orders.isLoading).toBeFalse();
    answer('/orders/store/7', [{ id: 872, status: 'PAID', items: [] }, { id: 871, status: 'PAID', items: [] }]);
    expect(orders.orders.length).toBe(2);
    expect(orders.expandedOrderId).toBe(872);
    live.next();
    fail('/orders/store/7');
    expect(orders.orders.length).toBe(2);
    expect(toasts).toEqual([]);
  });
});
