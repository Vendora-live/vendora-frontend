import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { inject, Injectable, Injector } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { catchError, Observable, throwError } from 'rxjs';

/**
 * Backend messages are English. When `ERRORS.<errorKey>` exists, the message is replaced here,
 * so every screen that shows `exception.message` shows it in the user's language.
 */
@Injectable()
export class ErrorTranslationInterceptor implements HttpInterceptor {
    // Resolved lazily: TranslateService itself loads its files through HttpClient.
    private injector = inject(Injector);

    intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        return next.handle(req).pipe(
            catchError(error => {
                const exception = error instanceof HttpErrorResponse ? error.error?.exception : null;
                if (exception?.errorKey) {
                    const key = `ERRORS.${exception.errorKey}`;
                    const text = this.injector.get(TranslateService).instant(key);
                    if (text !== key) exception.message = text;
                }
                return throwError(() => error);
            })
        );
    }
}
