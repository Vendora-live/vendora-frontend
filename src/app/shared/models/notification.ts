export type NotificationType =
  | 'NEW_ORDER'
  | 'ORDER_SHIPPED'
  | 'ORDER_DELIVERED'
  | 'REFUND_APPROVED'
  | 'REFUND_REJECTED'
  | 'EXTRA_PAYMENT_REFUNDED'
  | 'FAVORITE_PRICE_DROPPED';

export interface AppNotification {
  id: number;
  type: NotificationType;
  /** The seller's sub-order for NEW_ORDER, otherwise the buyer's order number. */
  orderId: number | null;
  refundId: number | null;
  productId: number | null;
  data: {
    amount?: number;
    productName?: string;
    imageUrl?: string | null;
    oldPrice?: number;
    newPrice?: number;
  } | null;
  createdAt: string;
  readAt: string | null;
}
