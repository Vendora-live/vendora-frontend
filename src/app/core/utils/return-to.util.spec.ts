import { pageAfterSignIn, rememberPage } from './return-to.util';

describe('return-to', () => {
  beforeEach(() => sessionStorage.clear());

  it('opens the page the user wanted, with its query', () => {
    rememberPage('/individual/orders/12?review=1');
    expect(pageAfterSignIn('INDIVIDUAL')).toBe('/individual/orders/12?review=1');
  });

  it('opens the home page of the role when nothing was wanted', () => {
    expect(pageAfterSignIn('INDIVIDUAL')).toBe('/individual/products');
  });

  it('uses the wanted page only once', () => {
    rememberPage('/corporate/orders');
    pageAfterSignIn('CORPORATE');
    expect(pageAfterSignIn('CORPORATE')).toBe('/corporate/dashboard');
  });

  it('never sends a user into the panel of another role', () => {
    rememberPage('/individual/orders/12');
    expect(pageAfterSignIn('CORPORATE')).toBe('/corporate/dashboard');
  });

  it('never leaves the shop', () => {
    for (const url of ['https://evil.test/individual/', '//evil.test/individual/', '/individualx/a']) {
      rememberPage(url);
      expect(pageAfterSignIn('INDIVIDUAL')).toBe('/individual/products');
    }
  });
});
