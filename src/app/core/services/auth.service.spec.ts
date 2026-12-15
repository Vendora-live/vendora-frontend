import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService 2FA', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const base = environment.baseUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('enable2fa posts {code} and returns recovery codes', () => {
    const codes = Array.from({ length: 10 }, (_, i) => `abcd-efg${i}`);
    let result: string[] | undefined;
    service.enable2fa('123456').subscribe(r => (result = r));
    const req = http.expectOne(`${base}/users/2fa/enable`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: '123456' });
    req.flush({ status: 200, payload: { recoveryCodes: codes } });
    expect(result).toEqual(codes);
  });

  it('regenerateRecoveryCodes posts {code} to recovery-codes', () => {
    let result: string[] | undefined;
    service.regenerateRecoveryCodes('123456').subscribe(r => (result = r));
    const req = http.expectOne(`${base}/users/2fa/recovery-codes`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: '123456' });
    req.flush({ status: 200, payload: { recoveryCodes: ['aaaa-bbbb'] } });
    expect(result).toEqual(['aaaa-bbbb']);
  });

  it('disable2fa posts {code}, not password', () => {
    service.disable2fa('abcd-efgh').subscribe();
    const req = http.expectOne(`${base}/users/2fa/disable`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: 'abcd-efgh' });
    req.flush({ status: 200 });
  });

  it('get2faStatus returns enabled and recoveryCodesLeft', () => {
    let result: any;
    service.get2faStatus().subscribe(r => (result = r));
    http.expectOne(`${base}/users/2fa/status`).flush({ status: 200, payload: { enabled: true, recoveryCodesLeft: 7 } });
    expect(result).toEqual({ enabled: true, recoveryCodesLeft: 7 });
  });

  it('verifyTotp sends the pending token when given', () => {
    service.verifyTotp('tok', 'abcd-efgh').subscribe();
    const req = http.expectOne(`${base}/auth/verify-totp`);
    expect(req.request.body).toEqual({ pendingToken: 'tok', code: 'abcd-efgh' });
    req.flush({ status: 200 });
  });

  it('verifyTotp with null token omits pendingToken (cookie flow)', () => {
    service.verifyTotp(null, '123456').subscribe();
    const req = http.expectOne(`${base}/auth/verify-totp`);
    expect(req.request.body).toEqual({ code: '123456' });
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ status: 200 });
  });
});

describe('AuthService web handoff', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('exchangeHandoff posts {code} withCredentials, syncs prefs and returns the role', () => {
    const sync = spyOn<any>(service, 'syncPreferencesFromCookie');
    let role: string | undefined;
    service.exchangeHandoff('abc').subscribe(r => (role = r));
    const req = http.expectOne(`${environment.baseUrl}/auth/web-handoff`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: 'abc' });
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ status: 200, payload: { role: 'CORPORATE' } });
    expect(role).toBe('CORPORATE');
    expect(sync).toHaveBeenCalled();
  });
});
