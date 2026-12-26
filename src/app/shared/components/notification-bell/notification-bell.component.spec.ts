import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { NotificationBellComponent } from './notification-bell.component';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastMessage, ToastService } from '../../../core/services/toast.service';
import { AppNotification } from '../../models/notification';
import en from '../../../../../public/assets/i18n/en.json';
import tr from '../../../../../public/assets/i18n/tr.json';
import { NOTIFICATION_VIEWS } from './notification-views';

const entry = (over: Partial<AppNotification>): AppNotification => ({
  id: 1, type: 'ORDER_SHIPPED', orderId: 871, refundId: null, productId: null, data: null,
  createdAt: new Date(Date.now() - 5 * 60_000).toISOString(), readAt: null, ...over,
});

describe('NotificationBellComponent', () => {
  let fixture: ComponentFixture<NotificationBellComponent>;
  let service: any;
  let navigate: jasmine.Spy;

  function create(items: AppNotification[], unread = items.length) {
    service = {
      items: signal(items), unread: signal(unread), hasMore: signal(false), received$: new Subject<AppNotification>(),
      connect: jasmine.createSpy(), disconnect: jasmine.createSpy(), markRead: jasmine.createSpy(),
      markAllRead: jasmine.createSpy(), loadMore: jasmine.createSpy(),
    };
    TestBed.configureTestingModule({
      imports: [NotificationBellComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: NotificationService, useValue: service }],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('tr', tr);
    translate.setTranslation('en', en);
    localStorage.setItem('language', 'tr');
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(NotificationBellComponent);
    fixture.detectChanges();
  }

  const el = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);
  const open = () => { el('.bell-btn')!.click(); fixture.detectChanges(); };

  afterEach(() => localStorage.removeItem('language'));

  it('shows the number of unread entries, at most 9+, and nothing when all are read', () => {
    create([], 3);
    expect(el('.bell-badge')!.textContent!.trim()).toBe('3');
    service.unread.set(12);
    fixture.detectChanges();
    expect(el('.bell-badge')!.textContent!.trim()).toBe('9+');
    service.unread.set(0);
    fixture.detectChanges();
    expect(el('.bell-badge')).toBeNull();
  });

  it('opening the list reads nothing; read and unread entries look different', () => {
    create([entry({ id: 2 }), entry({ id: 1, readAt: '2026-12-26T10:00:00Z' })], 1);
    open();
    const rows = fixture.nativeElement.querySelectorAll('.bell-row');
    expect(rows[0].classList).toContain('unread');
    expect(rows[1].classList).not.toContain('unread');
    expect(rows[0].textContent).toContain('871');
    expect(rows[0].textContent).toContain('5 dakika önce');
    expect(service.markRead).not.toHaveBeenCalled();
  });

  it('a click reads the entry, opens its page and closes the list', () => {
    create([entry({})]);
    open();
    el('.bell-open')!.click();
    fixture.detectChanges();
    expect(service.markRead).toHaveBeenCalledWith(jasmine.objectContaining({ id: 1 }));
    expect(navigate).toHaveBeenCalledWith(['/individual/orders', 871], { queryParams: undefined });
    expect(el('.bell-panel')).toBeNull();
  });

  it('only a delivered order offers "review", which opens the review form', () => {
    create([entry({ type: 'ORDER_DELIVERED' })]);
    open();
    el('.bell-action')!.click();
    expect(navigate).toHaveBeenCalledOnceWith(['/individual/orders', 871], { queryParams: { review: 1 } });
    expect(service.markRead).toHaveBeenCalledTimes(1);
  });

  it('a favourite on sale shows both prices and leads to the product', () => {
    create([entry({ type: 'FAVORITE_PRICE_DROPPED', orderId: null, productId: 12,
      data: { productName: 'Kupa', imageUrl: '/uploads/a.png', oldPrice: 1100, newPrice: 80.5 } })]);
    open();
    expect(el('.bell-action')).toBeNull();
    expect(el('.bell-row')!.textContent).toContain('Kupa');
    expect(el('.bell-row')!.textContent).toContain('₺1.100,00');
    expect(el('.bell-row')!.textContent).toContain('₺80,50');
    expect((el('.bell-row img') as HTMLImageElement).src).toContain('/uploads/a.png');
    el('.bell-open')!.click();
    expect(navigate).toHaveBeenCalledWith(['/individual/products', 12], { queryParams: undefined });
  });

  it('a type this version does not know is still readable and goes nowhere', () => {
    create([entry({ type: 'SOMETHING_NEW' as any })]);
    open();
    expect(el('.bell-title')!.textContent).toContain('Yeni bildirim');
    el('.bell-open')!.click();
    expect(navigate).not.toHaveBeenCalled();
    expect(service.markRead).toHaveBeenCalled();
  });

  it('announces live entries and connects only while it is on the page', () => {
    create([]);
    const toasts: ToastMessage[] = [];
    TestBed.inject(ToastService).toast$.subscribe(t => toasts.push(t));
    expect(service.connect).toHaveBeenCalledTimes(1);
    service.received$.next(entry({}));
    expect(toasts.map(t => t.message)).toEqual([tr.NOTIFICATIONS.ORDER_SHIPPED.title]);
    fixture.destroy();
    expect(service.disconnect).toHaveBeenCalledTimes(1);
    service.received$.next(entry({}));
    expect(toasts.length).toBe(1);
  });

  it('Escape and a click elsewhere close the list', () => {
    create([entry({})]);
    open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el('.bell-panel')).toBeNull();
    open();
    document.body.click();
    fixture.detectChanges();
    expect(el('.bell-panel')).toBeNull();
  });

  it('every type has texts in both languages', () => {
    for (const type of Object.keys(NOTIFICATION_VIEWS)) {
      for (const texts of [en, tr]) {
        const entryTexts = (texts.NOTIFICATIONS as any)[type];
        expect(entryTexts?.title && entryTexts?.body).withContext(type).toBeTruthy();
      }
    }
  });
});
