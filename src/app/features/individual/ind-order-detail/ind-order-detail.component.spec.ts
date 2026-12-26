import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { IndOrderDetailComponent } from './ind-order-detail.component';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';

describe('IndOrderDetailComponent (live)', () => {
  let fixture: ComponentFixture<IndOrderDetailComponent>;
  let http: HttpTestingController;
  let live: Subject<void>;
  let params: BehaviorSubject<any>;
  let query$: BehaviorSubject<any>;
  let snapshot: { paramMap: any };
  let toasts: ToastMessage[];

  function create(query: Record<string, string> = {}) {
    live = new Subject<void>();
    params = new BehaviorSubject(convertToParamMap({ id: '5' }));
    query$ = new BehaviorSubject(convertToParamMap(query));
    snapshot = { paramMap: params.value };
    TestBed.configureTestingModule({
      imports: [IndOrderDetailComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { paramMap: params, queryParamMap: query$, snapshot } },
        { provide: NotificationService, useValue: { changes: () => live } }],
    });
    http = TestBed.inject(HttpTestingController);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    toasts = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));
    fixture = TestBed.createComponent(IndOrderDetailComponent);
    fixture.detectChanges();
  }

  const order = (id: number, status: string) => ({
    id, status, items: [],
    subOrders: [{ id: 50, status, items: [{ id: 1, productId: 11 }, { id: 2, productId: 12 }] }],
  });
  const answerOrder = (id: number, status: string) =>
    http.expectOne(r => r.url.endsWith(`/orders/${id}`)).flush({ payload: order(id, status) });
  const answerReviews = (...productIds: number[]) =>
    http.expectOne(r => r.url.endsWith('/reviews/my-reviews')).flush({ payload: { content: productIds.map(productId => ({ productId })) } });

  it('"review" from the bell opens the form for the first product without a review', () => {
    create({ review: '1' });
    answerOrder(5, 'DELIVERED');
    expect(fixture.componentInstance.showReviewModal).toBeFalse();
    answerReviews(11);
    expect(fixture.componentInstance.showReviewModal).toBeTrue();
    expect(fixture.componentInstance.reviewProductId).toBe(12);
  });

  it('opens no form when everything is reviewed already', () => {
    create({ review: '1' });
    answerReviews(11, 12);
    answerOrder(5, 'DELIVERED');
    expect(fixture.componentInstance.showReviewModal).toBeFalse();
  });

  it('a live update changes the status without a spinner', () => {
    create();
    answerOrder(5, 'PAID');
    live.next();
    expect(fixture.componentInstance.isLoading).toBeFalse();
    answerOrder(5, 'SHIPPED');
    expect(fixture.componentInstance.order!.status as string).toBe('SHIPPED');
  });

  it('a failed live update keeps what is on the screen and stays silent', () => {
    create();
    answerOrder(5, 'PAID');
    live.next();
    http.expectOne(r => r.url.endsWith('/orders/5')).flush({}, { status: 500, statusText: 'x' });
    expect(fixture.componentInstance.order!.id).toBe(5);
    expect(toasts).toEqual([]);
  });

  it('"review" of another order opens the form for that one, not for the one on the screen', () => {
    create();
    answerReviews();
    answerOrder(5, 'DELIVERED');
    // the router tells the query first, then the id
    snapshot.paramMap = convertToParamMap({ id: '6' });
    query$.next(convertToParamMap({ review: '1' }));
    expect(fixture.componentInstance.showReviewModal).toBeFalse();
    params.next(snapshot.paramMap);
    answerReviews();
    answerOrder(6, 'DELIVERED');
    expect(fixture.componentInstance.showReviewModal).toBeTrue();
  });

  it('shows the other order when the bell leads from one order to another', () => {
    create();
    answerOrder(5, 'PAID');
    params.next(convertToParamMap({ id: '6' }));
    answerOrder(6, 'PAID');
    expect(fixture.componentInstance.order!.id).toBe(6);
  });
});
