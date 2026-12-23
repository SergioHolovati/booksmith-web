/**
 * De onde veio o cadastro (medição do começo, sem pixel): os parâmetros utm do link de convite ou anúncio ficam
 * guardados no aparelho até a conta ser criada. O cadastro por e-mail manda junto; o pelo Google manda logo depois
 * do primeiro login. Nada do que a pessoa escreve entra aqui.
 */
export interface SignupOrigin {
  utmSource: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
}

const KEY = 'bs-signup-origin';
/** Link aberto há mais tempo que isso não conta mais como origem. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function value(params: URLSearchParams, name: string): string | null {
  const text = params.get(name)?.trim() ?? '';
  return text ? text.slice(0, 80) : null;
}

/** Guarda os utm do endereço atual, se houver (o link mais recente vale). */
export function captureSignupOrigin(search: string, now = Date.now()): void {
  const params = new URLSearchParams(search);
  const origin: SignupOrigin = {
    utmSource: value(params, 'utm_source'),
    utmCampaign: value(params, 'utm_campaign'),
    utmContent: value(params, 'utm_content'),
  };
  if (!origin.utmSource && !origin.utmCampaign && !origin.utmContent) {
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...origin, savedAt: now }));
  } catch {
    // sem armazenamento (navegação privada): o cadastro conta como "direto"
  }
}

export function readSignupOrigin(now = Date.now()): SignupOrigin | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as (SignupOrigin & { savedAt?: number }) | null;
    if (!saved || typeof saved.savedAt !== 'number' || now - saved.savedAt > MAX_AGE_MS) {
      return null;
    }
    return { utmSource: saved.utmSource ?? null, utmCampaign: saved.utmCampaign ?? null, utmContent: saved.utmContent ?? null };
  } catch {
    return null;
  }
}

export function clearSignupOrigin(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nada a limpar
  }
}
