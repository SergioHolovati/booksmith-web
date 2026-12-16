import { AgeRating, BookGenre, BookKind, BookLanguage, BookStatus } from '../../core/models/api.models';
import { translate } from '../../core/i18n/i18n';

/** Classificação indicativa do livro, de Livre a 18 (as mesmas faixas da Estante). */
export const AGE_RATINGS: AgeRating[] = ['L', '10', '12', '14', '16', '18'];

export const AGE_RATING_LABEL: Record<AgeRating, string> = {
  L: translate('books.bookLabels.livre'),
  '10': translate('books.bookLabels.n10Anos'),
  '12': translate('books.bookLabels.n12Anos'),
  '14': translate('books.bookLabels.n14Anos'),
  '16': translate('books.bookLabels.n16Anos'),
  '18': translate('books.bookLabels.n18Anos'),
};

export const AGE_RATING_HINT: Record<AgeRating, string> = {
  L: translate('books.bookLabels.paraTodasAsIdades'),
  '10': translate('books.bookLabels.violenciaLeveSustosTemas'),
  '12': translate('books.bookLabels.violenciaModeradaLutoPalavroes'),
  '14': translate('books.bookLabels.violenciaMaisForteTemas'),
  '16': translate('books.bookLabels.violenciaIntensaDrogasTemas'),
  '18': translate('books.bookLabels.violenciaExtremaETemas'),
};

export const STATUS_LABEL: Record<BookStatus, string> = {
  DRAFT: translate('books.bookLabels.rascunho'),
  WRITING: translate('books.bookLabels.escrevendo'),
  COMPLETE: translate('books.bookLabels.concluido'),
};

export const LANGUAGE_LABEL: Record<BookLanguage, string> = {
  'pt-BR': translate('books.bookLabels.portuguesBrasil'),
  'pt-PT': translate('books.bookLabels.portuguesPortugal'),
  en: translate('books.bookLabels.ingles'),
  es: translate('books.bookLabels.espanhol'),
};

export const KIND_LABEL: Record<BookKind, string> = {
  ORIGINAL: translate('books.bookLabels.original'),
  FANFIC: translate('books.bookLabels.fanfic'),
};

export const GENRE_LABEL: Record<BookGenre, string> = {
  FICTION: translate('books.bookLabels.ficcaoRomanceContoFanfic'),
  CHILDREN: translate('books.bookLabels.infantilIlustrado'),
  POETRY: translate('books.bookLabels.poesia'),
  CHRISTIAN: translate('books.bookLabels.cristaoDevocional'),
  SELF_HELP: translate('books.bookLabels.autoajuda'),
  SPIRITUAL: translate('books.bookLabels.espiritualidade'),
  EDUCATIONAL: translate('books.bookLabels.didatico'),
  OTHER: translate('books.bookLabels.outro'),
};

/** O livro infantil ilustrado: cada capítulo é uma página, com a ilustração de fundo e o texto por cima. */
export function isPictureBook(genre: BookGenre | null | undefined): boolean {
  return genre === 'CHILDREN';
}

/** Poesia: cada capítulo é um poema, cada parágrafo uma estrofe e cada quebra de linha um verso. */
export function isPoetry(genre: BookGenre | null | undefined): boolean {
  return genre === 'POETRY';
}

/** Personagens e lugares: ficção, infantil (o personagem guia a ilustração) e "outro". */
export function hasCast(genre: BookGenre | null | undefined): boolean {
  return !genre || genre === 'FICTION' || genre === 'CHILDREN' || genre === 'OTHER';
}

/** Linha do tempo e continuidade (furos de enredo): só onde há enredo longo. */
export function hasPlotTools(genre: BookGenre | null | undefined): boolean {
  return !genre || genre === 'FICTION' || genre === 'OTHER';
}
