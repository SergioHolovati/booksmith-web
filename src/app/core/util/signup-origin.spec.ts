import { captureSignupOrigin, clearSignupOrigin, readSignupOrigin } from './signup-origin';

describe('origem do cadastro', () => {
  beforeEach(() => clearSignupOrigin());

  it('guarda os utm do link e lê de volta', () => {
    captureSignupOrigin('?utm_source=convite&utm_campaign=beta&utm_content=whatsapp&x=1', 1000);
    expect(readSignupOrigin(2000)).toEqual({ utmSource: 'convite', utmCampaign: 'beta', utmContent: 'whatsapp' });
  });

  it('sem utm não guarda nada, e um link velho não conta', () => {
    captureSignupOrigin('?ref=abc', 1000);
    expect(readSignupOrigin(2000)).toBeNull();
    captureSignupOrigin('?utm_source=instagram', 0);
    expect(readSignupOrigin(31 * 24 * 60 * 60 * 1000)).toBeNull();
  });

  it('o link mais recente vale', () => {
    captureSignupOrigin('?utm_source=convite', 1000);
    captureSignupOrigin('?utm_source=instagram', 2000);
    expect(readSignupOrigin(3000)?.utmSource).toBe('instagram');
  });
});
