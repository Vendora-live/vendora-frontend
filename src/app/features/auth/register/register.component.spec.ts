import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  const fill = (overrides: Record<string, unknown> = {}) =>
    component.registerForm.patchValue({
      email: 'a@b.com', firstName: 'Ada', lastName: 'Lovelace',
      password: 'secret1', confirmPassword: 'secret1', ...overrides
    });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sends firstName and lastName right after email in the request body', () => {
    fill();
    component.onRegister();
    const req = http.expectOne(r => r.url.endsWith('/register'));
    expect(req.request.body.firstName).toBe('Ada');
    expect(req.request.body.lastName).toBe('Lovelace');
    expect(Object.keys(req.request.body).slice(0, 3)).toEqual(['email', 'firstName', 'lastName']);
  });

  it('blocks submit and shows a field error when first name is empty', () => {
    fill({ firstName: '' });
    component.registerForm.get('firstName')!.markAsTouched();
    fixture.detectChanges();

    const submit = fixture.nativeElement.querySelector('button[type=submit]') as HTMLButtonElement;
    expect(submit.disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('#firstName-error')).not.toBeNull();
    component.onRegister();
    http.expectNone(r => r.url.endsWith('/register'));
  });

  it('rejects names longer than 50 characters', () => {
    fill({ lastName: 'x'.repeat(51) });
    expect(component.registerForm.get('lastName')!.errors?.['maxlength']).toBeTruthy();
  });

  it('keeps the submit button usable after a password mismatch', () => {
    fill({ confirmPassword: 'different1' });
    component.onRegister();
    http.expectNone(r => r.url.endsWith('/register'));
    expect(component.errorMessage).toBe('AUTH.register.passwordMismatch');

    fill();
    fixture.detectChanges();
    const submit = fixture.nativeElement.querySelector('button[type=submit]') as HTMLButtonElement;
    expect(submit.disabled).toBeFalse();
  });
});
