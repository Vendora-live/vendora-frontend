import { BaseDto } from './base-dto';

export enum MembershipType {
  STANDARD = 'STANDARD',
  PREMIUM = 'PREMIUM',
  VIP = 'VIP'
}

export interface DtoCustomerProfile extends BaseDto {
  userId?: number;
  firstName?: string | null;
  lastName?: string | null;
  age?: number;
  city?: string;
  state?: string;
  country?: string;
  membershipType?: MembershipType;
}

export interface DtoCustomerProfileRequest {
  firstName?: string | null;
  lastName?: string | null;
  age?: number;
  city?: string;
  state?: string;
  country?: string;
}
