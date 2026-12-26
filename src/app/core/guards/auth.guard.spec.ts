import { TestBed } from '@angular/core/testing';
import { Router, RouterStateSnapshot, UrlTree, convertToParamMap, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { pageAfterSignIn } from '../utils/return-to.util';

describe('authGuard', () => {
  let signedIn: boolean;

  beforeEach(() => {
    signedIn = false;
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: () => signedIn } }],
    });
  });

  function run(query: Record<string, string>): string | boolean {
    const route = { queryParamMap: convertToParamMap(query) } as any;
    const result = TestBed.runInInjectionContext(() => authGuard(route, { url: '/individual/orders/12?review=1' } as RouterStateSnapshot));
    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result as boolean;
  }

  it('lets a signed-in user in', () => {
    signedIn = true;
    expect(run({ payment: 'success' })).toBe(true);
  });

  it('sends a guest to the login page', () => {
    expect(run({})).toBe('/login');
  });

  it('remembers the page a guest wanted (mail links)', () => {
    run({});
    expect(pageAfterSignIn('INDIVIDUAL')).toBe('/individual/orders/12?review=1');
  });

  it('shows the payment return page to a guest coming from a payment page (mobile app)', () => {
    expect(run({ payment: 'success', orderId: '5' })).toBe('/payment-return');
  });
});
