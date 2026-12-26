import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { OrderService } from '../../../core/services/order.service';
import { PaymentService } from '../../../core/services/payment.service';
import { NotificationService } from '../../../core/services/notification.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../core/services/toast.service';
import { DtoOrder, OrderStatus } from '../../../shared/models/order';
import { catchError, switchMap, takeWhile } from 'rxjs/operators';
import { EMPTY, of, interval, Subscription } from 'rxjs';
import { PaymentProvider, PaymentStatus } from '../../../shared/models/payment';
import { PaymentMethodPickerComponent } from '../../../shared/components/payment-method-picker/payment-method-picker.component';
import { TranslateModule } from '@ngx-translate/core';
import { extractErrorMessage } from '../../../core/utils/error.util';

@Component({
  selector: 'app-ind-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule, PaymentMethodPickerComponent],
  templateUrl: './ind-orders.component.html',
  styleUrl: './ind-orders.component.css'
})
export class IndOrdersComponent implements OnInit, OnDestroy {
  private orderService = inject(OrderService);
  private paymentService = inject(PaymentService);
  private toastService = inject(ToastService);
  private changes$ = inject(NotificationService).changes('ORDER_SHIPPED', 'ORDER_DELIVERED').pipe(takeUntilDestroyed());
  private route = inject(ActivatedRoute);

  allActiveOrders: DtoOrder[] = [];
  orders: DtoOrder[] = [];
  isLoading = true;
  cancellingId: number | null = null;
  payingId: number | null = null;
  paymentMethods: PaymentProvider[] = [];
  paymentProvider = PaymentProvider.STRIPE;
  /** The order whose payment method is being chosen. */
  choosingId: number | null = null;
  private pollSub?: Subscription;

  // Pagination (client-side)
  pageNumber = 0;
  readonly pageSize = 10;
  totalPages = 0;

  ngOnInit(): void {
    this.loadOrders();
    this.changes$.subscribe(() => this.loadOrders(true));
    this.paymentService.getMethods().subscribe(methods => this.paymentMethods = methods);

    this.route.queryParams.subscribe(params => {
      const orderId = params['orderId'] ? Number(params['orderId']) : null;
      if (params['payment'] === 'success' || params['payment'] === 'pending') {
        if (params['payment'] === 'success') {
          this.toastService.showSuccess('ORDERS.paid');
        } else {
          this.toastService.showInfo('ORDERS.payPending');
        }
        if (orderId) {
          this.pollUntilPaid(orderId);
        }
      } else if (params['payment'] === 'cancel') {
        this.toastService.showError('ORDERS.payCancelled');
      }
    });
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
  }

  private pollUntilPaid(orderId: number): void {
    const MAX_ATTEMPTS = 10;
    let attempts = 0;

    this.pollSub = interval(2000).pipe(
      switchMap(() => this.orderService.getById(orderId).pipe(catchError(() => of(null)))),
      takeWhile(order => {
        attempts++;
        if (!order || order.status === OrderStatus.PAID || attempts >= MAX_ATTEMPTS) {
          return false;
        }
        return true;
      }, true)
    ).subscribe(order => {
      if (order?.status === OrderStatus.PAID) {
        this.loadOrders();
      }
    });
  }

  /** `quiet`: refreshed by a live update, so no spinner, no error message and the same page. */
  loadOrders(quiet = false): void {
    this.isLoading = !quiet;
    this.orderService.getMyOrders({ pageNumber: 0, pageSize: 1000 }).pipe(
      catchError(() => {
        if (!quiet) this.toastService.showError('ORDERS.loadError');
        this.isLoading = false;
        return quiet ? EMPTY : of(null);
      })
    ).subscribe(res => {
      const activeStatuses: OrderStatus[] = [
        OrderStatus.PENDING, OrderStatus.PAID, OrderStatus.SHIPPED,
        OrderStatus.PARTIALLY_SHIPPED, OrderStatus.PARTIALLY_DELIVERED
      ];
      this.allActiveOrders = (res?.content || []).filter(o => activeStatuses.includes(o.status));
      this.totalPages = Math.ceil(this.allActiveOrders.length / this.pageSize);
      this.pageNumber = quiet ? Math.max(0, Math.min(this.pageNumber, this.totalPages - 1)) : 0;
      this.slicePage();
      this.isLoading = false;
    });
  }

  private slicePage(): void {
    const start = this.pageNumber * this.pageSize;
    this.orders = this.allActiveOrders.slice(start, start + this.pageSize);
  }

  prevPage(): void {
    if (this.pageNumber > 0) {
      this.pageNumber--;
      this.slicePage();
    }
  }

  nextPage(): void {
    if (this.pageNumber < this.totalPages - 1) {
      this.pageNumber++;
      this.slicePage();
    }
  }

  cancelOrder(orderId: number | undefined): void {
    if (!orderId) return;
    this.cancellingId = orderId;
    this.orderService.cancel(orderId).pipe(
      catchError(err => {
        this.toastService.showError(extractErrorMessage(err, 'ORDERS.cancelError'));
        this.cancellingId = null;
        this.loadOrders(); // payment may have arrived: the backend then marks it PAID
        return of(null);
      })
    ).subscribe(res => {
      if (res !== null) {
        this.toastService.showSuccess('ORDERS.cancelled');
        this.loadOrders();
      }
      this.cancellingId = null;
    });
  }

  payNow(orderId: number | undefined): void {
    if (!orderId) return;
    if (this.paymentMethods.length > 1) {
      this.choosingId = orderId;
    } else {
      this.startPayment(orderId);
    }
  }

  confirmMethod(): void {
    const orderId = this.choosingId;
    this.choosingId = null;
    if (orderId) this.startPayment(orderId);
  }

  private startPayment(orderId: number): void {
    this.payingId = orderId;
    this.paymentService.create({ orderId, provider: this.paymentProvider }).subscribe({
      next: payment => {
        if (payment.redirectUrl) {
          this.toastService.showSuccess('ORDERS.redirecting');
          this.paymentService.openPage(payment.redirectUrl);
          return;
        }
        if (payment.status === PaymentStatus.SUCCESS) {
          this.toastService.showSuccess('ORDERS.paid');
        }
        this.payingId = null;
        this.loadOrders();
      },
      error: err => {
        this.toastService.showError(extractErrorMessage(err, 'ORDERS.payError'));
        this.payingId = null;
        this.loadOrders(); // already paid: the backend may have just marked it PAID
      }
    });
  }

  isCancellable(order: DtoOrder): boolean {
    return order.status === OrderStatus.PENDING || order.status === OrderStatus.PAID;
  }

  isPending(order: DtoOrder): boolean {
    return order.status === OrderStatus.PENDING;
  }

  getStatusClass(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING: return 'status-pending';
      case OrderStatus.PAID: return 'status-approved';
      case OrderStatus.PARTIALLY_SHIPPED: return 'status-shipped';
      case OrderStatus.SHIPPED: return 'status-shipped';
      case OrderStatus.PARTIALLY_DELIVERED: return 'status-shipped';
      case OrderStatus.DELIVERED: return 'status-delivered';
      case OrderStatus.PARTIALLY_REFUNDED: return 'status-cancelled';
      case OrderStatus.REFUNDED: return 'status-cancelled';
      case OrderStatus.CANCELLED: return 'status-cancelled';
      default: return '';
    }
  }

  getStatusIcon(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING: return '⏳';
      case OrderStatus.PAID: return '✅';
      case OrderStatus.PARTIALLY_SHIPPED: return '📦';
      case OrderStatus.SHIPPED: return '🚚';
      case OrderStatus.PARTIALLY_DELIVERED: return '📬';
      case OrderStatus.DELIVERED: return '🎉';
      case OrderStatus.PARTIALLY_REFUNDED: return '↩️';
      case OrderStatus.REFUNDED: return '↩️';
      case OrderStatus.CANCELLED: return '❌';
      default: return '•';
    }
  }

  goToPage(pageStr: string): void {
    const page = parseInt(pageStr, 10);
    if (!isNaN(page) && page > 0 && page <= this.totalPages) {
      this.pageNumber = page - 1;
      this.slicePage();
    }
  }
}
