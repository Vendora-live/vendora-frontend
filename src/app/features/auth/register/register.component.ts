import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { extractErrorMessage } from '../../../core/utils/error.util';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, TranslateModule],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  langService = inject(LanguageService);

  registerForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    firstName: ['', [Validators.required, Validators.maxLength(50), Validators.pattern(/\S/)]],
    lastName: ['', [Validators.required, Validators.maxLength(50), Validators.pattern(/\S/)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
    age: [null as number | null, [Validators.min(1), Validators.max(150)]],
    city: [null as string | null],
    state: [null as string | null],
    country: [null as string | null]
  });

  errorMessage = '';
  successMessage = '';
  isLoading = false;
  showPassword = false;
  showConfirmPassword = false;

  onRegister() {
    this.errorMessage = '';
    this.successMessage = '';

    if (this.registerForm.valid) {
      const { email, firstName, lastName, password, confirmPassword, age, city, state, country } = this.registerForm.value;

      if (password !== confirmPassword) {
        this.errorMessage = 'AUTH.register.passwordMismatch';
        return;
      }

      this.isLoading = true;

      this.authService.register(email!, firstName!.trim(), lastName!.trim(), password!, age, city, state, country).subscribe({
        next: (message: string) => {
          this.successMessage = 'AUTH_MSG.registered';
          this.registerForm.reset();
          this.isLoading = false;
        },
        error: (err) => {
          this.errorMessage = extractErrorMessage(err, 'AUTH_MSG.registerError');
          this.registerForm.reset();
          this.isLoading = false;
        }
      });
    }
  }
}
