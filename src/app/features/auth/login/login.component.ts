import { Component, inject, OnInit } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { extractErrorMessage } from '../../../core/utils/error.util';
import { environment } from '../../../../environments/environment';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../../core/services/language.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, TranslateModule, CommonModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  langService = inject(LanguageService);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  totpForm = this.fb.group({
    code: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6), Validators.pattern(/^\d{6}$/)]]
  });

  isLoading = false;
  showPassword = false;
  loginError: string | null = null;

  step: 'credentials' | 'totp' = 'credentials';
  pendingToken: string | null = null;

  ngOnInit(): void {
    const oauth2Error = this.route.snapshot.queryParamMap.get('oauth2Error');
    if (oauth2Error) {
      this.loginError = decodeURIComponent(oauth2Error);
    }
  }

  loginWithGoogle(): void {
    window.location.href = `${environment.serverUrl}/oauth2/authorization/google`;
  }

  onLogin() {
    if (this.loginForm.valid) {
      this.isLoading = true;
      this.loginError = null;
      const { email, password } = this.loginForm.value as { email: string; password: string };

      this.authService.login(email, password).subscribe({
        next: (result) => {
          this.isLoading = false;
          if (result.requiresTwoFactor && result.pendingToken) {
            this.pendingToken = result.pendingToken;
            this.step = 'totp';
          } else {
            this.navigateByRole();
          }
        },
        error: (err) => {
          this.isLoading = false;
          this.loginError = extractErrorMessage(err, 'Login failed. Please check your credentials.');
          this.loginForm.reset();
        }
      });
    }
  }

  onVerifyTotp() {
    if (this.totpForm.valid && this.pendingToken) {
      this.isLoading = true;
      this.loginError = null;
      const { code } = this.totpForm.value as { code: string };

      this.authService.verifyTotp(this.pendingToken, code).subscribe({
        next: () => {
          this.isLoading = false;
          this.navigateByRole();
        },
        error: (err) => {
          this.isLoading = false;
          this.loginError = extractErrorMessage(err, 'Invalid code. Please try again.');
          this.totpForm.reset();
        }
      });
    }
  }

  backToCredentials() {
    this.step = 'credentials';
    this.pendingToken = null;
    this.loginError = null;
    this.totpForm.reset();
  }

  private navigateByRole() {
    const role = this.authService.getRole();
    if (role === 'ADMIN') {
      this.router.navigate(['/admin/dashboard']);
    } else if (role === 'CORPORATE') {
      this.router.navigate(['/corporate/dashboard']);
    } else {
      this.router.navigate(['/individual/products']);
    }
  }
}

