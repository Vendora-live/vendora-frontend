import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
import { AuthInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { pageAfterSignIn } from '../utils/return-to.util';

@Component({ template: '' })
class PageComponent {}

describe('AuthInterceptor', () => {
  it('remembers the open page when the session has expired', async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', component: PageComponent }]),
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => true, clearStorage: () => {}, refreshToken: () => throwError(() => new Error('expired')) },
        },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/individual/orders/12?review=1');

    TestBed.inject(HttpClient).get('/api/orders/12').subscribe({ error: () => {} });
    TestBed.inject(HttpTestingController).expectOne('/api/orders/12').flush({}, { status: 401, statusText: 'Unauthorized' });
    await new Promise(resolve => setTimeout(resolve));

    expect(router.url).toBe('/login');
    expect(pageAfterSignIn('INDIVIDUAL')).toBe('/individual/orders/12?review=1');
  });
});
