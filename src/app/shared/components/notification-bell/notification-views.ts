import { Params } from '@angular/router';
import { AppNotification, NotificationType } from '../../models/notification';

export interface NotificationTarget {
  link: (string | number)[];
  queryParams?: Params;
}

/** How one type looks and where it leads. Its texts are NOTIFICATIONS.<type>.title and .body. */
export interface NotificationView {
  icon: string;
  target: (n: AppNotification) => NotificationTarget;
  /** A second thing to do, next to opening the target. */
  action?: { label: string; target: (n: AppNotification) => NotificationTarget };
}

const order = (n: AppNotification): NotificationTarget => ({ link: ['/individual/orders', n.orderId!] });
const refunds = (): NotificationTarget => ({ link: ['/individual/refunds'] });

export const NOTIFICATION_VIEWS: Record<NotificationType, NotificationView> = {
  NEW_ORDER: { icon: '🛍️', target: n => ({ link: ['/corporate/orders'], queryParams: { orderId: n.orderId } }) },
  ORDER_SHIPPED: { icon: '🚚', target: order },
  ORDER_DELIVERED: {
    icon: '🎉',
    target: order,
    action: { label: 'NOTIFICATIONS.review', target: n => ({ ...order(n), queryParams: { review: 1 } }) },
  },
  REFUND_APPROVED: { icon: '✅', target: refunds },
  REFUND_REJECTED: { icon: '↩️', target: refunds },
  EXTRA_PAYMENT_REFUNDED: { icon: '💳', target: order },
  FAVORITE_PRICE_DROPPED: { icon: '🏷️', target: n => ({ link: ['/individual/products', n.productId!] }) },
};
