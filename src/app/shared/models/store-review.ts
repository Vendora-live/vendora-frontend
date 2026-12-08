import { BaseDto } from './base-dto';

export interface DtoStoreReview extends BaseDto {
  storeId: number;
  userId: number;
  /** Masked by the backend, e.g. "F*** D***". */
  reviewerName: string;
  deliveryRating: number;
  communicationRating: number;
  packagingRating: number;
  averageRating: number;
  commentText?: string;
}

export interface DtoStoreReviewRequest {
  storeId: number;
  deliveryRating: number;
  communicationRating: number;
  packagingRating: number;
  commentText?: string;
}

export interface DtoStoreScore {
  storeId: number;
  averageDeliveryRating: number;
  averageCommunicationRating: number;
  averagePackagingRating: number;
  overallRating: number;
  totalReviews: number;
}
