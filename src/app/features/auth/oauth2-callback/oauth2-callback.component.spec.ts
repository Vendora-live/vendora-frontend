import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { OAuth2CallbackComponent } from './oauth2-callback.component';
import { AuthService } from '../../../core/services/auth.service';
import { rememberPage } from '../../../core/utils/return-to.util';

describe('OAuth2CallbackComponent', () => {
  let fixture: ComponentFixture<OAuth2CallbackComponent>;
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(() => sessionStorage.clear());

  function setup(query: Record<string, string>) {
    auth = jasmine.createSpyObj('AuthService', ['applyOAuth2Login', 'getRole', 'verifyTotp']);
    TestBed.configureTestingModule({
      imports: [OAuth2CallbackComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (k: string) => query[k] ?? null } } } },
      ],
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl');
    fixture = TestBed.createComponent(OAuth2CallbackComponent);
    fixture.detectChanges();
  }

  async function submit(code: string) {
    await fixture.whenStable(); // ngModel registers its control asynchronously
    const el: HTMLElement = fixture.nativeElement;
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = code;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('twoFactor=required renders the code form', () => {
    setup({ twoFactor: 'required' });
    expect(fixture.nativeElement.querySelector('form input')).toBeTruthy();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('submits verifyTotp(null, code) and navigates by role', async () => {
    setup({ twoFactor: 'required' });
    auth.verifyTotp.and.returnValue(of(undefined));
    auth.getRole.and.returnValue('CORPORATE');
    await submit('abcd-efgh');
    expect(auth.verifyTotp).toHaveBeenCalledWith(null, 'abcd-efgh');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/corporate/dashboard');
  });

  it('shows error inline and stays on the form when the code is wrong', async () => {
    setup({ twoFactor: 'required' });
    auth.verifyTotp.and.returnValue(throwError(() => new Error('Invalid code')));
    await submit('123456');
    expect(fixture.nativeElement.textContent).toContain('Invalid code');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('loginSuccess=true still navigates by role', () => {
    setup({ loginSuccess: 'true' });
    auth.getRole.and.returnValue('ADMIN');
    fixture.componentInstance.ngOnInit();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/dashboard');
  });

  it('opens the page the user wanted before going to Google', () => {
    rememberPage('/individual/orders/12');
    setup({ twoFactor: 'required' });
    auth.getRole.and.returnValue('INDIVIDUAL');
    auth.verifyTotp.and.returnValue(of(undefined));
    fixture.componentInstance.code = '123456';
    fixture.componentInstance.onVerifyTotp();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/individual/orders/12');
  });
});
