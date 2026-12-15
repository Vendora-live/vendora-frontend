import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/services/auth.service';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: 'app-navbar',
    imports: [TranslateModule, CommonModule, RouterLink, RouterLinkActive],
    templateUrl: './navbar.component.html',
    styleUrl: './navbar.component.css'
})
export class NavbarComponent {
    private authService = inject(AuthService);
    private router = inject(Router);

    get isLoggedIn(): boolean {
        return this.authService.isAuthenticated();
    }

    get userRole(): string {
        return this.authService.getRole() ?? '';
    }

    onLogout(): void {
        this.authService.logout().subscribe({
            next: () => {
                this.authService.clearStorage();
                this.router.navigate(['/products']);
            },
            error: () => {
                this.authService.clearStorage();
                this.router.navigate(['/products']);
            }
        });
    }
}
