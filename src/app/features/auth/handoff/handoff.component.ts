import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';
import { homeRouteForRole } from '../../../core/utils/role-route.util';

/** Landing page for the mobile "open on web" link: exchanges the one-time code for web session cookies. */
@Component({
    selector: 'app-handoff',
    imports: [RouterLink, TranslateModule],
    templateUrl: './handoff.component.html',
    styleUrl: './handoff.component.css'
})
export class HandoffComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private authService = inject(AuthService);

    failed = false;

    ngOnInit(): void {
        const code = this.route.snapshot.queryParamMap.get('code');
        if (!code) {
            this.router.navigate(['/login']);
            return;
        }
        // Keep the one-time code out of the address bar and browser history.
        this.router.navigate([], { queryParams: {}, replaceUrl: true });

        this.authService.exchangeHandoff(code).subscribe({
            next: role => this.router.navigate([homeRouteForRole(role)]),
            error: () => {
                this.failed = true;
                setTimeout(() => this.router.navigate(['/login']), 3000);
            }
        });
    }
}
