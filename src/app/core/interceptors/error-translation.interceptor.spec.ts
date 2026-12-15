import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { ErrorTranslationInterceptor } from './error-translation.interceptor';
import { extractErrorMessage } from '../utils/error.util';

describe('ErrorTranslationInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: ErrorTranslationInterceptor, multi: true },
      ],
    });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('tr', { ERRORS: { COUPON_EXPIRED: 'Kuponun süresi dolmuş.', VALIDATION_ERROR: 'Bilgileri kontrol et.' } });
    t.use('tr');
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  function messageFor(exception: unknown): unknown {
    let result: unknown;
    http.get('/x').subscribe({ error: e => result = extractErrorMessage(e, 'fallback') });
    ctrl.expectOne('/x').flush({ status: 400, exception }, { status: 400, statusText: 'Bad Request' });
    return result;
  }

  it('replaces the English message with the translated errorKey', () => {
    expect(messageFor({ message: 'This coupon has expired.', errorKey: 'COUPON_EXPIRED' })).toBe('Kuponun süresi dolmuş.');
  });

  it('gives field validation errors (an object) a readable text', () => {
    expect(messageFor({ message: { email: ['invalid'] }, errorKey: 'VALIDATION_ERROR' })).toBe('Bilgileri kontrol et.');
  });

  it('keeps the backend message when the key has no translation', () => {
    expect(messageFor({ message: 'Something new', errorKey: 'NEW_KEY' })).toBe('Something new');
  });

  it('leaves errors without a body alone', () => {
    let status = -1;
    http.get('/y').subscribe({ error: e => status = e.status });
    ctrl.expectOne('/y').error(new ProgressEvent('error'));
    expect(status).toBe(0);
  });
});
