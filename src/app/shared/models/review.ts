import { BaseDto } from './base-dto';

export enum Sentiment {
  POSITIVE = 'POSITIVE',
  NEUTRAL = 'NEUTRAL',
  NEGATIVE = 'NEGATIVE'
}

export interface DtoReview extends BaseDto {
  productId: number;
  productName?: string;
  /** Masked by the backend, e.g. "F*** D***". */
  reviewerName?: string;
  starRating: number;
  commentText?: string;
  sentiment?: Sentiment;
}

export interface DtoReviewRequest {
  productId: number;
  starRating: number;
  commentText?: string;
}
