import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CustomerProfileService } from '../../../core/services/customer-profile.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { DtoCustomerProfile, DtoCustomerProfileRequest, MembershipType } from '../../../shared/models/customer-profile';
import { DtoTwoFactorSetupResponse } from '../../../shared/models/auth-response';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-ind-profile',
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './ind-profile.component.html',
  styleUrl: './ind-profile.component.css'
})
export class IndProfileComponent implements OnInit {
  private profileService = inject(CustomerProfileService);
  private toastService = inject(ToastService);
  private authService = inject(AuthService);
  private translateService = inject(TranslateService);

  MembershipType = MembershipType;

  profile: DtoCustomerProfile | null = null;
  isLoading = true;
  isEditing = false;
  isSaving = false;
  isUpgrading = false;

  editForm: DtoCustomerProfileRequest = {};

  // 2FA state
  twoFactorEnabled = false;
  showSetupModal = false;
  showDisableModal = false;
  setupData: DtoTwoFactorSetupResponse | null = null;
  setupStep: 'qr' | 'verify' = 'qr';
  totpCode = '';
  disablePassword = '';
  is2faLoading = false;
  twoFactorError: string | null = null;

  ngOnInit(): void {
    this.loadProfile();
    this.load2faStatus();
  }

  load2faStatus(): void {
    this.authService.get2faStatus().pipe(
      catchError(() => of(null))
    ).subscribe(status => {
      if (status) this.twoFactorEnabled = status.enabled;
    });
  }

  openSetupModal(): void {
    this.is2faLoading = true;
    this.twoFactorError = null;
    this.authService.setup2fa().pipe(
      catchError(err => {
        this.is2faLoading = false;
        this.twoFactorError = err.message || 'Setup failed';
        return of(null);
      })
    ).subscribe(data => {
      this.is2faLoading = false;
      if (data) {
        this.setupData = data;
        this.setupStep = 'qr';
        this.totpCode = '';
        this.showSetupModal = true;
      }
    });
  }

  closeSetupModal(): void {
    this.showSetupModal = false;
    this.setupData = null;
    this.totpCode = '';
    this.twoFactorError = null;
  }

  confirmEnable(): void {
    if (!this.totpCode || this.totpCode.length !== 6) return;
    this.is2faLoading = true;
    this.twoFactorError = null;
    this.authService.enable2fa(this.totpCode).pipe(
      catchError(err => {
        this.is2faLoading = false;
        this.twoFactorError = err.message || 'Invalid code';
        this.totpCode = '';
        return of(null);
      })
    ).subscribe(result => {
      this.is2faLoading = false;
      if (result !== null) {
        this.twoFactorEnabled = true;
        this.closeSetupModal();
        this.toastService.showSuccess(this.translateService.instant('PROFILE.twoFactor.enabledSuccess'));
      }
    });
  }

  openDisableModal(): void {
    this.disablePassword = '';
    this.twoFactorError = null;
    this.showDisableModal = true;
  }

  closeDisableModal(): void {
    this.showDisableModal = false;
    this.disablePassword = '';
    this.twoFactorError = null;
  }

  confirmDisable(): void {
    if (!this.disablePassword) return;
    this.is2faLoading = true;
    this.twoFactorError = null;
    this.authService.disable2fa(this.disablePassword).pipe(
      catchError(err => {
        this.is2faLoading = false;
        this.twoFactorError = err.message || 'Incorrect password';
        this.disablePassword = '';
        return of(null);
      })
    ).subscribe(result => {
      this.is2faLoading = false;
      if (result !== null) {
        this.twoFactorEnabled = false;
        this.closeDisableModal();
        this.toastService.showSuccess(this.translateService.instant('PROFILE.twoFactor.disabledSuccess'));
      }
    });
  }

  loadProfile(): void {
    this.isLoading = true;
    this.profileService.getMyProfile().pipe(
      catchError(() => {
        this.isLoading = false;
        return of(null);
      })
    ).subscribe(profile => {
      this.profile = profile;
      this.isLoading = false;
    });
  }

  startEdit(): void {
    this.editForm = {
      age: this.profile?.age,
      city: this.profile?.city,
      state: this.profile?.state,
      country: this.profile?.country
    };
    this.isEditing = true;
  }

  cancelEdit(): void {
    this.isEditing = false;
  }

  saveProfile(): void {
    this.isSaving = true;
    this.profileService.updateMyProfile(this.editForm).pipe(
      catchError(err => {
        this.toastService.showError('Failed to update profile. ' + (err.error?.exception?.message || ''));
        this.isSaving = false;
        return of(null);
      })
    ).subscribe(updated => {
      if (updated) {
        this.profile = updated;
        this.toastService.showSuccess('Profile updated successfully.');
        this.isEditing = false;
      }
      this.isSaving = false;
    });
  }

  showUpgradeModal = false;

  openUpgradeModal(): void {
    this.showUpgradeModal = true;
  }

  closeUpgradeModal(): void {
    this.showUpgradeModal = false;
  }

  upgradeMembership(newType: MembershipType): void {
    this.isUpgrading = true;
    this.profileService.upgradeMembership(newType).pipe(
      catchError(err => {
        this.toastService.showError('Upgrade failed. ' + (err.error?.exception?.message || ''));
        this.isUpgrading = false;
        return of(null);
      })
    ).subscribe(updated => {
      if (updated) {
        this.profile = updated;
        this.toastService.showSuccess('Membership upgraded to ' + updated.membershipType + '!');
        this.closeUpgradeModal();
      }
      this.isUpgrading = false;
    });
  }

  getMembershipClass(type: MembershipType | undefined): string {
    switch (type) {
      case MembershipType.PREMIUM: return 'membership-premium';
      case MembershipType.VIP:     return 'membership-vip';
      default:                      return 'membership-standard';
    }
  }

  getMembershipIcon(type: MembershipType | undefined): string {
    switch (type) {
      case MembershipType.PREMIUM: return '💎';
      case MembershipType.VIP:     return '👑';
      default:                      return '🥉';
    }
  }

  canUpgrade(type: MembershipType | undefined): boolean {
    return type !== MembershipType.VIP;
  }

  getAvailableUpgrades(): MembershipType[] {
    const current = this.profile?.membershipType || MembershipType.STANDARD;
    if (current === MembershipType.STANDARD) {
      return [MembershipType.PREMIUM, MembershipType.VIP];
    } else if (current === MembershipType.PREMIUM) {
      return [MembershipType.VIP];
    }
    return [];
  }
}
