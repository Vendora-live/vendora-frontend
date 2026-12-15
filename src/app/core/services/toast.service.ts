import { Injectable, inject } from '@angular/core';
import { InterpolationParameters, TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';

export interface ToastMessage {
  message: string;
  type: 'success' | 'error' | 'info';
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private translate = inject(TranslateService);
  private toastSubject = new Subject<ToastMessage>();
  public toast$ = this.toastSubject.asObservable();

  /** `message` is an i18n key; text that is not a key is shown as it is. */
  showSuccess(message: string, params?: InterpolationParameters) {
    this.show(message, 'success', params);
  }

  showError(message: string, params?: InterpolationParameters) {
    this.show(message, 'error', params);
  }

  showInfo(message: string, params?: InterpolationParameters) {
    this.show(message, 'info', params);
  }

  private show(message: string, type: ToastMessage['type'], params?: InterpolationParameters) {
    this.toastSubject.next({ message: message ? this.translate.instant(message, params) : message, type });
  }
}
