import { BaseDto } from './base-dto';

export type CouponType = 'PERCENTAGE' | 'FIXED_AMOUNT';

export type CouponStatus = 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'LIMIT_REACHED';

export interface DtoCouponResponse extends BaseDto {
  code: string;
  type: CouponType;
  discountValue: number;
  minOrderAmount: number;
  expiryDate: string | null;
  usageLimit: number | null;
  usageCount: number;
  active: boolean;
  /** Computed by the backend: the badge shows this, not `active`. */
  status: CouponStatus;
  storeId: number;
  storeName: string;
}

export interface DtoCreateCouponRequest {
  code: string;
  type: CouponType;
  discountValue: number;
  minOrderAmount?: number;
  expiryDate?: string;
  usageLimit?: number;
}
