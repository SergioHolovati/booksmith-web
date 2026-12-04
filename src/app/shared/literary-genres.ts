import { translate } from '../core/i18n/i18n';
import type { TranslationKey } from '../core/i18n/types';

/** Os gêneros literários do livro (espelho de LiteraryGenres do servidor): até 3, filtro da Estante. */
export const LITERARY_GENRES = [
  'romance', 'thriller', 'fantasy', 'horror', 'mystery', 'scifi', 'dystopia', 'adventure', 'drama', 'comedy',
  'historical', 'biography', 'self_help', 'religion', 'poetry', 'young_adult',
] as const;

export type LiteraryGenre = (typeof LITERARY_GENRES)[number];

export const MAX_LITERARY_GENRES = 3;

export function genreLabel(code: string): string {
  return (LITERARY_GENRES as readonly string[]).includes(code)
    ? translate(`books.literaryGenres.${code}` as TranslationKey) : code;
}

/** Liga ou desliga um gênero; com 3 marcados, o quarto não entra. */
export function toggleGenre(chosen: string[], code: string): string[] {
  if (chosen.includes(code)) {
    return chosen.filter((g) => g !== code);
  }
  return chosen.length >= MAX_LITERARY_GENRES ? chosen : [...chosen, code];
}

/**
 * Fandoms para sugerir no formulário da fanfic (obras de ficção; quem escreve pode digitar qualquer outro). Os que já
 * têm obras na Estante vêm antes, pela API.
 */
export const FANDOM_SUGGESTIONS = [
  'Harry Potter', 'Percy Jackson', 'Marvel', 'DC', 'Star Wars', 'O Senhor dos Anéis', 'Stranger Things', 'Naruto',
  'One Piece', 'Demon Slayer', 'Jujutsu Kaisen', 'Attack on Titan', 'My Hero Academia', 'Pokémon', 'Minecraft',
  'Genshin Impact', 'Jogos Vorazes', 'Crepúsculo', 'Wandinha', 'The Witcher',
];

/** As sugestões da Estante primeiro, depois as fixas, sem repetir (ignorando maiúsculas). */
export function mergeFandoms(fromShelf: string[], fixed: string[] = FANDOM_SUGGESTIONS): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...fromShelf, ...fixed]) {
    const key = name.trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(name.trim());
    }
  }
  return out;
}
