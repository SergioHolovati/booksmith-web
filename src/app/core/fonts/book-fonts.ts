import { translate } from '../i18n/i18n';

/**
 * As fontes do texto do livro (as mesmas do servidor, {@code BookFont}): todas livres (OFL). No app, a prévia usa o
 * Google Fonts (já liberado na CSP); no livro baixado, o servidor embute os arquivos.
 */
export interface BookFontOption {
  id: string;
  family: string;
  /** Uma linha: para que serve. */
  hint: string;
  /** Pensada para o livro infantil. */
  children: boolean;
  /** Família genérica de reserva. */
  fallback: 'serif' | 'sans-serif' | 'cursive';
  /** O pedido ao Google Fonts (pesos e itálicos que existem). */
  query: string;
}

export const DEFAULT_FONT = 'literata';

export const BOOK_FONTS: BookFontOption[] = [
  { id: 'literata', family: translate('account.bookFonts.literata'), hint: translate('account.bookFonts.aPadraoFeitaPara'), children: false, fallback: 'serif', query: 'Literata:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'lora', family: translate('account.bookFonts.lora'), hint: translate('account.bookFonts.eleganteBoaParaRomance'), children: false, fallback: 'serif', query: 'Lora:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'eb-garamond', family: translate('account.bookFonts.ebGaramond'), hint: translate('account.bookFonts.classicaDeLivroAntigo'), children: false, fallback: 'serif', query: 'EB+Garamond:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'merriweather', family: translate('account.bookFonts.merriweather'), hint: translate('account.bookFonts.robustaLeBemEm'), children: false, fallback: 'serif', query: 'Merriweather:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'atkinson', family: translate('account.bookFonts.atkinsonHyperlegible'), hint: translate('account.bookFonts.paraQuemEnxergaPouco'), children: false, fallback: 'sans-serif', query: 'Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'lexend', family: translate('account.bookFonts.lexend'), hint: translate('account.bookFonts.leituraFluidaSemSerifa'), children: false, fallback: 'sans-serif', query: 'Lexend:wght@400;700' },
  { id: 'andika', family: translate('account.bookFonts.andika'), hint: translate('account.bookFonts.letraDeEscolaPara'), children: true, fallback: 'sans-serif', query: 'Andika:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'nunito', family: translate('account.bookFonts.nunito'), hint: translate('account.bookFonts.arredondadaEClara'), children: true, fallback: 'sans-serif', query: 'Nunito:ital,wght@0,400;0,700;1,400;1,700' },
  { id: 'fredoka', family: translate('account.bookFonts.fredoka'), hint: translate('account.bookFonts.redondinhaEDivertida'), children: true, fallback: 'sans-serif', query: 'Fredoka:wght@400;700' },
  { id: 'baloo', family: translate('account.bookFonts.baloo2'), hint: translate('account.bookFonts.gordinhaAlegreParaTitulos'), children: true, fallback: 'sans-serif', query: 'Baloo+2:wght@400;700' },
  { id: 'patrick-hand', family: translate('account.bookFonts.patrickHand'), hint: translate('account.bookFonts.escritaAMao'), children: true, fallback: 'cursive', query: 'Patrick+Hand' },
  { id: 'comic-neue', family: translate('account.bookFonts.comicNeue'), hint: translate('account.bookFonts.gibiLeveESimpatica'), children: true, fallback: 'cursive', query: 'Comic+Neue:ital,wght@0,400;0,700;1,400;1,700' },
];

export function bookFont(id: string | null | undefined): BookFontOption {
  return BOOK_FONTS.find((f) => f.id === id) ?? BOOK_FONTS[0];
}

/** O valor de font-family do CSS para a fonte. */
export function fontFamilyCss(id: string | null | undefined): string {
  const font = bookFont(id);
  return `'${font.family}', ${font.fallback}`;
}

const loaded = new Set<string>();

/** Carrega as fontes para a prévia (uma vez por família; a Literata já vem no app). */
export function loadBookFonts(ids: (string | null | undefined)[], doc: Document = document): void {
  const missing = [...new Set(ids.map((id) => bookFont(id)))].filter((f) => f.id !== DEFAULT_FONT && !loaded.has(f.id));
  if (!missing.length) {
    return;
  }
  missing.forEach((f) => loaded.add(f.id));
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${missing.map((f) => `family=${f.query}`).join('&')}&display=swap`;
  doc.head.appendChild(link);
}
