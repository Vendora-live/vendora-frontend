import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { HandoffComponent } from './handoff.component';
import { AuthService } from '../../../core/services/auth.service';

describe('HandoffComponent', () => {
  let fixture: ComponentFixture<HandoffComponent>;
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  function setup(query: Record<string, string>) {
    auth = jasmine.createSpyObj('AuthService', ['exchangeHandoff']);
    TestBed.configureTestingModule({
      imports: [HandoffComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (k: string) => query[k] ?? null } } } },
      ],
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    fixture = TestBed.createComponent(HandoffComponent);
  }

  [
    ['INDIVIDUAL', '/individual/products'],
    ['CORPORATE', '/corporate/dashboard'],
    ['ADMIN', '/admin/dashboard'],
  ].forEach(([role, url]) =>
    it(`valid code exchanges and navigates ${role} to ${url}`, () => {
      setup({ code: 'abc' });
      auth.exchangeHandoff.and.returnValue(of(role));
      fixture.detectChanges();
      expect(auth.exchangeHandoff).toHaveBeenCalledOnceWith('abc');
      expect(router.navigate).toHaveBeenCalledWith([url]);
    }));

  it('removes the code from the address bar with replaceUrl', () => {
    setup({ code: 'abc' });
    auth.exchangeHandoff.and.returnValue(of('INDIVIDUAL'));
    fixture.detectChanges();
    expect(router.navigate).toHaveBeenCalledWith([], { queryParams: {}, replaceUrl: true });
  });

  it('invalid code shows the expired message and goes to /login after 3s', fakeAsync(() => {
    setup({ code: 'bad' });
    auth.exchangeHandoff.and.returnValue(throwError(() => ({ status: 400 })));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AUTH.handoff.expired');
    expect(router.navigate).not.toHaveBeenCalledWith(['/login']);
    tick(3000);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  }));

  it('no code goes to /login without a request', () => {
    setup({});
    fixture.detectChanges();
    expect(auth.exchangeHandoff).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
