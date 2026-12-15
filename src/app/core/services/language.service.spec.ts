import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  const htmlLang = () => document.documentElement.lang;
  let before: string | null;

  beforeEach(() => {
    before = localStorage.getItem('language');
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => before === null ? localStorage.removeItem('language') : localStorage.setItem('language', before));

  // CSS uppercase needs it: "sipariş" must become "SİPARİŞ", not "SIPARIŞ".
  it('keeps the html lang attribute in step with the language', () => {
    localStorage.setItem('language', 'tr');
    const service = TestBed.inject(LanguageService);
    expect(htmlLang()).toBe('tr');
    service.setLanguage('en');
    expect(htmlLang()).toBe('en');
    service.syncFromUserMeta({ language: 'tr' });
    expect(htmlLang()).toBe('tr');
  });
});
