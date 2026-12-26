import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { OrderService } from '../../../core/services/order.service';
import { ShipmentService } from '../../../core/services/shipment.service';
import { ReviewService } from '../../../core/services/review.service';
import { ProductService } from '../../../core/services/product.service';
import { RefundService } from '../../../core/services/refund.service';
import { NotificationService } from '../../../core/services/notification.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../core/services/toast.service';
import { DtoOrder, DtoOrderItem, OrderStatus } from '../../../shared/models/order';
import { DtoShipment, ShipmentStatus } from '../../../shared/models/shipment';
import { DtoRefundResponse, RefundRequestStatus } from '../../../shared/models/refund';
import { catchError } from 'rxjs/operators';
import { EMPTY, of } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ReviewWidgetComponent } from '../../../shared/components/review-widget/review-widget.component';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { extractErrorMessage } from '../../../core/utils/error.util';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-ind-order-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ReviewWidgetComponent, TranslateModule, BreadcrumbComponent],
  templateUrl: './ind-order-detail.component.html',
  styleUrl: './ind-order-detail.component.css'
})
export class IndOrderDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private orderService = inject(OrderService);
  private shipmentService = inject(ShipmentService);
  private reviewService = inject(ReviewService);
  private refundService = inject(RefundService);
  private toastService = inject(ToastService);
  private changes$ = inject(NotificationService).changes('ORDER_SHIPPED', 'ORDER_DELIVERED', 'REFUND_APPROVED', 'REFUND_REJECTED').pipe(takeUntilDestroyed());
  private productService = inject(ProductService);
  private translate = inject(TranslateService);

  order: DtoOrder | null = null;
  isLoading = true;
  breadcrumbs: BreadcrumbItem[] = [];
  shipmentsMap: Record<number, DtoShipment | null> = {};
  productImagesMap: Record<number, string> = {};

  // Review State
  reviewedProductIds = new Set<number>();
  reviewProductId: number | null = null;
  showReviewModal = false;
  private reviewWanted = false;
  private reviewsLoaded = false;

  // Refund State
  RefundRequestStatus = RefundRequestStatus;
  refundRequestsMap: Record<number, DtoRefundResponse | null> = {};
  showRefundModal = false;
  refundItemId: number | null = null;
  refundReason = '';
  submittingRefund = false;

  ngOnInit(): void {
    // The bell can lead from one order straight to another; the component then stays the same.
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const idParam = params.get('id');
      if (idParam) {
        this.order = null;
        this.closeReviewModal();
        this.closeRefundModal();
        this.loadOrder(parseInt(idParam, 10));
        this.loadMyReviews();
        this.loadMyRefundRequests();
      } else {
        this.toastService.showError('ORDER_DETAIL.invalidId');
        this.isLoading = false;
      }
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.reviewWanted = params.has('review');
      this.openWantedReview();
    });
    this.changes$.subscribe(() => {
      if (this.order?.id) this.loadOrder(this.order.id, true);
      this.loadMyRefundRequests();
    });
  }

  /** "Review" in the bell: opens the form for the first delivered product without a review. */
  private openWantedReview(): void {
    if (!this.reviewWanted || !this.order || !this.reviewsLoaded) return;
    if (String(this.order.id) !== this.route.snapshot.paramMap.get('id')) return; // still the previous order
    this.reviewWanted = false;
    const productId = (this.order.subOrders ?? [])
      .filter(sub => sub.status === OrderStatus.DELIVERED)
      .flatMap(sub => sub.items ?? [])
      .map(item => item.productId)
      .find(id => !this.reviewedProductIds.has(id));
    if (productId) {
      this.reviewProductId = productId;
      this.showReviewModal = true;
    }
    // so a reload does not open it again, and the same button works a second time
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  loadMyReviews(): void {
    this.reviewService.getMyReviews({ pageNumber: 0, pageSize: 100 }).pipe(
      catchError(() => of(null))
    ).subscribe(res => {
      (res?.content || []).forEach(r => {
        if (r.productId) {
          this.reviewedProductIds.add(r.productId);
        }
      });
      this.reviewsLoaded = true;
      this.openWantedReview();
    });
  }

  /** `quiet`: refreshed by a live update, so no spinner and no error message. */
  loadOrder(orderId: number, quiet = false): void {
    this.isLoading = !quiet;
    this.orderService.getById(orderId).pipe(
      catchError(() => {
        if (!quiet) this.toastService.showError('ORDER_DETAIL.loadError');
        this.isLoading = false;
        return quiet ? EMPTY : of(null);
      })
    ).subscribe(order => {
      this.order = order;
      if (order) {
        this.breadcrumbs = [
          { label: this.translate.instant('IND.nav.activeOrders'), route: ['/individual/orders'] },
          { label: this.translate.instant('ORDER_DETAIL.orderNumber', { id: order.id }) }
        ];
        if (order.items) {
          this.populateImageMap(order.items);
        }
        if (order.subOrders) {
          order.subOrders.forEach(sub => {
            if (sub.id) {
              this.loadShipmentForSubOrder(sub.id);
            }
            if (sub.items) {
              this.populateImageMap(sub.items);
            }
          });
        }
      }
      this.isLoading = false;
      this.openWantedReview();
    });
  }

  private populateImageMap(items: DtoOrderItem[]): void {
    items.forEach(item => {
      if (item.productImageUrl && !this.productImagesMap[item.productId]) {
        this.productImagesMap[item.productId] = item.productImageUrl;
      }
    });
  }

  loadShipmentForSubOrder(subOrderId: number): void {
    this.shipmentsMap[subOrderId] ??= null;
    this.shipmentService.getByOrderId(subOrderId).pipe(
      catchError(() => of(null))
    ).subscribe(shipment => {
      this.shipmentsMap[subOrderId] = shipment;
    });
  }

  getStatusClass(status: OrderStatus | ShipmentStatus): string {
    switch (status) {
      case OrderStatus.PENDING: return 'status-pending';
      case OrderStatus.PAID: return 'status-approved';
      case OrderStatus.PARTIALLY_SHIPPED: return 'status-shipped';
      case OrderStatus.SHIPPED: return 'status-shipped';
      case OrderStatus.DELIVERED: return 'status-delivered';
      case OrderStatus.PARTIALLY_REFUNDED: return 'status-cancelled';
      case OrderStatus.REFUNDED: return 'status-cancelled';
      case OrderStatus.CANCELLED: return 'status-cancelled';
      case ShipmentStatus.PENDING: return 'status-pending';
      case ShipmentStatus.LABEL_CREATED: return 'status-approved';
      case ShipmentStatus.IN_TRANSIT: return 'status-shipped';
      case ShipmentStatus.OUT_FOR_DELIVERY: return 'status-shipped';
      case ShipmentStatus.DELIVERED: return 'status-delivered';
      case ShipmentStatus.RETURNED: return 'status-cancelled';
      case ShipmentStatus.CANCELLED: return 'status-cancelled';
      default: return '';
    }
  }

  isSubOrderDelivered(subOrder: DtoOrder): boolean {
    if (subOrder.status === OrderStatus.DELIVERED) return true;
    if (subOrder.id && this.shipmentsMap[subOrder.id]) {
      return this.shipmentsMap[subOrder.id]?.status === ShipmentStatus.DELIVERED;
    }
    return false;
  }

  loadMyRefundRequests(): void {
    this.refundService.getMyRequests({ pageNumber: 0, pageSize: 100 }).pipe(
      catchError(() => of(null))
    ).subscribe(res => {
      (res?.content || []).forEach(r => {
        this.refundRequestsMap[r.orderItemId] = r;
      });
    });
  }

  openReviewModal(productId: number, event: Event): void {
    event.stopPropagation();
    this.reviewProductId = productId;
    this.showReviewModal = true;
  }

  closeReviewModal(): void {
    this.showReviewModal = false;
    this.reviewProductId = null;
  }

  openRefundModal(itemId: number, event: Event): void {
    event.stopPropagation();
    this.refundItemId = itemId;
    this.refundReason = '';
    this.showRefundModal = true;
  }

  closeRefundModal(): void {
    this.showRefundModal = false;
    this.refundItemId = null;
    this.refundReason = '';
  }

  submitRefund(): void {
    if (!this.refundItemId || !this.refundReason.trim()) return;
    this.submittingRefund = true;
    this.refundService.create({ orderItemId: this.refundItemId, reason: this.refundReason }).pipe(
      catchError(err => {
        this.toastService.showError(extractErrorMessage(err, 'ORDER_DETAIL.refundError'));
        this.submittingRefund = false;
        return of(null);
      })
    ).subscribe(res => {
      if (res) {
        this.refundRequestsMap[res.orderItemId] = res;
        this.toastService.showSuccess('ORDER_DETAIL.refundSent');
        this.closeRefundModal();
      }
      this.submittingRefund = false;
    });
  }

  canRequestRefund(subOrder: DtoOrder, itemId: number): boolean {
    if (subOrder.status !== OrderStatus.DELIVERED) return false;
    if (this.refundRequestsMap[itemId] !== undefined && this.refundRequestsMap[itemId] !== null) return false;
    if (!subOrder.deliveredAt) return false;
    const deliveredAt = new Date(subOrder.deliveredAt);
    const sevenDaysLater = new Date(deliveredAt.getTime() + 7 * 24 * 60 * 60 * 1000);
    return new Date() <= sevenDaysLater;
  }

  getRefundStatusClass(status: RefundRequestStatus): string {
    switch (status) {
      case RefundRequestStatus.PENDING: return 'status-pending';
      case RefundRequestStatus.APPROVED: return 'status-approved';
      case RefundRequestStatus.REFUNDED: return 'status-delivered';
      case RefundRequestStatus.REJECTED: return 'status-cancelled';
      case RefundRequestStatus.FAILED: return 'status-cancelled';
      default: return '';
    }
  }

  getImageUrl(url: string | null | undefined): string {
    return this.productService.getImageUrl(url);
  }
}
