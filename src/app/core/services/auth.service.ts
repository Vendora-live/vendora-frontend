import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { DtoAuthResponse, DtoRecoveryCodesResponse, DtoTwoFactorSetupResponse, DtoTwoFactorStatusResponse, UserMeta } from '../../shared/models/auth-response';
import { tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api-response';
import { ThemeService } from './theme.service';
import { LanguageService } from './language.service';

@Injectable({ providedIn: 'root' })
export class AuthService {

    private http = inject(HttpClient);
    private router = inject(Router);
    private themeService = inject(ThemeService);
    private languageService = inject(LanguageService);

    private readonly API_URL = environment.baseUrl + '/auth';

    login(email: string, password: string) {
        return this.http.post<ApiResponse<DtoAuthResponse>>(
            `${this.API_URL}/login`,
            { email, password },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status !== 200) {
                    throw new Error(response.errorMessage || response.message || 'Login failed');
                }
                const payload = response.payload;
                if (payload?.requiresTwoFactor && payload.twoFactorPendingToken) {
                    return { requiresTwoFactor: true, pendingToken: payload.twoFactorPendingToken };
                }
                this.syncPreferencesFromCookie();
                return { requiresTwoFactor: false, pendingToken: null };
            })
        );
    }

    /** pendingToken is null when the backend holds it in the HttpOnly `pending_2fa` cookie (Google login). */
    verifyTotp(pendingToken: string | null, code: string) {
        return this.http.post<ApiResponse<void>>(
            `${this.API_URL}/verify-totp`,
            pendingToken ? { pendingToken, code } : { code },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200) return;
                throw new Error(response.errorMessage || response.message || '2FA verification failed');
            }),
            tap(() => this.syncPreferencesFromCookie())
        );
    }

    setup2fa() {
        return this.http.get<ApiResponse<DtoTwoFactorSetupResponse>>(
            `${environment.baseUrl}/users/2fa/setup`,
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200 && response.payload) return response.payload;
                throw new Error(response.errorMessage || response.message || 'Setup failed');
            })
        );
    }

    enable2fa(code: string) {
        return this.http.post<ApiResponse<DtoRecoveryCodesResponse>>(
            `${environment.baseUrl}/users/2fa/enable`,
            { code },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200 && response.payload) return response.payload.recoveryCodes;
                throw new Error(response.errorMessage || response.message || 'Enable failed');
            })
        );
    }

    regenerateRecoveryCodes(code: string) {
        return this.http.post<ApiResponse<DtoRecoveryCodesResponse>>(
            `${environment.baseUrl}/users/2fa/recovery-codes`,
            { code },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200 && response.payload) return response.payload.recoveryCodes;
                throw new Error(response.errorMessage || response.message || 'Regenerate failed');
            })
        );
    }

    /** code = current TOTP code or an unused recovery code. */
    disable2fa(code: string) {
        return this.http.post<ApiResponse<void>>(
            `${environment.baseUrl}/users/2fa/disable`,
            { code },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200) return;
                throw new Error(response.errorMessage || response.message || 'Disable failed');
            })
        );
    }

    get2faStatus() {
        return this.http.get<ApiResponse<DtoTwoFactorStatusResponse>>(
            `${environment.baseUrl}/users/2fa/status`,
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200 && response.payload) return response.payload;
                throw new Error(response.errorMessage || response.message || 'Status failed');
            })
        );
    }

    register(email: string, firstName: string, lastName: string, password: string, age?: number | null, city?: string | null, state?: string | null, country?: string | null) {
        return this.http.post<ApiResponse<string>>(
            `${this.API_URL}/register`,
            { email, firstName, lastName, password, age, city, state, country },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200 && response.payload) return response.payload;
                throw new Error(response.errorMessage || response.message || 'An error occurred');
            })
        );
    }

    verifyEmail(token: string) {
        return this.http.get<ApiResponse<string>>(`${this.API_URL}/verify-email?token=${token}`)
            .pipe(map(response => {
                if (response.status === 200 && response.payload) return response.payload;
                throw new Error(response.errorMessage || response.message || 'An error occurred during verification');
            }));
    }

    forgotPassword(email: string) {
        return this.http.post<ApiResponse<string>>(`${this.API_URL}/forgot-password`, { email })
            .pipe(map(response => {
                if (response.status === 200 && response.payload) return response.payload;
                throw new Error(response.errorMessage || response.message || 'An error occurred');
            }));
    }

    resetPassword(token: string, newPassword: string) {
        return this.http.post<ApiResponse<string>>(`${this.API_URL}/reset-password`, { token, newPassword })
            .pipe(map(response => {
                if (response.status === 200 && response.payload) return response.payload;
                throw new Error(response.errorMessage || response.message || 'An error occurred');
            }));
    }

    logout() {
        return this.http.post(`${this.API_URL}/logout`, {}, { withCredentials: true })
            .pipe(tap(() => this.preservePrefsAndClearSession()));
    }

    refreshToken() {
        return this.http.post<ApiResponse<void>>(
            `${this.API_URL}/refresh`,
            {},
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200) return;
                throw new Error(response.errorMessage || response.message || 'Token refresh failed');
            })
        );
    }

    isAuthenticated(): boolean {
        return !!(this.parseUserMeta()?.userId);
    }

    getRole(): string | null {
        return this.parseUserMeta()?.role ?? null;
    }

    getCurrentUserEmail(): string | null {
        return this.parseUserMeta()?.email ?? null;
    }

    getStoreId(): number | null {
        return this.parseUserMeta()?.storeId ?? null;
    }

    /** Called after OAuth2 callback — signal that login succeeded. */
    applyOAuth2Login() {
        this.syncPreferencesFromCookie();
    }

    /** Exchanges the one-time code from the mobile app for web session cookies; returns the user's role. */
    exchangeHandoff(code: string) {
        return this.http.post<ApiResponse<{ role: string }>>(
            `${this.API_URL}/web-handoff`,
            { code },
            { withCredentials: true }
        ).pipe(
            map(response => {
                if (response.status === 200 && response.payload) return response.payload.role;
                throw new Error(response.errorMessage || response.message || 'Handoff failed');
            }),
            tap(() => this.syncPreferencesFromCookie())
        );
    }

    clearStorage() {
        this.preservePrefsAndClearSession();
    }

    // ── Internals ──────────────────────────────────────────────────────────────

    private syncPreferencesFromCookie() {
        const meta = this.parseUserMeta();
        if (!meta) return;
        this.themeService.syncFromUserMeta(meta);
        this.languageService.syncFromUserMeta(meta);
    }

    private preservePrefsAndClearSession() {
        // Theme and language are already persisted in localStorage by ThemeService and LanguageService.
        // Do NOT rewrite user_meta cookie here — stale cookie fragments cause login confusion.
    }

    parseUserMeta(): UserMeta | null {
        const raw = this.getCookieValue('user_meta');
        if (!raw) return null;
        try {
            return JSON.parse(atob(raw)) as UserMeta;
        } catch {
            return null;
        }
    }

    private getCookieValue(name: string): string | null {
        const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
        return match ? match[1] : null;
    }
}
