/** Landing route for a role; anything but ADMIN/CORPORATE lands on the individual shop. */
export function homeRouteForRole(role: string | null | undefined): string {
    if (role === 'ADMIN') return '/admin/dashboard';
    if (role === 'CORPORATE') return '/corporate/dashboard';
    return '/individual/products';
}
