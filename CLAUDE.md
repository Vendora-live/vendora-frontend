# vendora-frontend — Guide

Angular 19 standalone components (no NgModules), `@ngx-translate/core` (EN/TR), lazy routes, CSS custom properties for dark/light theme.
Workspace rules: `../CLAUDE.md`. Roadmap: `../PLAN.md`. This is the reference implementation the mobile app mirrors.

## Commands
- Dev server: `npm start` (on 127.0.0.1, not `::1`, so `adb reverse` works) · Build: `npm run build` · Tests: `npm run test:ci` (headless Chrome, coverage)

## Layout (`src/app`)
```
core/services   AuthService, OrderService, ProductService (getImageUrl), ShipmentService, RefundService,
                ReviewService, StoreReviewService, CartService (currentCart$), StoreService, ToastService,
                ThemeService (isDark()), LangService (currentLang())
shared/models   order, refund, shipment, product, review, store-review, pageable, api-response, auth-response
features/       auth/ · individual/ (ind-*) · corporate/ (corp-*) · admin/ · products/ · tracking/ · chatbot/
```

## Routing
`/individual/**` (INDIVIDUAL), `/corporate/**` (CORPORATE), `/admin/**` (ADMIN), public `/track/:trackingNumber`. All `loadComponent`. Guards: `authGuard` (token), `roleGuard` (`data.roles`), both `CanActivateFn`. Whoever sends a user to `/login` because a page needs a session calls `rememberPage(url)` first; after sign-in go to `pageAfterSignIn(role)` (mail links rely on it).

## Conventions
- i18n: `public/assets/i18n/en.json` + `tr.json`, always add both. Template `{{ 'KEY.sub' | translate }}`, TS `TranslateService.instant()`. No hard-coded UI text. `ToastService` takes a key (+ params); store a key in `errorMessage` and pipe it in the template. Enums: `STATUS.*`, `ROLE.*`, `SENTIMENT.*`.
- Notifications: `NotificationService` holds the bell's list, unread count and the SSE connection (`app-notification-bell` opens and closes it). A new type = `NotificationType` + a row in `notification-views.ts` + EN/TR `NOTIFICATIONS.<TYPE>.{title,body}`. A screen that must stay fresh subscribes to `changes('TYPE', …)` and reloads quietly.
- Backend errors: `ErrorTranslationInterceptor` swaps `exception.message` for `ERRORS.<errorKey>`; use `extractErrorMessage(err, 'FALLBACK.key')`. New `MessageType` → add `ERRORS.<NAME>` in both files.
- Paginated page: service takes `RestPageableRequest`, returns `Observable<RestPageableEntity<T>>`; component holds `pageNumber/pageSize/totalPages`, `loadData()` from `ngOnInit`/`prevPage()`/`nextPage()`; `catchError(() => of(null))`; feedback via `ToastService`.
- CSS vars: `--text-primary`, `--text-secondary`, `--card-bg`, `--border-color`, `--ind-accent` (green), `--corp-accent` (indigo), `--danger`. Badges: `status-pending|approved|shipped|delivered|cancelled`.
- Payment: `PaymentService.getMethods()` → `app-payment-method-picker` → `create({orderId, provider})` → go to `redirectUrl` (no Stripe.js, no key). No `redirectUrl` + `SUCCESS` = free order, already paid. Buyers come back to `/individual/orders?payment=success|cancel|pending`; without a session (mobile app's browser tab) `authGuard` shows `/payment-return`.

## Gotchas
- CI (`.github/workflows/ci-cd.yml`) runs on push to `main`; the test job's `working-directory` is wrong (repo root is already the app).
