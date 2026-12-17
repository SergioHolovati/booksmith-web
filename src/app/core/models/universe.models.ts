import type { AppearanceField, AppearanceTab, AppearanceValue, AppearanceValues } from './world.models';

/** Universo: o universo do livro, a biblioteca de imagens e a lixeira. */

/**
 * Como os livros se agrupam (V87): `book` é o caderno de um livro avulso (fichas, notas e imagens dele, sem aparecer
 * como agrupamento); `universe` é um mundo inventado; `series`, livros em sequência com as mesmas pessoas;
 * `collection`, livros do mesmo tema sem enredo em comum (Matemática 1, 2 e 3).
 */
export type UniverseKind = 'book' | 'universe' | 'series' | 'collection';
/** Os jeitos de juntar livros (o caderno do livro avulso não é um deles). */
export type GroupKind = Exclude<UniverseKind, 'book'>;
export const GROUP_KINDS: readonly GroupKind[] = ['universe', 'series', 'collection'];
/** Legado da V80: não é mais usado. */
export type SeriesGenre = string;

/** Onde o livro está ("Faz parte de"): o caderno dele ou um agrupamento, com os outros livros e as fichas. */
export interface BookGroup {
  universeId: string;
  kind: UniverseKind;
  name: string;
  otherBooks: { id: string; title: string }[];
  /** Só quando há outros livros: as fichas do agrupamento; `appears` = aparece no texto deste livro. */
  sheets: { id: string; kind: string; name: string; appears: boolean }[];
}

/** Universo do autor (§4.2 do produto): uma série inteira pode compartilhar um. */
export interface Universe {
  id: string;
  name: string;
  /** Começo da premissa, se o autor já escreveu uma no construtor. */
  premise: string | null;
  mapUrl: string | null;
  characterCount: number;
  placeCount: number;
  eventCount: number;
  magicCount: number;
  lawCount: number;
  createdAt: string;
  kind: UniverseKind;
  seriesGenre: SeriesGenre | null;
}

/** Item de uma coleção do construtor (um sistema de magia, uma lei): id estável + valores dos campos. */
export type UniverseItem = { id: string } & AppearanceValues;

/** Conteúdo do construtor: campos simples e, nas coleções (`magic`, `laws`), listas de itens. */
export type UniverseDetails = Record<string, AppearanceValue | UniverseItem[]>;

/** Semente e ajustes do gerador de mapa (o mapa é refeito igual a partir deles). */
export interface MapGeneratorSettings {
  version: number;
  seed: string;
  size: 'small' | 'medium' | 'large';
  land: 'little' | 'medium' | 'much';
  countries: number;
  climate: 'cold' | 'temperate' | 'hot' | 'varied';
  style: 'atlas' | 'parchment';
}

export interface UniverseDetail {
  id: string;
  name: string;
  details: UniverseDetails;
  formVersion: number;
  mapUrl: string | null;
  /** Presente quando o mapa foi gerado no app. */
  mapGenerator: MapGeneratorSettings | null;
  version: number;
  characterCount: number;
  placeCount: number;
  eventCount: number;
  createdAt: string;
  updatedAt: string;
  kind: UniverseKind;
  seriesGenre: SeriesGenre | null;
}

/** Um passo do construtor de universo (Ideia, Mundo, Mapa, Magia…). */
export interface UniverseStep extends AppearanceTab {
  /** Passo com uma lista de itens (sistemas de magia, leis). */
  collection?: string;
  /** Passo com a imagem do mapa. */
  map?: boolean;
}

export interface UniverseCollection {
  label: string;
  /** Texto do botão de criar ("Criar magia"). */
  add: string;
  /** Campo que dá nome ao item na lista. */
  titleField: string;
  max: number;
  fields: AppearanceField[];
}

export interface UniverseBuilderDefinition {
  id: string;
  version: number;
  tabs: UniverseStep[];
  collections: Record<string, UniverseCollection>;
}

/** Resultado de levar um livro para outro universo. */
export interface UniverseMove {
  universeId: string;
  /** O universo antigo (só deste livro) foi juntado ao novo, com tudo o que tinha. */
  merged: boolean;
  /** Personagens e lugares com o mesmo nome nos dois universos: o autor decide o que fazer. */
  duplicateNames: string[];
}

// ===== Biblioteca de imagens =====

export interface ImageLink {
  id: string;
  name: string;
  kind: 'character' | 'place' | 'lore';
}

export interface UniverseImage {
  id: string;
  universeId: string;
  url: string;
  contentType: string;
  bytes: number;
  caption: string | null;
  /** Personagens, lugares e fichas do mundo que aparecem na imagem. */
  entities: ImageLink[];
  version: number;
  createdAt: string;
  /** Gerada pelo Estúdio Visual (IA). */
  aiGenerated: boolean;
}

export interface Portrait {
  entityId: string;
  imageId: string | null;
  url: string | null;
}

/** Item da lixeira do universo: personagem, lugar, ficha do mundo, evento, relação ou imagem. */
export interface UniverseTrashItem {
  type: 'CHARACTER' | 'PLACE' | 'LORE' | 'EVENT' | 'RELATION' | 'IMAGE';
  id: string;
  title: string;
  universeId: string;
  universeName: string | null;
  deletedAt: string;
  expiresAt: string;
}

export interface TrashItem {
  type: 'BOOK' | 'CHAPTER';
  id: string;
  title: string;
  bookId: string;
  bookTitle: string;
  wordCount: number | null;
  deletedAt: string;
  /** Quando o item será apagado de vez. */
  expiresAt: string;
}
