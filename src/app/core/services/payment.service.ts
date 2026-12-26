import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { ApiResponse } from '../../shared/models/api-response';
import { DtoPayment, DtoPaymentRequest, PaymentProvider } from '../../shared/models/payment';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.baseUrl}/payments`;

  /** Stripe always works; the others depend on the backend's settings. */
  getMethods(): Observable<PaymentProvider[]> {
    return this.http.get<ApiResponse<PaymentProvider[]>>(`${this.apiUrl}/methods`)
      .pipe(map(res => res.payload as PaymentProvider[]), catchError(() => of([PaymentProvider.STRIPE])));
  }

  create(request: DtoPaymentRequest): Observable<DtoPayment> {
    return this.http.post<ApiResponse<DtoPayment>>(`${this.apiUrl}/create`, request)
      .pipe(map(res => res.payload as DtoPayment));
  }

  /** Leaves Vendora for the provider's payment page. */
  openPage(url: string): void {
    window.location.href = url;
  }

  getByOrderId(orderId: number): Observable<DtoPayment> {
    return this.http.get<ApiResponse<DtoPayment>>(`${this.apiUrl}/order/${orderId}`)
      .pipe(map(res => res.payload as DtoPayment));
  }

  getByUserId(userId: number): Observable<DtoPayment[]> {
    return this.http.get<ApiResponse<DtoPayment[]>>(`${this.apiUrl}/user/${userId}`)
      .pipe(map(res => res.payload as DtoPayment[]));
  }

  isSuccessful(orderId: number): Observable<boolean> {
    return this.http.get<ApiResponse<boolean>>(`${this.apiUrl}/order/${orderId}/is-successful`)
      .pipe(map(res => res.payload as boolean));
  }
}
