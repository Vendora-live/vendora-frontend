import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { NameCardComponent } from './name-card.component';
import { CustomerProfileService } from '../../../core/services/customer-profile.service';

describe('NameCardComponent', () => {
  let fixture: ComponentFixture<NameCardComponent>;
  let cmp: NameCardComponent;
  let profiles: jasmine.SpyObj<CustomerProfileService>;
  const inputs = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('input'));

  async function create(profile$ = of({ firstName: 'Ada', lastName: 'Lovelace' } as any)) {
    profiles = jasmine.createSpyObj('CustomerProfileService', ['getMyProfile', 'updateMyProfile']);
    profiles.getMyProfile.and.returnValue(profile$);
    profiles.updateMyProfile.and.returnValue(of({ firstName: 'Grace', lastName: 'Hopper' } as any));
    TestBed.configureTestingModule({
      imports: [NameCardComponent, TranslateModule.forRoot()],
      providers: [{ provide: CustomerProfileService, useValue: profiles }],
    });
    fixture = TestBed.createComponent(NameCardComponent);
    cmp = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('prefills the current names', async () => {
    await create();
    expect(inputs().map(i => i.value)).toEqual(['Ada', 'Lovelace']);
  });

  it('sends only the trimmed names, so other profile fields stay as they are', async () => {
    await create();
    cmp.firstName = ' Grace ';
    cmp.lastName = 'Hopper';
    cmp.save();
    expect(profiles.updateMyProfile).toHaveBeenCalledOnceWith({ firstName: 'Grace', lastName: 'Hopper' });
    expect(cmp.saving).toBeFalse();
  });

  it('does not submit a blank name', async () => {
    await create();
    cmp.firstName = '  ';
    cmp.save();
    expect(profiles.updateMyProfile).not.toHaveBeenCalled();
  });

  it('works for a seller who has no profile yet', async () => {
    await create(throwError(() => new HttpErrorResponse({ status: 400 })));
    expect(inputs().map(i => i.value)).toEqual(['', '']);
    cmp.firstName = 'Grace';
    cmp.lastName = 'Hopper';
    cmp.save();
    expect(profiles.updateMyProfile).toHaveBeenCalled();
  });

  it('shows the backend error when saving fails', async () => {
    await create();
    profiles.updateMyProfile.and.returnValue(throwError(() =>
      new HttpErrorResponse({ status: 400, error: { exception: { message: 'Nope' } } })));
    cmp.save();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role=alert]')?.textContent).toContain('Nope');
  });
});
