import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { ApiResponse } from '../../shared/models/api-response';
import { DtoCustomerProfile, DtoCustomerProfileRequest } from '../../shared/models/customer-profile';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CustomerProfileService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.baseUrl}/customer-profiles`;

  /** Signed-in user's full name for the headers; '' = show the e-mail name instead. */
  readonly displayName = signal('');

  /** Called by each panel layout, so a new user never sees the previous one's name. */
  loadDisplayName(): void {
    this.displayName.set('');
    this.getMyProfile().subscribe({ error: () => { /* no profile row yet */ } });
  }

  private showName = (p: DtoCustomerProfile) =>
    this.displayName.set([p.firstName, p.lastName].filter(n => n?.trim()).join(' '));

  getMyProfile(): Observable<DtoCustomerProfile> {
    return this.http.get<ApiResponse<DtoCustomerProfile>>(`${this.apiUrl}/my-profile`)
      .pipe(map(res => res.payload as DtoCustomerProfile), tap(this.showName));
  }

  updateMyProfile(request: DtoCustomerProfileRequest): Observable<DtoCustomerProfile> {
    return this.http.put<ApiResponse<DtoCustomerProfile>>(`${this.apiUrl}/my-profile/update`, request)
      .pipe(map(res => res.payload as DtoCustomerProfile), tap(this.showName));
  }

  upgradeMembership(newType: string): Observable<DtoCustomerProfile> {
    return this.http.put<ApiResponse<DtoCustomerProfile>>(`${this.apiUrl}/my-profile/upgrade-membership`, { membershipType: newType })
      .pipe(map(res => res.payload as DtoCustomerProfile));
  }
}
