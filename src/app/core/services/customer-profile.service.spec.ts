import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CustomerProfileService } from './customer-profile.service';

describe('CustomerProfileService display name', () => {
  let service: CustomerProfileService;
  let http: HttpTestingController;
  const reply = (url: string, payload: object) =>
    http.expectOne(r => r.url.endsWith(url)).flush({ status: 200, payload });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CustomerProfileService);
    http = TestBed.inject(HttpTestingController);
  });

  it('is the full name once the profile is loaded', () => {
    service.loadDisplayName();
    reply('/my-profile', { firstName: 'Işıl', lastName: 'Öz' });
    expect(service.displayName()).toBe('Işıl Öz');
  });

  it('follows a name change without a page reload', () => {
    service.updateMyProfile({ firstName: 'Ada', lastName: 'Lovelace' }).subscribe();
    reply('/my-profile/update', { firstName: 'Ada', lastName: 'Lovelace' });
    expect(service.displayName()).toBe('Ada Lovelace');
  });

  it('is empty without a name, without a profile and for the next user', () => {
    service.loadDisplayName();
    reply('/my-profile', { firstName: 'Ada', lastName: null });
    expect(service.displayName()).toBe('Ada');
    service.loadDisplayName();
    expect(service.displayName()).toBe('');
    http.expectOne(r => r.url.endsWith('/my-profile')).flush({}, { status: 400, statusText: 'Bad Request' });
    expect(service.displayName()).toBe('');
  });
});
