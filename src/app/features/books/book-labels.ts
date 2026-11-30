import { AgeRating, BookGenre, BookKind, BookLanguage, BookStatus } from '../../core/models/api.models';

/** Classificação indicativa do livro, de Livre a 18 (as mesmas faixas da Estante). */
export const AGE_RATINGS: AgeRating[] = ['L', '10', '12', '14', '16', '18'];

export const AGE_RATING_LABEL: Record<AgeRating, string> = {
  L: 'Livre',
  '10': '10 anos',
  '12': '12 anos',
  '14': '14 anos',
  '16': '16 anos',
  '18': '18 anos',
};

export const AGE_RATING_HINT: Record<AgeRating, string> = {
  L: 'Para todas as idades.',
  '10': 'Violência leve, sustos, temas um pouco mais pesados.',
  '12': 'Violência moderada, luto, palavrões leves.',
  '14': 'Violência mais forte, temas sensíveis, romance com insinuação.',
  '16': 'Violência intensa, drogas, temas adultos, sexo só sugerido.',
  '18': 'Violência extrema e temas adultos. Cena sexual descrita não é aceita em nenhuma faixa.',
};

export const STATUS_LABEL: Record<BookStatus, string> = {
  DRAFT: 'Rascunho',
  WRITING: 'Escrevendo',
  COMPLETE: 'Concluído',
};

export const LANGUAGE_LABEL: Record<BookLanguage, string> = {
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
  en: 'Inglês',
  es: 'Espanhol',
};

export const KIND_LABEL: Record<BookKind, string> = {
  ORIGINAL: 'Original',
  FANFIC: 'Fanfic',
};

export const GENRE_LABEL: Record<BookGenre, string> = {
  FICTION: 'Ficção (romance, conto, fanfic)',
  CHILDREN: 'Infantil ilustrado',
  CHRISTIAN: 'Cristão / devocional',
  SELF_HELP: 'Autoajuda',
  SPIRITUAL: 'Espiritualidade',
  EDUCATIONAL: 'Didático',
  OTHER: 'Outro',
};

/** O livro infantil ilustrado: cada capítulo é uma página, com a ilustração de fundo e o texto por cima. */
export function isPictureBook(genre: BookGenre | null | undefined): boolean {
  return genre === 'CHILDREN';
}

/** Personagens e lugares: ficção, infantil (o personagem guia a ilustração) e "outro". */
export function hasCast(genre: BookGenre | null | undefined): boolean {
  return !genre || genre === 'FICTION' || genre === 'CHILDREN' || genre === 'OTHER';
}

/** Linha do tempo e continuidade (furos de enredo): só onde há enredo longo. */
export function hasPlotTools(genre: BookGenre | null | undefined): boolean {
  return !genre || genre === 'FICTION' || genre === 'OTHER';
}
