import { inject } from "@angular/core";
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from "@angular/router";
import { AuthService } from "../services/auth.service";
import { rememberPage } from "../utils/return-to.util";

export const authGuard: CanActivateFn = (route: ActivatedRouteSnapshot, state: RouterStateSnapshot) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.isAuthenticated()) {
        return true;
    }

    // The mobile app opens the payment page in a browser tab where nobody is signed in.
    if (route.queryParamMap.has('payment')) {
        return router.createUrlTree(['/payment-return']);
    }

    rememberPage(state.url);
    return router.createUrlTree(['/login']);
}