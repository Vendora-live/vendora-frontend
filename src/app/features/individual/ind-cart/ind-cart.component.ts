import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { CouponService } from '../../../core/services/coupon.service';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { FormsModule } from '@angular/forms';
import { OrderService } from '../../../core/services/order.service';
import { PaymentService } from '../../../core/services/payment.service';
import { AddressService } from '../../../core/services/address.service';
import { DtoAddress } from '../../../shared/models/address';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { PaymentProvider, PaymentStatus } from '../../../shared/models/payment';
import { PaymentMethodPickerComponent } from '../../../shared/components/payment-method-picker/payment-method-picker.component';
import { TranslateModule } from '@ngx-translate/core';
import { extractErrorMessage } from '../../../core/utils/error.util';

@Component({
  selector: 'app-ind-cart',
  imports: [CommonModule, RouterLink, FormsModule, TranslateModule, PaymentMethodPickerComponent],
  templateUrl: './ind-cart.component.html',
  styleUrl: './ind-cart.component.css'
})
export class IndCartComponent implements OnInit {
  cartService = inject(CartService);
  private couponService = inject(CouponService);
  productService = inject(ProductService);
  toastService = inject(ToastService);
  orderService = inject(OrderService);
  paymentService = inject(PaymentService);
  private addressService = inject(AddressService);
  private router = inject(Router);

  showClearModal = false;
  showCheckoutModal = false;

  // Address selection state
  addresses: DtoAddress[] = [];
  selectedAddressId: number | null = null;
  isLoadingAddresses = false;

  paymentMethods: PaymentProvider[] = [];
  paymentProvider = PaymentProvider.STRIPE;

  isProcessing = false;

  // Coupon state
  couponCode = '';
  isApplyingCoupon = false;

  ngOnInit(): void {
    this.cartService.refreshMyCart().subscribe();
  }

  updateQuantity(itemId: number, newQuantity: number) {
    if (newQuantity < 1) return;
    this.cartService.updateQuantity(itemId, newQuantity).subscribe();
  }

  removeItem(itemId: number) {
    this.cartService.removeItem(itemId).subscribe();
  }

  confirmClearCart() {
    this.showClearModal = true;
  }

  cancelClearCart() {
    this.showClearModal = false;
  }

  executeClearCart() {
    this.cartService.clearCart().subscribe({
      next: () => {
        this.showClearModal = false;
        this.toastService.showInfo('CART.cleared');
      }
    });
  }

  openCheckoutModal() {
    this.showCheckoutModal = true;
    this.loadAddresses();
    this.paymentService.getMethods().subscribe(methods => this.paymentMethods = methods);
  }

  loadAddresses() {
    this.isLoadingAddresses = true;
    this.addressService.findMyAddresses({ pageNumber: 0, pageSize: 100 }).pipe(
      catchError(() => {
        this.toastService.showError('CART.addressError');
        this.isLoadingAddresses = false;
        return of(null);
      })
    ).subscribe(res => {
      this.addresses = res?.content || [];
      // Auto-select the first address if available
      if (this.addresses.length > 0) {
        this.selectedAddressId = this.addresses[0].id!;
      }
      this.isLoadingAddresses = false;
    });
  }

  cancelCheckout() {
    this.showCheckoutModal = false;
    this.selectedAddressId = null;
  }

  proceedToPayment() {
    if (this.addresses.length === 0) {
      this.toastService.showError('CART.needAddress');
      return;
    }

    if (!this.selectedAddressId) {
      this.toastService.showError('CART.pickAddress');
      return;
    }

    const selectedAddr = this.addresses.find(a => a.id === this.selectedAddressId);
    if (!selectedAddr) return;

    this.isProcessing = true;

    // 1. Create the order
    this.orderService.create({
      addressId: this.selectedAddressId
    }).pipe(
      catchError(err => {
        this.toastService.showError(extractErrorMessage(err, 'CART.orderError'));
        this.isProcessing = false;
        return of(null);
      })
    ).subscribe(createdOrder => {
      if (createdOrder && createdOrder.id) {
        // 2. Initiate Payment
        this.paymentService.create({
          orderId: createdOrder.id,
          provider: this.paymentProvider
        }).subscribe({
          next: payment => {
            if (payment.redirectUrl) {
              this.toastService.showSuccess('CART.redirecting');
              this.paymentService.openPage(payment.redirectUrl);
              return;
            }
            if (payment.status === PaymentStatus.SUCCESS) {
              this.toastService.showSuccess('ORDERS.paid');
            }
            this.goToOrders();
          },
          error: err => {
            this.toastService.showError(extractErrorMessage(err, 'CART.paymentError'));
            this.goToOrders();
          }
        });
      }
    });
  }

  /** The order exists and the cart is empty now, so paying continues on the orders page. */
  private goToOrders(): void {
    this.cartService.refreshMyCart().subscribe();
    this.router.navigate(['/individual/orders']);
  }

  applyCoupon(): void {
    if (!this.couponCode.trim() || this.isApplyingCoupon) return;
    this.isApplyingCoupon = true;
    this.couponService.applyCoupon(this.couponCode.trim()).pipe(
      catchError(err => {
        this.toastService.showError(extractErrorMessage(err, 'CART.couponError'));
        this.isApplyingCoupon = false;
        return of(null);
      })
    ).subscribe(cart => {
      if (cart) {
        this.cartService.updateLocalCart(cart);
        this.couponCode = '';
        this.toastService.showSuccess('CART.couponOk');
      }
      this.isApplyingCoupon = false;
    });
  }

  removeCoupon(): void {
    this.couponService.removeCoupon().pipe(
      catchError(() => {
        this.toastService.showError('CART.couponRemoveError');
        return of(null);
      })
    ).subscribe(cart => {
      if (cart) {
        this.cartService.updateLocalCart(cart);
        this.toastService.showSuccess('CART.couponRemoved');
      }
    });
  }

  getImageUrl(url: string | null | undefined): string {
    return this.productService.getImageUrl(url);
  }
}
