import { inject } from "@angular/core";
import { ActivatedRouteSnapshot, CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../services/auth.service";

export const authGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.isAuthenticated()) {
        return true;
    }

    // The mobile app opens the payment page in a browser tab where nobody is signed in.
    const target = route.queryParamMap.has('payment') ? '/payment-return' : '/login';
    return router.createUrlTree([target]);
}