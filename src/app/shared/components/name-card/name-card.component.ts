import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { CustomerProfileService } from '../../../core/services/customer-profile.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractErrorMessage } from '../../../core/utils/error.util';

/** First/last name form for accounts without the full profile page (sellers). */
@Component({
  selector: 'app-name-card',
  imports: [FormsModule, TranslateModule],
  templateUrl: './name-card.component.html',
  styleUrl: './name-card.component.css'
})
export class NameCardComponent implements OnInit {
  private profiles = inject(CustomerProfileService);
  private toast = inject(ToastService);
  private translate = inject(TranslateService);

  firstName = '';
  lastName = '';
  saving = false;
  error: string | null = null;

  ngOnInit(): void {
    this.profiles.getMyProfile().subscribe({
      next: p => {
        this.firstName = p.firstName ?? '';
        this.lastName = p.lastName ?? '';
      },
      error: () => { /* a seller may have no profile row yet: saving creates it */ }
    });
  }

  get valid(): boolean {
    return !!this.firstName.trim() && !!this.lastName.trim();
  }

  save(): void {
    if (!this.valid || this.saving) return;
    this.saving = true;
    this.error = null;
    this.profiles.updateMyProfile({ firstName: this.firstName.trim(), lastName: this.lastName.trim() }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess(this.translate.instant('CORP.nameSaved'));
      },
      error: err => {
        this.saving = false;
        this.error = extractErrorMessage(err, this.translate.instant('TWO_FACTOR.genericError'));
      }
    });
  }
}
