import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';
import { pageAfterSignIn } from '../../../core/utils/return-to.util';
import { extractErrorMessage } from '../../../core/utils/error.util';

@Component({
    selector: 'app-oauth2-callback',
    imports: [FormsModule, TranslateModule],
    templateUrl: './oauth2-callback.component.html',
    styleUrl: './oauth2-callback.component.css'
})
export class OAuth2CallbackComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private authService = inject(AuthService);

    error: string | null = null;

    // Google login with 2FA: backend holds the pending token in an HttpOnly cookie.
    twoFactorRequired = false;
    code = '';
    isLoading = false;
    codeError: string | null = null;

    ngOnInit(): void {
        const params = this.route.snapshot.queryParamMap;
        const oauth2Error = params.get('oauth2Error');

        if (oauth2Error) {
            this.error = decodeURIComponent(oauth2Error);
            setTimeout(() => this.router.navigate(['/login']), 3000);
            return;
        }

        if (params.get('twoFactor') === 'required') {
            this.twoFactorRequired = true;
            return;
        }

        if (params.get('loginSuccess') === 'true') {
            // Cookies are already set by the backend — sync prefs to localStorage
            this.authService.applyOAuth2Login();
            this.openPageAfterSignIn();
        } else {
            this.router.navigate(['/login']);
        }
    }

    onVerifyTotp(): void {
        const code = this.code.trim();
        if (!code || this.isLoading) return;
        this.isLoading = true;
        this.codeError = null;
        this.authService.verifyTotp(null, code).subscribe({
            next: () => {
                this.isLoading = false;
                this.openPageAfterSignIn();
            },
            error: err => {
                this.isLoading = false;
                this.codeError = extractErrorMessage(err, 'AUTH_MSG.codeError');
                this.code = '';
            }
        });
    }

    private openPageAfterSignIn(): void {
        this.router.navigateByUrl(pageAfterSignIn(this.authService.getRole()));
    }
}
