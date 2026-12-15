import { extractErrorMessage } from '../../../core/utils/error.util';
import { Component, inject, OnInit } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-verify-email',
  imports: [TranslateModule, RouterLink],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.css'
})
export class VerifyEmailComponent implements OnInit {
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);

  message = '';
  errorMessage = '';
  isVerifying = true;

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const token = params['token'];
      if (!token) {
        this.errorMessage = 'VERIFY_EMAIL.invalid';
        this.isVerifying = false;
        return;
      }

      this.authService.verifyEmail(token).subscribe({
        next: (msg) => {
          this.message = 'VERIFY_EMAIL.done';
          this.isVerifying = false;
        },
        error: (err) => {
          this.errorMessage = extractErrorMessage(err, 'VERIFY_EMAIL.error');
          this.isVerifying = false;
        }
      });
    });
  }
}
