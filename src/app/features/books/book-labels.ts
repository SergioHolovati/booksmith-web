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
  SHORT_STORIES: translate('books.bookLabels.contosOuCronicas'),
  CHILDREN: translate('books.bookLabels.infantilIlustrado'),
  POETRY: translate('books.bookLabels.poesia'),
  CORDEL: translate('books.bookLabels.cordel'),
  BIOGRAPHY: translate('books.bookLabels.biografia'),
  AUTOBIOGRAPHY: translate('books.bookLabels.autobiografia'),
  MEMOIR: translate('books.bookLabels.memorias'),
  DIARY: translate('books.bookLabels.diario'),
  REPORTAGE: translate('books.bookLabels.reportagem'),
  SELF_HELP: translate('books.bookLabels.autoajuda'),
  ESSAY: translate('books.bookLabels.ensaio'),
  CHRISTIAN: translate('books.bookLabels.cristaoDevocional'),
  SPIRITUAL: translate('books.bookLabels.espiritualidade'),
  EDUCATIONAL: translate('books.bookLabels.didatico'),
  ACADEMIC: translate('books.bookLabels.academico'),
  MANUAL: translate('books.bookLabels.manual'),
  RECIPES: translate('books.bookLabels.receitas'),
  OTHER: translate('books.bookLabels.outro'),
};

/** Os tipos por família, na ordem do catálogo (a escolha do tipo no formulário do livro). */
export const GENRE_FAMILIES: { label: string; genres: BookGenre[] }[] = [
  { label: translate('books.bookLabels.familiaFiccao'), genres: ['FICTION', 'SHORT_STORIES', 'CHILDREN'] },
  { label: translate('books.bookLabels.familiaPoesia'), genres: ['POETRY', 'CORDEL'] },
  { label: translate('books.bookLabels.familiaVidaReal'), genres: ['BIOGRAPHY', 'AUTOBIOGRAPHY', 'MEMOIR', 'DIARY', 'REPORTAGE'] },
  { label: translate('books.bookLabels.familiaIdeias'), genres: ['SELF_HELP', 'ESSAY'] },
  { label: translate('books.bookLabels.familiaReligioso'), genres: ['CHRISTIAN', 'SPIRITUAL'] },
  { label: translate('books.bookLabels.familiaEnsino'), genres: ['EDUCATIONAL', 'ACADEMIC', 'MANUAL'] },
  { label: translate('books.bookLabels.familiaPratico'), genres: ['RECIPES'] },
  { label: translate('books.bookLabels.familiaOutro'), genres: ['OTHER'] },
];

const CAST: ReadonlySet<BookGenre> = new Set<BookGenre>(['FICTION', 'SHORT_STORIES', 'CHILDREN', 'CORDEL', 'BIOGRAPHY',
  'AUTOBIOGRAPHY', 'MEMOIR', 'REPORTAGE', 'OTHER']);
const TIMELINE: ReadonlySet<BookGenre> = new Set<BookGenre>(['FICTION', 'BIOGRAPHY', 'AUTOBIOGRAPHY', 'MEMOIR',
  'REPORTAGE', 'OTHER']);
/** Vida real: os personagens são pessoas e a linha do tempo é a cronologia (datas reais). */
const REAL_LIFE: ReadonlySet<BookGenre> = new Set<BookGenre>(['BIOGRAPHY', 'AUTOBIOGRAPHY', 'MEMOIR', 'REPORTAGE']);

/** O livro infantil ilustrado: cada capítulo é uma página, com a ilustração de fundo e o texto por cima. */
export function isPictureBook(genre: BookGenre | null | undefined): boolean {
  return genre === 'CHILDREN';
}

/** Em versos (poesia e cordel): cada parágrafo é uma estrofe e cada quebra de linha um verso. */
export function isPoetry(genre: BookGenre | null | undefined): boolean {
  return genre === 'POETRY' || genre === 'CORDEL';
}

/** Personagens (ou pessoas) e lugares: ficção, contos, infantil, cordel, vida real e "outro". */
export function hasCast(genre: BookGenre | null | undefined): boolean {
  return !genre || CAST.has(genre);
}

/** Linha do tempo (ou cronologia): onde há uma história longa no tempo. */
export function hasPlotTools(genre: BookGenre | null | undefined): boolean {
  return !genre || TIMELINE.has(genre);
}

/** As ideias de enredo (o que vem depois, reviravoltas…): só na ficção e no "outro"; os outros têm as do tipo. */
export function hasPlotIdeas(genre: BookGenre | null | undefined): boolean {
  return !genre || genre === 'FICTION' || genre === 'OTHER';
}

/** "Personagens" ou "Pessoas" (vida real). */
export function castLabel(genre: BookGenre | null | undefined): string {
  return genre && REAL_LIFE.has(genre) ? translate('books.bookLabels.pessoas') : translate('books.bookDetail.personagens');
}

/** "Linha do tempo" ou "Cronologia" (vida real). */
export function timelineLabel(genre: BookGenre | null | undefined): string {
  return genre && REAL_LIFE.has(genre) ? translate('books.bookLabels.cronologia') : translate('books.bookDetail.linhaDoTempo');
}
