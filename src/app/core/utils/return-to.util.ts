import { homeRouteForRole } from './role-route.util';

const KEY = 'returnTo';

/** Call before sending someone to the sign-in page. Kept per tab, so it survives the trip to Google and back. */
export function rememberPage(url: string): void {
    sessionStorage.setItem(KEY, url);
}

/** The remembered page (once) if it is in the panel of this role, else the home page of the role. */
export function pageAfterSignIn(role: string | null | undefined): string {
    const home = homeRouteForRole(role);
    const wanted = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const panel = `/${home.split('/')[1]}/`;
    return wanted?.startsWith(panel) ? wanted : home;
}
