import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../shared/models/api-response';
import { DtoStoreReview, DtoStoreReviewRequest, DtoStoreScore } from '../../shared/models/store-review';
import { environment } from '../../../environments/environment';
import { RestPageableEntity, RestPageableRequest, buildPageParams } from '../../shared/models/pageable';

@Injectable({ providedIn: 'root' })
export class StoreReviewService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.baseUrl}/store-reviews`;

  create(request: DtoStoreReviewRequest): Observable<DtoStoreReview> {
    return this.http.post<ApiResponse<DtoStoreReview>>(this.apiUrl, request)
      .pipe(map(res => res.payload as DtoStoreReview));
  }

  getByStoreId(storeId: number, request?: RestPageableRequest): Observable<RestPageableEntity<DtoStoreReview>> {
    const params = buildPageParams(request);
    return this.http.get<ApiResponse<RestPageableEntity<DtoStoreReview>>>(`${this.apiUrl}/store/${storeId}`, { params })
      .pipe(map(res => res.payload as RestPageableEntity<DtoStoreReview>));
  }

  getStoreScore(storeId: number): Observable<DtoStoreScore> {
    return this.http.get<ApiResponse<DtoStoreScore>>(`${this.apiUrl}/store/${storeId}/score`)
      .pipe(map(res => res.payload as DtoStoreScore));
  }

  getMyStoreReviews(request?: RestPageableRequest): Observable<RestPageableEntity<DtoStoreReview>> {
    const params = buildPageParams(request);
    return this.http.get<ApiResponse<RestPageableEntity<DtoStoreReview>>>(`${this.apiUrl}/my`, { params })
      .pipe(map(res => res.payload as RestPageableEntity<DtoStoreReview>));
  }
}
