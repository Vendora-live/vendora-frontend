import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { OrderService } from '../../../core/services/order.service';
import { StoreService } from '../../../core/services/store.service';
import { ShipmentService } from '../../../core/services/shipment.service';
import { NotificationService } from '../../../core/services/notification.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../core/services/toast.service';
import { DtoOrder, OrderStatus } from '../../../shared/models/order';
import { Store } from '../../../shared/models/store';
import { catchError } from 'rxjs/operators';
import { EMPTY, of } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { extractErrorMessage } from '../../../core/utils/error.util';

@Component({
  selector: 'app-corp-orders',
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './corp-orders.component.html',
  styleUrl: './corp-orders.component.css'
})
export class CorpOrdersComponent implements OnInit {
  private orderService = inject(OrderService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private storeService = inject(StoreService);
  private shipmentService = inject(ShipmentService);
  private toastService = inject(ToastService);
  private changes$ = inject(NotificationService).changes('NEW_ORDER').pipe(takeUntilDestroyed());

  OrderStatus = OrderStatus;

  selectedStoreId: number | null = null;
  orders: DtoOrder[] = [];
  isLoading = false;
  expandedOrderId: number | null = null;

  // Pagination
  pageNumber = 0;
  pageSize = 20;
  totalPages = 0;

  // Shipment Modal State
  showShipmentModal = false;
  isInitializingShipment = false;
  selectedOrderForShipment: DtoOrder | null = null;
  shipmentFormData = {
    warehouse: '',
    mode: 'Standard'
  };

  ngOnInit(): void {
    this.changes$.subscribe(() => this.loadOrders(true));
    // opened from the bell: unfold that order
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (params.has('orderId')) this.expandedOrderId = Number(params.get('orderId'));
    });
    this.storeService.getMyStores({ pageNumber: 0, pageSize: 10 }).subscribe({
      next: (res) => {
        const stores = res?.content || [];
        if (stores.length > 0 && stores[0].id) {
          this.selectedStoreId = stores[0].id;
          this.loadOrders();
        }
      }
    });
  }

  /** `quiet`: refreshed by a live update, so no spinner and no error message. */
  loadOrders(quiet = false): void {
    if (!this.selectedStoreId) return;
    this.isLoading = !quiet;
    this.orderService.getStoreOrders(this.selectedStoreId, { pageNumber: this.pageNumber, pageSize: this.pageSize }).pipe(
      catchError(() => {
        if (!quiet) this.toastService.showError('CORP_ORDERS.loadError');
        this.isLoading = false;
        return quiet ? EMPTY : of(null);
      })
    ).subscribe(res => {
      this.orders = res?.content || [];
      this.totalPages = Math.ceil((res?.totalElement || 0) / this.pageSize);
      this.isLoading = false;
    });
  }

  prevPage(): void { if (this.pageNumber > 0) { this.pageNumber--; this.loadOrders(); } }
  nextPage(): void { if (this.pageNumber < this.totalPages - 1) { this.pageNumber++; this.loadOrders(); } }

  toggleExpand(orderId: number | undefined): void {
    if (!orderId) return;
    this.expandedOrderId = this.expandedOrderId === orderId ? null : orderId;
  }

  openShipmentModal(order: DtoOrder, event: Event): void {
    event.stopPropagation();
    this.selectedOrderForShipment = order;
    this.shipmentFormData = { warehouse: '', mode: 'Standard' };
    this.showShipmentModal = true;
  }

  closeShipmentModal(): void {
    this.showShipmentModal = false;
    this.selectedOrderForShipment = null;
  }

  submitShipment(): void {
    if (!this.selectedOrderForShipment?.id) return;
    
    this.isInitializingShipment = true;
    const request = {
      childOrderId: this.selectedOrderForShipment.id,
      warehouse: this.shipmentFormData.warehouse,
      mode: this.shipmentFormData.mode
    };

    this.shipmentService.initialize(request).pipe(
      catchError(err => {
        this.toastService.showError(extractErrorMessage(err, 'CORP_ORDERS.shipmentError'));
        this.isInitializingShipment = false;
        return of(null);
      })
    ).subscribe(shipment => {
      if (shipment) {
        this.toastService.showSuccess('CORP_ORDERS.shipmentCreated');
        this.closeShipmentModal();
        this.loadOrders();
      }
      this.isInitializingShipment = false;
    });
  }

  getStatusClass(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING:   return 'status-pending';
      case OrderStatus.PAID:  return 'status-approved';
      case OrderStatus.PARTIALLY_SHIPPED:   return 'status-shipped';
      case OrderStatus.SHIPPED:   return 'status-shipped';
      case OrderStatus.DELIVERED: return 'status-delivered';
      case OrderStatus.CANCELLED: return 'status-cancelled';
      default: return '';
    }
  }

  getStatusIcon(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING:   return '⏳';
      case OrderStatus.PAID:  return '✅';
      case OrderStatus.PARTIALLY_SHIPPED:   return '📦';
      case OrderStatus.SHIPPED:   return '🚚';
      case OrderStatus.DELIVERED: return '🎉';
      case OrderStatus.CANCELLED: return '❌';
      default: return '•';
    }
  }

  goToPage(pageStr: string): void {
    const page = parseInt(pageStr, 10);
    if (!isNaN(page) && page > 0 && page <= this.totalPages) {
      this.pageNumber = page - 1;
      this.loadOrders();
    }
  }
}
