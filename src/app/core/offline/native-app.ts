/**
 * O app Android (projeto booksmith-android) abre este mesmo site dentro dele (Capacitor). Com internet, o Capacitor
 * injeta a ponte `window.Capacitor`; o plugin `ExternalBrowser` é do próprio app e abre um endereço no navegador do
 * celular (o Google recusa login dentro de app).
 */
interface CapacitorBridge {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: { ExternalBrowser?: { open: (options: { url: string }) => Promise<void> } };
}

function bridge(): CapacitorBridge | undefined {
  return (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor;
}

/** Rodando dentro do app Android, com a ponte disponível. */
export function insideAndroidApp(): boolean {
  const capacitor = bridge();
  return !!capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === 'android' && !!capacitor.Plugins?.ExternalBrowser;
}

/** Abre o endereço no navegador do celular (fora do app). */
export function openInPhoneBrowser(url: string): Promise<void> {
  const browser = bridge()?.Plugins?.ExternalBrowser;
  if (!browser) {
    window.location.href = url;
    return Promise.resolve();
  }
  return browser.open({ url });
}

const APP_VERIFIER_KEY = 'booksmith.googleAppVerifier';

/**
 * Login com Google pelo app: um segredo novo fica neste aparelho e só o hash dele vai ao servidor
 * (`app_challenge`). O código de uso único que volta pelo endereço do app só abre a sessão com o segredo.
 */
export async function newAppChallenge(): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  localStorage.setItem(APP_VERIFIER_KEY, verifier);
  return sha256Hex(verifier);
}

/** O segredo do último login com Google começado no app (usado uma vez só). */
export function takeAppVerifier(): string | null {
  const verifier = localStorage.getItem(APP_VERIFIER_KEY);
  localStorage.removeItem(APP_VERIFIER_KEY);
  return verifier;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
