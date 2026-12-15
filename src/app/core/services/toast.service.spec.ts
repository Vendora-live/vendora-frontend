import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { ToastMessage, ToastService } from './toast.service';

describe('ToastService', () => {
  let toast: ToastService;
  let last: ToastMessage;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('tr', { CART: { added: '{{name}} sepete eklendi' } });
    t.use('tr');
    toast = TestBed.inject(ToastService);
    toast.toast$.subscribe(m => last = m);
  });

  it('translates keys, with parameters', () => {
    toast.showSuccess('CART.added', { name: 'Kalem' });
    expect(last).toEqual({ message: 'Kalem sepete eklendi', type: 'success' });
  });

  it('shows plain text as it is', () => {
    toast.showError('Bu kupon doldu. Başka dene.');
    expect(last.message).toBe('Bu kupon doldu. Başka dene.');
  });
});
