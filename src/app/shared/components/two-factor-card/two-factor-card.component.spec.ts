import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TwoFactorCardComponent } from './two-factor-card.component';
import { AuthService } from '../../../core/services/auth.service';

const CODES = Array.from({ length: 10 }, (_, i) => `abcd-efg${i}`);

describe('TwoFactorCardComponent', () => {
  let fixture: ComponentFixture<TwoFactorCardComponent>;
  let cmp: TwoFactorCardComponent;
  let auth: jasmine.SpyObj<AuthService>;
  const el = () => fixture.nativeElement as HTMLElement;

  function create(enabled: boolean, left = 10) {
    auth = jasmine.createSpyObj('AuthService', ['get2faStatus', 'setup2fa', 'enable2fa', 'regenerateRecoveryCodes', 'disable2fa']);
    auth.get2faStatus.and.returnValue(of({ enabled, recoveryCodesLeft: left }));
    auth.setup2fa.and.returnValue(of({ qrImageUrl: 'data:image/png;base64,AAA', secret: 'SECRET123' }));
    TestBed.configureTestingModule({
      imports: [TwoFactorCardComponent, TranslateModule.forRoot()],
      providers: [{ provide: AuthService, useValue: auth }],
    });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('en', { TWO_FACTOR: { codesLeft: 'Recovery codes left: {{count}}' } });
    t.use('en');
    fixture = TestBed.createComponent(TwoFactorCardComponent);
    cmp = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('off: setup flow shows recovery codes once after enable and hides them on close', () => {
    create(false);
    auth.enable2fa.and.returnValue(of(CODES));
    cmp.startSetup();
    fixture.detectChanges();
    expect(el().textContent).toContain('SECRET123');
    cmp.code = '123456';
    cmp.confirmEnable();
    fixture.detectChanges();
    expect(auth.enable2fa).toHaveBeenCalledWith('123456');
    expect(el().textContent).toContain('abcd-efg0');
    expect(el().textContent).toContain('abcd-efg9');
    cmp.closeCodes();
    fixture.detectChanges();
    expect(el().textContent).not.toContain('abcd-efg0');
    expect(cmp.recoveryCodes).toEqual([]);
    expect(cmp.enabled).toBeTrue();
  });

  it('on: shows recoveryCodesLeft', () => {
    create(true, 7);
    expect(el().textContent).toContain('Recovery codes left: 7');
  });

  it('on: regenerate sends the code and shows the new codes', () => {
    create(true);
    auth.regenerateRecoveryCodes.and.returnValue(of(CODES));
    cmp.openAction('regenerate');
    cmp.code = '654321';
    cmp.confirmAction();
    fixture.detectChanges();
    expect(auth.regenerateRecoveryCodes).toHaveBeenCalledWith('654321');
    expect(el().textContent).toContain('abcd-efg3');
  });

  it('on: disable sends the code (TOTP or recovery) and turns the card off', () => {
    create(true);
    auth.disable2fa.and.returnValue(of(undefined));
    cmp.openAction('disable');
    cmp.code = 'abcd-efgh';
    cmp.confirmAction();
    expect(auth.disable2fa).toHaveBeenCalledWith('abcd-efgh');
    expect(cmp.enabled).toBeFalse();
  });

  it('shows the backend error message inline and keeps state', () => {
    create(true);
    auth.disable2fa.and.returnValue(throwError(() => new Error('Invalid verification code')));
    cmp.openAction('disable');
    cmp.code = '000000';
    cmp.confirmAction();
    fixture.detectChanges();
    expect(el().textContent).toContain('Invalid verification code');
    expect(cmp.enabled).toBeTrue();
  });

  it('status unknown: shows no on/off state or setup button, and retry reloads', () => {
    create(false);
    auth.get2faStatus.and.returnValue(throwError(() => new Error('offline')));
    cmp.loadStatus();
    fixture.detectChanges();
    expect(el().querySelector('.tf-badge')).toBeNull();
    expect(el().textContent).not.toContain('TWO_FACTOR.turnOn');
    expect(el().querySelector('[role=alert]')?.textContent).toContain('TWO_FACTOR.statusError');

    auth.get2faStatus.and.returnValue(of({ enabled: true, recoveryCodesLeft: 3 }));
    (el().querySelector('.tf-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('.tf-badge.enabled')).not.toBeNull();
    expect(el().querySelector('[role=alert]')).toBeNull();
  });
});
