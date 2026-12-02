import { IllustrationStyle } from '../../core/models/api.models';
import { appLocale, translate } from '../../core/i18n/i18n';

/** Opção do formulário: o valor é o que o servidor aceita; o rótulo é o que a tela mostra. */
export interface Option {
  value: string;
  label: string;
}

/** Os mesmos estilos que o servidor conhece (IllustrationPrompt.STYLES). */
export const ART_STYLES: Option[] = [
  { value: 'watercolor', label: translate('ai.illustrationOptions.aquarela') },
  { value: 'ink', label: translate('ai.illustrationOptions.nanquim') },
  { value: 'pencil', label: translate('ai.illustrationOptions.lapis') },
  { value: 'lineart', label: translate('ai.illustrationOptions.tracoFino') },
  { value: 'anime', label: translate('ai.illustrationOptions.animeManga') },
  { value: 'comic', label: translate('ai.illustrationOptions.quadrinho') },
  { value: 'cartoon', label: translate('ai.illustrationOptions.cartoon') },
  { value: 'childrens', label: translate('ai.illustrationOptions.livroInfantil') },
  { value: 'realistic', label: translate('ai.illustrationOptions.realista') },
  { value: 'digital', label: translate('ai.illustrationOptions.pinturaDigital') },
  { value: 'oil', label: translate('ai.illustrationOptions.pinturaAOleo') },
  { value: 'celshading', label: translate('ai.illustrationOptions.celShading') },
  { value: 'pixel', label: translate('ai.illustrationOptions.pixelArt') },
  { value: 'woodcut', label: translate('ai.illustrationOptions.xilogravura') },
];

export const PALETTES: Option[] = [
  { value: 'warm', label: translate('ai.illustrationOptions.quente') },
  { value: 'cool', label: translate('ai.illustrationOptions.fria') },
  { value: 'neutral', label: translate('ai.illustrationOptions.neutra') },
  { value: 'vibrant', label: translate('ai.illustrationOptions.vibrante') },
  { value: 'pastel', label: translate('ai.illustrationOptions.pastel') },
];

export const DETAILS: Option[] = [
  { value: 'simple', label: translate('ai.illustrationOptions.simples') },
  { value: 'medium', label: translate('ai.illustrationOptions.medio') },
  { value: 'rich', label: translate('ai.illustrationOptions.detalhado') },
];

export const BACKGROUNDS: Option[] = [
  { value: 'scene', label: translate('ai.illustrationOptions.comCenario') },
  { value: 'plain', label: translate('ai.illustrationOptions.fundoLiso') },
  { value: 'white', label: translate('ai.illustrationOptions.fundoBranco') },
];

export const FRAMINGS: Option[] = [
  { value: 'face', label: translate('ai.illustrationOptions.rosto') },
  { value: 'half', label: translate('ai.illustrationOptions.meioCorpo') },
  { value: 'full', label: translate('ai.illustrationOptions.corpoInteiro') },
];

export const EXPRESSIONS: Option[] = [
  { value: 'neutral', label: translate('ai.illustrationOptions.neutra') },
  { value: 'smile', label: translate('ai.illustrationOptions.sorriso') },
  { value: 'laugh', label: translate('ai.illustrationOptions.rindo') },
  { value: 'serious', label: translate('ai.illustrationOptions.seria') },
  { value: 'thoughtful', label: translate('ai.illustrationOptions.pensativa') },
  { value: 'smirk', label: translate('ai.illustrationOptions.confiante') },
  { value: 'surprise', label: translate('ai.illustrationOptions.surpresa') },
  { value: 'sad', label: translate('ai.illustrationOptions.triste') },
  { value: 'angry', label: translate('ai.illustrationOptions.comRaiva') },
  { value: 'fear', label: translate('ai.illustrationOptions.comMedo') },
];

/** Formato da cena no livro (o servidor escolhe o tamanho da imagem). */
export const FORMATS: Option[] = [
  { value: 'page', label: translate('ai.illustrationOptions.paginaInteiraEmPe') },
  { value: 'opening', label: translate('ai.illustrationOptions.aberturaDeCapituloDeitada') },
  { value: 'vignette', label: translate('ai.illustrationOptions.vinhetaQuadrada') },
];

/** Luz e hora da cena (opcional). */
export const TIMES: Option[] = [
  { value: 'day', label: translate('ai.illustrationOptions.dia') },
  { value: 'dawn', label: translate('ai.illustrationOptions.amanhecer') },
  { value: 'dusk', label: translate('ai.illustrationOptions.fimDeTarde') },
  { value: 'night', label: translate('ai.illustrationOptions.noite') },
  { value: 'storm', label: translate('ai.illustrationOptions.tempestade') },
  { value: 'indoor', label: translate('ai.illustrationOptions.interior') },
];

/** Clima da cena ou da capa (opcional). */
export const MOODS: Option[] = [
  { value: 'calm', label: translate('ai.illustrationOptions.calmo') },
  { value: 'tense', label: translate('ai.illustrationOptions.tenso') },
  { value: 'joyful', label: translate('ai.illustrationOptions.alegre') },
  { value: 'melancholic', label: translate('ai.illustrationOptions.melancolico') },
  { value: 'mysterious', label: translate('ai.illustrationOptions.misterioso') },
  { value: 'epic', label: translate('ai.illustrationOptions.epico') },
  { value: 'romantic', label: translate('ai.illustrationOptions.romantico') },
  { value: 'eerie', label: translate('ai.illustrationOptions.sinistro') },
];

/** Enquadramento da cena (opcional). */
export const SHOTS: Option[] = [
  { value: 'wide', label: translate('ai.illustrationOptions.planoAberto') },
  { value: 'medium', label: translate('ai.illustrationOptions.planoMedio') },
  { value: 'close', label: translate('ai.illustrationOptions.close') },
  { value: 'low', label: translate('ai.illustrationOptions.deBaixo') },
  { value: 'high', label: translate('ai.illustrationOptions.deCima') },
];

export const MAX_SUBJECT = 300;
export const MAX_SCENE = 600;
export const MAX_EXTRA = 300;
export const MAX_SCENE_CHARACTERS = 4;

export const DEFAULT_STYLE: IllustrationStyle = {
  art: 'watercolor',
  color: true,
  palette: 'warm',
  detail: 'medium',
  background: 'scene',
};

const STORAGE_PREFIX = 'booksmith.illustration-style.';

/** O estilo do universo: o último usado, para as ilustrações saírem coerentes entre si. */
export function savedStyle(universeId: string): IllustrationStyle {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + universeId);
    const parsed = raw ? (JSON.parse(raw) as Partial<IllustrationStyle>) : {};
    return {
      art: valid(ART_STYLES, parsed.art) ?? DEFAULT_STYLE.art,
      color: typeof parsed.color === 'boolean' ? parsed.color : DEFAULT_STYLE.color,
      palette: valid(PALETTES, parsed.palette) ?? DEFAULT_STYLE.palette,
      detail: valid(DETAILS, parsed.detail) ?? DEFAULT_STYLE.detail,
      background: valid(BACKGROUNDS, parsed.background) ?? DEFAULT_STYLE.background,
    };
  } catch {
    return { ...DEFAULT_STYLE };
  }
}

export function saveStyle(universeId: string, style: IllustrationStyle): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + universeId, JSON.stringify(style));
  } catch {
    // sem armazenamento: o estilo volta ao padrão na próxima vez
  }
}

/** "Volta a ter vaga em 17/11 às 14h" para o fim do limite semanal. */
export function nextSlot(nextAt: string | null): string {
  if (!nextAt) {
    return '';
  }
  const date = new Date(nextAt);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const day = date.toLocaleDateString(appLocale(), { day: '2-digit', month: '2-digit' });
  const hour = date.toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' });
  return translate('ai.illustrationOptions.voltaATerVaga', { p0: day, p1: hour });
}

function valid(options: Option[], value: unknown): string | null {
  return typeof value === 'string' && options.some((o) => o.value === value) ? value : null;
}
