import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule } from '@ngx-translate/core';

import { IndProfileComponent } from './ind-profile.component';

describe('IndProfileComponent names', () => {
  let component: IndProfileComponent;
  let fixture: ComponentFixture<IndProfileComponent>;
  let http: HttpTestingController;

  const profile = {
    id: 1, firstName: 'Ada', lastName: 'Lovelace', age: 30,
    city: 'London', state: 'LDN', country: 'UK', membershipType: 'STANDARD', userId: 5
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndProfileComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(IndProfileComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/my-profile') && r.method === 'GET')
      .flush({ status: 200, payload: profile });
    // 2FA card may issue its own requests
    http.match(() => true);
    fixture.detectChanges();
  });

  it('shows the saved names in view mode', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Ada');
    expect(text).toContain('Lovelace');
  });

  it('sends firstName and lastName with the current values on save', () => {
    component.startEdit();
    component.editForm.firstName = 'Grace';
    component.editForm.lastName = 'Hopper';
    component.saveProfile();

    const req = http.expectOne(r => r.url.endsWith('/my-profile/update'));
    expect(req.request.body).toEqual({
      firstName: 'Grace', lastName: 'Hopper', age: 30, city: 'London', state: 'LDN', country: 'UK'
    });
    req.flush({ status: 200, payload: { ...profile, firstName: 'Grace', lastName: 'Hopper' } });
    fixture.detectChanges();
    expect(component.profile?.firstName).toBe('Grace');
    expect(fixture.nativeElement.textContent).toContain('Hopper');
  });
});
