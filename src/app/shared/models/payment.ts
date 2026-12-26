export enum PaymentMethod {
  CREDIT_CARD = 'CREDIT_CARD'
}

export enum PaymentProvider {
  STRIPE = 'STRIPE',
  IYZICO = 'IYZICO'
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
  REFUNDED = 'REFUNDED'
}

export interface DtoPaymentRequest {
  orderId: number;
  provider?: PaymentProvider;
  paymentMethod?: PaymentMethod;
}

export interface DtoPayment {
  id?: number;
  orderId: number;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionKey: string;
  errorMessage?: string;
  provider?: PaymentProvider;
  /** The page to pay on. Empty when a coupon made the order free: it is paid already. */
  redirectUrl?: string;
}
