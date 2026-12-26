import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, debounceTime, filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api-response';
import { AppNotification, NotificationType } from '../../shared/models/notification';
import { RestPageableEntity, buildPageParams } from '../../shared/models/pageable';

const PAGE_SIZE = 20;
const RETRY_AFTER_MS = 5_000;
/** Browsers allow about 6 connections to one address over HTTP/1.1: forgotten tabs must not use them up. */
const HIDDEN_FOR_MS = 60_000;

/** The bell's entries, the unread counter and the live connection behind them. */
@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {
  private http = inject(HttpClient);
  private apiUrl = `${environment.baseUrl}/notifications`;

  readonly items = signal<AppNotification[]>([]);
  readonly unread = signal(0);
  readonly hasMore = signal(false);

  private readonly received = new Subject<AppNotification>();
  /** Entries that arrive while the page is open. */
  readonly received$ = this.received.asObservable();
  /** null = the connection was away, anything may have changed */
  private readonly changed = new Subject<NotificationType | null>();

  private active = false;
  private wasConnected = false;
  private eventSource: EventSource | null = null;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private hiddenTimer?: ReturnType<typeof setTimeout>;
  private readonly onVisibility = () => this.visibilityChanged();

  /** Tells a screen to read its data again; a burst of events counts as one. */
  changes(...types: NotificationType[]): Observable<void> {
    return this.changed.pipe(
      filter(type => type === null || types.includes(type)),
      debounceTime(500),
      map(() => undefined)
    );
  }

  connect(): void {
    if (this.active) return;
    this.active = true;
    document.addEventListener('visibilitychange', this.onVisibility);
    this.openStream();
  }

  disconnect(): void {
    this.active = false;
    this.wasConnected = false;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.closeStream();
    this.items.set([]);
    this.unread.set(0);
    this.hasMore.set(false);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }

  loadMore(): void {
    // Asked by what is already shown; entries that arrived meanwhile only shift the page, and repeats are dropped.
    this.load(Math.floor(this.items().length / PAGE_SIZE) || 1);
  }

  markRead(notification: AppNotification): void {
    if (notification.readAt) return;
    const now = new Date().toISOString();
    this.items.update(items => items.map(n => n.id === notification.id ? { ...n, readAt: now } : n));
    this.unread.update(count => Math.max(0, count - 1));
    this.http.put(`${this.apiUrl}/${notification.id}/read`, {}).subscribe({ error: () => this.reload() });
  }

  markAllRead(): void {
    const now = new Date().toISOString();
    this.items.update(items => items.map(n => n.readAt ? n : { ...n, readAt: now }));
    this.unread.set(0);
    this.http.put(`${this.apiUrl}/read-all`, {}).subscribe({ error: () => this.reload() });
  }

  private reload(): void {
    this.load(0);
    this.countUnread().subscribe({ next: count => this.unread.set(count), error: () => {} });
  }

  private load(page: number): void {
    this.http.get<ApiResponse<RestPageableEntity<AppNotification>>>(this.apiUrl,
      { params: buildPageParams({ pageNumber: page, pageSize: PAGE_SIZE }) }).subscribe({
      next: res => {
        const loaded = res.payload?.content ?? [];
        const known = page === 0 ? [] : this.items();
        const items = [...known, ...loaded.filter(n => !known.some(k => k.id === n.id))];
        this.items.set(items);
        this.hasMore.set(items.length < (res.payload?.totalElement ?? 0) && loaded.length > 0);
      },
      error: () => {} // the bell is an extra: the page around it must not suffer
    });
  }

  private countUnread(): Observable<number> {
    return this.http.get<ApiResponse<number>>(`${this.apiUrl}/unread-count`).pipe(map(res => res.payload ?? 0));
  }

  private openStream(): void {
    const source = new EventSource(`${this.apiUrl}/stream`, { withCredentials: true });
    this.eventSource = source;
    source.onopen = () => {
      this.reload();
      if (this.wasConnected) this.changed.next(null);
      this.wasConnected = true;
    };
    source.onerror = () => {
      this.closeStream();
      this.retryLater();
    };
    source.addEventListener('notification', e => this.receive(JSON.parse((e as MessageEvent).data)));
    source.addEventListener('notifications-read', () => this.reload());
  }

  private receive(notification: AppNotification): void {
    if (this.items().some(n => n.id === notification.id)) return;
    this.items.update(items => [notification, ...items]);
    this.unread.update(count => count + 1);
    this.received.next(notification);
    this.changed.next(notification.type);
  }

  private closeStream(): void {
    clearTimeout(this.retryTimer);
    clearTimeout(this.hiddenTimer);
    this.eventSource?.close();
    this.eventSource = null;
  }

  private retryLater(): void {
    this.retryTimer = setTimeout(() => this.reconnect(), RETRY_AFTER_MS);
  }

  /** EventSource cannot renew an expired session, a normal request can (AuthInterceptor), so that one goes first. */
  private reconnect(): void {
    this.countUnread().subscribe({
      next: () => { if (this.active && !this.eventSource) this.openStream(); },
      error: () => { if (this.active) this.retryLater(); }
    });
  }

  private visibilityChanged(): void {
    clearTimeout(this.hiddenTimer);
    if (document.hidden) {
      this.hiddenTimer = setTimeout(() => this.closeStream(), HIDDEN_FOR_MS);
    } else if (!this.eventSource) {
      clearTimeout(this.retryTimer);
      this.reconnect();
    }
  }
}
