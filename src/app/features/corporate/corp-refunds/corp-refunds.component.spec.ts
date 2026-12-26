import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule } from '@ngx-translate/core';
import { CorpRefundsComponent } from './corp-refunds.component';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';

describe('CorpRefundsComponent', () => {
  let fixture: ComponentFixture<CorpRefundsComponent>;
  let http: HttpTestingController;
  let toasts: ToastMessage[];

  function create(status: string) {
    TestBed.configureTestingModule({
      imports: [CorpRefundsComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    toasts = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));
    fixture = TestBed.createComponent(CorpRefundsComponent);
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/stores/my-stores')).flush({ payload: { content: [{ id: 7 }] } });
    flushList(status);
  }

  function flushList(status: string) {
    http.expectOne(r => r.url.endsWith('/refunds/store/7'))
      .flush({ payload: { content: [{ id: 4, status, productName: 'Mug', refundAmount: 10 }], totalElement: 1 } });
    fixture.detectChanges();
  }

  const el = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);

  it('a failed refund can be sent again, but not rejected', () => {
    create('FAILED');
    expect(el('.reject-btn')).toBeNull();
    el('.approve-btn')!.click();
    http.expectOne(r => r.url.includes('/refunds/4/approve')).flush({ payload: { id: 4, status: 'REFUNDED' } });
    fixture.detectChanges();
    expect(toasts).toEqual([{ message: 'CORP_REFUNDS.approved', type: 'success' }]);
    expect(el('.approve-btn')).toBeNull();
  });

  it('shows that the money is on its way while the refund is approved', () => {
    create('APPROVED');
    expect(el('.on-its-way')).not.toBeNull();
    expect(el('.approve-btn')).toBeNull();
  });

  it('reloads after a refused refund, so it can be tried again', () => {
    create('PENDING');
    el('.approve-btn')!.click();
    http.expectOne(r => r.url.includes('/refunds/4/approve'))
      .flush({ exception: { message: 'refused' } }, { status: 400, statusText: 'bad' });
    flushList('FAILED');
    expect(toasts).toEqual([{ message: 'refused', type: 'error' }]);
    expect(el('.reject-btn')).toBeNull();
    expect(el('.approve-btn')).not.toBeNull();
  });
});
