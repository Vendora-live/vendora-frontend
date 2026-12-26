import { Component, ElementRef, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../../core/services/language.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { AppNotification } from '../../models/notification';
import { NOTIFICATION_VIEWS, NotificationTarget, NotificationView } from './notification-views';

/** The bell in the header. While it is on the page the user is connected to live updates. */
@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.css'
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  notifications = inject(NotificationService);
  private toastService = inject(ToastService);
  private productService = inject(ProductService);
  private language = inject(LanguageService);
  private router = inject(Router);
  private host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly open = signal(false);

  constructor() {
    this.notifications.received$.pipe(takeUntilDestroyed())
      .subscribe(n => this.toastService.showInfo(this.titleKey(n)));
  }

  ngOnInit(): void {
    this.notifications.connect();
  }

  ngOnDestroy(): void {
    this.notifications.disconnect();
  }

  @HostListener('document:keydown.escape')
  close(): void {
    this.open.set(false);
  }

  @HostListener('document:click', ['$event'])
  closeFromOutside(event: Event): void {
    if (!event.composedPath().includes(this.host.nativeElement)) this.close();
  }

  /** undefined for a type newer than this version of the page. */
  view(n: AppNotification): NotificationView | undefined {
    return NOTIFICATION_VIEWS[n.type];
  }

  titleKey(n: AppNotification): string {
    return this.view(n) ? `NOTIFICATIONS.${n.type}.title` : 'NOTIFICATIONS.unknown';
  }

  bodyParams(n: AppNotification): Record<string, unknown> {
    return {
      orderId: n.orderId,
      productName: n.data?.productName,
      amount: this.price(n.data?.amount),
      oldPrice: this.price(n.data?.oldPrice),
      newPrice: this.price(n.data?.newPrice),
    };
  }

  imageUrl(n: AppNotification): string | null {
    return n.data?.imageUrl ? this.productService.getImageUrl(n.data.imageUrl) : null;
  }

  go(n: AppNotification, target: NotificationTarget | undefined): void {
    this.notifications.markRead(n);
    this.close();
    if (target) this.router.navigate(target.link, { queryParams: target.queryParams });
  }

  /** "5 minutes ago"; a plain date once it is more than a week old. */
  when(n: AppNotification): string {
    const lang = this.language.currentLang();
    const seconds = Math.max(0, (Date.now() - new Date(n.createdAt).getTime()) / 1000);
    const relative = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
    if (seconds < 60) return relative.format(0, 'second');
    if (seconds < 3600) return relative.format(-Math.floor(seconds / 60), 'minute');
    if (seconds < 86400) return relative.format(-Math.floor(seconds / 3600), 'hour');
    if (seconds < 7 * 86400) return relative.format(-Math.floor(seconds / 86400), 'day');
    return new Date(n.createdAt).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  }

  private price(value: number | undefined): string {
    if (value === undefined) return '';
    return '₺' + value.toLocaleString(this.language.currentLang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
