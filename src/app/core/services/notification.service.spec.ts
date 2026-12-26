import { TestBed, discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NotificationService } from './notification.service';
import { AppNotification, NotificationType } from '../../shared/models/notification';

class FakeEventSource {
  static all: FakeEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  private listeners: Record<string, (e: { data: string }) => void> = {};
  constructor(readonly url: string) { FakeEventSource.all.push(this); }
  addEventListener(name: string, fn: (e: { data: string }) => void) { this.listeners[name] = fn; }
  emit(name: string, data: unknown = {}) { this.listeners[name]({ data: JSON.stringify(data) }); }
  close() { this.closed = true; }
}

const entry = (id: number, type: NotificationType, readAt: string | null = null): AppNotification =>
  ({ id, type, orderId: 5, refundId: null, productId: null, data: null, createdAt: '2026-12-26T10:00:00Z', readAt });

describe('NotificationService', () => {
  let service: NotificationService;
  let http: HttpTestingController;
  const original = window.EventSource;

  beforeEach(() => {
    FakeEventSource.all = [];
    (window as any).EventSource = FakeEventSource;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(NotificationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.disconnect();
    (window as any).EventSource = original;
  });

  const last = () => FakeEventSource.all[FakeEventSource.all.length - 1];

  function answer(content: AppNotification[], unread: number, total = content.length) {
    http.expectOne(r => r.url.endsWith('/notifications')).flush({ payload: { content, totalElement: total } });
    http.expectOne(r => r.url.endsWith('/unread-count')).flush({ payload: unread });
  }

  function hide(hidden: boolean) {
    spyOnProperty(document, 'hidden', 'get').and.returnValue(hidden);
    document.dispatchEvent(new Event('visibilitychange'));
  }

  function open() {
    service.connect();
    last().onopen!();
  }

  it('loads the list and the counter once connected', () => {
    open();
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    expect(service.items().map(n => n.id)).toEqual([1]);
    expect(service.unread()).toBe(1);
  });

  it('a live message goes on top, raises the counter and is announced once', () => {
    const heard: number[] = [];
    service.received$.subscribe(n => heard.push(n.id));
    open();
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    last().emit('notification', entry(2, 'ORDER_DELIVERED'));
    last().emit('notification', entry(2, 'ORDER_DELIVERED'));
    expect(service.items().map(n => n.id)).toEqual([2, 1]);
    expect(service.unread()).toBe(2);
    expect(heard).toEqual([2]);
  });

  it('reading one lowers the counter at once and tells the backend; a second click does nothing', () => {
    open();
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    service.markRead(service.items()[0]);
    http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/notifications/1/read')).flush({});
    expect(service.unread()).toBe(0);
    expect(service.items()[0].readAt).not.toBeNull();
    service.markRead(service.items()[0]);
    http.expectNone(r => r.method === 'PUT');
    expect(service.unread()).toBe(0);
  });

  it('a refused "read" brings the real state back', () => {
    open();
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    service.markAllRead();
    http.expectOne(r => r.url.endsWith('/read-all')).flush({}, { status: 500, statusText: 'x' });
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    expect(service.unread()).toBe(1);
  });

  it('asks again when another screen read something', () => {
    open();
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    last().emit('notifications-read');
    answer([entry(1, 'ORDER_SHIPPED', '2026-12-26T10:05:00Z')], 0);
    expect(service.unread()).toBe(0);
  });

  it('several events in a row refresh a screen once, and only for its own types', fakeAsync(() => {
    let orders = 0;
    let refunds = 0;
    service.changes('ORDER_SHIPPED', 'ORDER_DELIVERED').subscribe(() => orders++);
    service.changes('REFUND_APPROVED').subscribe(() => refunds++);
    open();
    answer([], 0);
    last().emit('notification', entry(1, 'ORDER_SHIPPED'));
    last().emit('notification', entry(2, 'ORDER_DELIVERED'));
    tick(500);
    expect(orders).toBe(1);
    expect(refunds).toBe(0);
    discardPeriodicTasks();
  }));

  it('after a lost connection it renews the session, reconnects and refreshes every screen', fakeAsync(() => {
    let refreshed = 0;
    service.changes('REFUND_APPROVED').subscribe(() => refreshed++);
    open();
    answer([], 0);
    tick(500);
    expect(refreshed).toBe(0);

    last().onerror!();
    expect(last().closed).toBeTrue();
    tick(5000);
    http.expectOne(r => r.url.endsWith('/unread-count')).flush({ payload: 0 });
    expect(FakeEventSource.all.length).toBe(2);
    last().onopen!();
    answer([], 0);
    tick(500);
    expect(refreshed).toBe(1);
    flush();
  }));

  it('keeps trying while the server is down', fakeAsync(() => {
    open();
    answer([], 0);
    last().onerror!();
    for (let i = 0; i < 2; i++) {
      tick(5000);
      http.expectOne(r => r.url.endsWith('/unread-count')).flush({}, { status: 503, statusText: 'down' });
    }
    tick(5000);
    http.expectOne(r => r.url.endsWith('/unread-count')).flush({ payload: 3 });
    expect(FakeEventSource.all.length).toBe(2);
    flush();
  }));

  it('a tab in the background gives its connection back after a minute and returns when shown', fakeAsync(() => {
    open();
    answer([], 0);
    hide(true);
    tick(59_000);
    expect(last().closed).toBeFalse();
    tick(1_000);
    expect(last().closed).toBeTrue();
    (Object.getOwnPropertyDescriptor(document, 'hidden')!.get as jasmine.Spy).and.returnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    http.expectOne(r => r.url.endsWith('/unread-count')).flush({ payload: 0 });
    expect(FakeEventSource.all.length).toBe(2);
    flush();
  }));

  it('signing out closes the connection and forgets the entries', fakeAsync(() => {
    open();
    answer([entry(1, 'ORDER_SHIPPED')], 1);
    last().onerror!();
    service.disconnect();
    tick(60_000);
    expect(FakeEventSource.all.length).toBe(1);
    expect(service.items()).toEqual([]);
    expect(service.unread()).toBe(0);
  }));

  it('older entries are added below without repeating any', () => {
    open();
    answer([entry(3, 'ORDER_SHIPPED'), entry(2, 'ORDER_SHIPPED')], 0, 3);
    expect(service.hasMore()).toBeTrue();
    service.loadMore();
    http.expectOne(r => r.params.get('pageNumber') === '1')
      .flush({ payload: { content: [entry(2, 'ORDER_SHIPPED'), entry(1, 'ORDER_SHIPPED')], totalElement: 3 } });
    expect(service.items().map(n => n.id)).toEqual([3, 2, 1]);
    expect(service.hasMore()).toBeFalse();
  });
});
