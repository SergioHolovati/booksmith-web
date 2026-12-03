import { AiUse, Rating, ReportReason, WorkStatus } from '../../core/api/shelf.api';
import { appLocale, translate } from '../../core/i18n/i18n';

/**
 * Classificação indicativa (Brasil). 18 só para quem tem 18 anos ou mais com a idade confirmada pelo CPF (ler e
 * publicar); pornografia e sexualização de menores não são aceitas em nenhuma faixa.
 */
export const RATINGS: Rating[] = ['L', '10', '12', '14', '16', '18'];

export const RATING_LABEL: Record<Rating, string> = {
  L: translate('shelf.shelfLabels.livre'),
  '10': translate('shelf.shelfLabels.n10Anos'),
  '12': translate('shelf.shelfLabels.n12Anos'),
  '14': translate('shelf.shelfLabels.n14Anos'),
  '16': translate('shelf.shelfLabels.n16Anos'),
  '18': translate('shelf.shelfLabels.n18Anos'),
};

/** Avisos de conteúdo, no modelo do AO3: o leitor sabe antes de começar. */
export const WARNING_LABEL: Record<string, string> = {
  violence: translate('shelf.shelfLabels.violencia'),
  death: translate('shelf.shelfLabels.morteDePersonagem'),
  self_harm: translate('shelf.shelfLabels.autolesao'),
  suicide: translate('shelf.shelfLabels.suicidio'),
  abuse: translate('shelf.shelfLabels.abuso'),
  drugs: translate('shelf.shelfLabels.drogas'),
  sexual_content: translate('shelf.shelfLabels.conteudoSexualSoSugerido'),
  strong_language: translate('shelf.shelfLabels.linguagemForte'),
  eating_disorder: translate('shelf.shelfLabels.transtornoAlimentar'),
};

export const WARNINGS = Object.keys(WARNING_LABEL);

export const AI_USE_LABEL: Record<AiUse, string> = {
  none: translate('shelf.shelfLabels.escritoPelaPessoa'),
  assisted: translate('shelf.shelfLabels.comRevisaoOuIdeias'),
  generated: translate('shelf.shelfLabels.temTrechosGeradosPor'),
};

export const STATUS_LABEL: Record<WorkStatus, string> = {
  ongoing: translate('shelf.shelfLabels.emAndamento'),
  complete: translate('shelf.shelfLabels.completa'),
  hiatus: translate('shelf.shelfLabels.emPausa'),
};

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  plagiarism: translate('shelf.shelfLabels.plagioCopiaDeOutra'),
  rating: translate('shelf.shelfLabels.classificacaoErradaParaO'),
  hate: translate('shelf.shelfLabels.odioOuDiscriminacao'),
  sexual: translate('shelf.shelfLabels.conteudoSexualImproprio'),
  minor_safety: translate('shelf.shelfLabels.riscoAMenoresDe'),
  spam: translate('shelf.shelfLabels.propagandaOuSpam'),
  other: translate('shelf.shelfLabels.outroMotivo'),
};

export const REPORT_REASONS = Object.keys(REPORT_REASON_LABEL) as ReportReason[];

const NUMBER = new Intl.NumberFormat(appLocale());

/** "12 mil palavras", "850 palavras". */
export function wordsLabel(words: number): string {
  if (words >= 1000) {
    return translate('shelf.shelfLabels.milPalavras', { p0: NUMBER.format(Math.round(words / 1000)) });
  }
  return `${NUMBER.format(words)} ${words === 1 ? 'palavra' : 'palavras'}`;
}

/** Minutos de leitura (~200 palavras por minuto), no mínimo 1. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 200));
}

/** A idade da pessoa logada passa da classificação? (Sem login ou sem data, só mostra o aviso.) */
export function ratingAge(rating: Rating): number {
  return rating === 'L' ? 0 : Number(rating);
}
