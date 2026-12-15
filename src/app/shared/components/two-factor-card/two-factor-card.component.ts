import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractErrorMessage } from '../../../core/utils/error.util';
import { DtoTwoFactorSetupResponse } from '../../models/auth-response';

type Mode = 'idle' | 'qr' | 'verify' | 'codes' | 'regenerate' | 'disable';

@Component({
  selector: 'app-two-factor-card',
  imports: [FormsModule, TranslateModule],
  templateUrl: './two-factor-card.component.html',
  styleUrl: './two-factor-card.component.css'
})
export class TwoFactorCardComponent implements OnInit {
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private translate = inject(TranslateService);

  enabled = false;
  statusFailed = false;
  recoveryCodesLeft = 0;
  mode: Mode = 'idle';
  setup: DtoTwoFactorSetupResponse | null = null;
  recoveryCodes: string[] = [];
  code = '';
  loading = false;
  error: string | null = null;

  ngOnInit(): void {
    this.loadStatus();
  }

  loadStatus(): void {
    this.authService.get2faStatus().subscribe({
      next: s => {
        this.statusFailed = false;
        this.enabled = s.enabled;
        this.recoveryCodesLeft = s.recoveryCodesLeft;
      },
      error: () => this.statusFailed = true
    });
  }

  startSetup(): void {
    this.loading = true;
    this.error = null;
    this.authService.setup2fa().subscribe({
      next: data => {
        this.loading = false;
        this.setup = data;
        this.code = '';
        this.mode = 'qr';
      },
      error: err => this.fail(err)
    });
  }

  confirmEnable(): void {
    if (!this.code.trim()) return;
    this.loading = true;
    this.error = null;
    this.authService.enable2fa(this.code.trim()).subscribe({
      next: codes => this.showCodes(codes),
      error: err => this.fail(err)
    });
  }

  openAction(action: 'regenerate' | 'disable'): void {
    this.code = '';
    this.error = null;
    this.mode = action;
  }

  confirmAction(): void {
    const code = this.code.trim();
    if (!code) return;
    this.loading = true;
    this.error = null;
    if (this.mode === 'regenerate') {
      this.authService.regenerateRecoveryCodes(code).subscribe({
        next: codes => this.showCodes(codes),
        error: err => this.fail(err)
      });
    } else {
      this.authService.disable2fa(code).subscribe({
        next: () => {
          this.loading = false;
          this.enabled = false;
          this.recoveryCodesLeft = 0;
          this.close();
          this.toast.showSuccess(this.translate.instant('TWO_FACTOR.disabledSuccess'));
        },
        error: err => this.fail(err)
      });
    }
  }

  private showCodes(codes: string[]): void {
    this.loading = false;
    this.enabled = true;
    this.recoveryCodesLeft = codes.length;
    this.recoveryCodes = codes;
    this.setup = null;
    this.code = '';
    this.mode = 'codes';
  }

  /** Recovery codes are shown once: dropping them here is what "hide" means. */
  closeCodes(): void {
    this.recoveryCodes = [];
    this.close();
  }

  close(): void {
    this.mode = 'idle';
    this.setup = null;
    this.code = '';
    this.error = null;
  }

  copy(text: string): void {
    navigator.clipboard?.writeText(text).then(
      () => this.toast.showSuccess(this.translate.instant('TWO_FACTOR.copied')),
      () => { /* clipboard blocked: user can still select the text */ }
    );
  }

  copyAll(): void {
    this.copy(this.recoveryCodes.join('\n'));
  }

  download(): void {
    const blob = new Blob([this.recoveryCodes.join('\n') + '\n'], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vendora-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  private fail(err: unknown): void {
    this.loading = false;
    this.error = extractErrorMessage(err, this.translate.instant('TWO_FACTOR.genericError'));
    this.code = '';
  }
}
