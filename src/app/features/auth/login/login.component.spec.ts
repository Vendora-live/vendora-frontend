import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { AuthService } from '../../../core/services/auth.service';
import { rememberPage } from '../../../core/utils/return-to.util';
import { of } from 'rxjs';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('after signing in', () => {
    let opened: jasmine.Spy;
    let auth: AuthService;

    beforeEach(() => {
      sessionStorage.clear();
      auth = TestBed.inject(AuthService);
      spyOn(auth, 'getRole').and.returnValue('INDIVIDUAL');
      opened = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
      component.loginForm.setValue({ email: 'a@b.co', password: 'secret1' });
    });

    it('opens the page the user wanted', () => {
      spyOn(auth, 'login').and.returnValue(of({ requiresTwoFactor: false, pendingToken: null }));
      rememberPage('/individual/orders/12');

      component.onLogin();

      expect(opened).toHaveBeenCalledOnceWith('/individual/orders/12');
    });

    it('opens it after the second step too', () => {
      spyOn(auth, 'login').and.returnValue(of({ requiresTwoFactor: true, pendingToken: 'p' }));
      spyOn(auth, 'verifyTotp').and.returnValue(of(undefined));
      rememberPage('/individual/orders/12');

      component.onLogin();
      expect(opened).not.toHaveBeenCalled();
      component.totpForm.setValue({ code: '123456' });
      component.onVerifyTotp();

      expect(opened).toHaveBeenCalledOnceWith('/individual/orders/12');
    });
  });
});
