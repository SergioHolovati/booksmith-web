/** Livro: dados, páginas, capa, diagramação e impressão. */

export type BookKind = 'ORIGINAL' | 'FANFIC';
/** Gênero: decide as ferramentas e, no infantil, o modo livro ilustrado (cada capítulo é uma página). */
/** O tipo do livro (catálogo em booksmith/src/main/resources/book-types/). */
export type BookGenre = 'FICTION' | 'SHORT_STORIES' | 'CHILDREN' | 'POETRY' | 'CORDEL' | 'BIOGRAPHY' | 'AUTOBIOGRAPHY'
  | 'MEMOIR' | 'DIARY' | 'REPORTAGE' | 'SELF_HELP' | 'ESSAY' | 'CHRISTIAN' | 'SPIRITUAL' | 'EDUCATIONAL' | 'ACADEMIC'
  | 'MANUAL' | 'RECIPES' | 'OTHER';

/** Um texto nos dois idiomas do app. */
export type LocalizedText = Record<'pt' | 'en', string>;

/** Uma revisão ou ideia da IA do tipo do livro. */
export interface BookTypeItem {
  id: string;
  label: LocalizedText;
  hint: Partial<LocalizedText>;
  /** Só nas ideias: ideas ou questions. */
  mode: 'ideas' | 'questions' | null;
}

/** O que cada tipo de livro mostra e o que a IA confere (GET /book-types). */
export interface BookTypeInfo {
  id: BookGenre;
  family: string;
  label: LocalizedText;
  description: Partial<LocalizedText>;
  unit: LocalizedText;
  datedUnit: boolean;
  verse: boolean;
  pictureBook: boolean;
  tools: { cast: boolean; places: boolean; timeline: boolean };
  names: Partial<Record<'characters' | 'timeline', LocalizedText>>;
  groups: string[];
  reviews: BookTypeItem[];
  ideas: BookTypeItem[];
  /** Formas de poema (só nos livros em verso): o editor confere versos, estrofes, métrica e rimas. */
  forms?: BookTypeForm[];
}

/** Uma forma de poema do catálogo: soneto, haicai, sextilha… Listas vazias e zero = livre. */
export interface BookTypeForm {
  id: string;
  label: LocalizedText;
  description: Partial<LocalizedText>;
  stanzas: number[];
  stanza: number;
  meter: number[];
  rhyme: string[];
}

/** Desenho de uma página do livro ilustrado (espelho do PageDesign do servidor). */
export interface PageDesign {
  /** Ilustração de fundo (biblioteca do universo); null = só a cor. */
  imageId: string | null;
  /** #rrggbb */
  background: string;
  /** free: onde o autor arrastou (x, y, w). */
  text: 'top' | 'middle' | 'bottom' | 'free' | 'none';
  align: 'left' | 'center' | 'right';
  size: 's' | 'm' | 'l' | 'xl';
  color: 'dark' | 'light';
  band: boolean;
  spread: boolean;
  textSide: 'left' | 'right';
  /** Texto livre: borda esquerda, topo e largura da caixa, em % da página (na dupla, do livro aberto). */
  x: number;
  y: number;
  w: number;
  /** Zoom da ilustração de fundo (1 cobre a página; 0,3 a 4) e onde fica o centro dela, em % da página. */
  zoom: number;
  imageX: number;
  imageY: number;
  /** Fonte só desta página (id do catálogo); null = a do livro. */
  font?: string | null;
  /** Névoa: a arte clareia atrás do texto, com a borda esfumada (no lugar da faixa). */
  haze?: boolean;
  /** Desfoque: a arte borrada atrás do texto, com a borda esfumada (no lugar da faixa e da névoa). */
  blur?: boolean;
  /** Altura da névoa ou do desfoque: 1 (padrão) a 4 vezes, para cima e para baixo do texto. */
  backdropHeight?: number;
  /** Os blocos de texto a mais (o primeiro é a própria página); no texto, a quebra de bloco separa um do outro. */
  boxes?: TextBox[];
}

/** Um bloco de texto a mais na página: sempre onde o autor arrastou, com letra, cor, fonte e fundo próprios. */
export interface TextBox {
  x: number;
  y: number;
  w: number;
  size: PageDesign['size'];
  align: PageDesign['align'];
  color: PageDesign['color'];
  font?: string | null;
  band: boolean;
  haze?: boolean;
  blur?: boolean;
  backdropHeight?: number;
}

/** Uma página do livro ilustrado, para organizar vendo as miniaturas. */
/**
 * Livro ilustrado: uma página que o Booksmith gera (folha de rosto, créditos, dedicatória, sobre o autor…), com o
 * lugar entre as páginas da história ('start', 'end' ou o id da página que vem antes) e o fundo só dela.
 */
export interface ExtraPage {
  key: ExtraPageKey;
  after: string | null;
  imageId: string | null;
  color: string | null;
}

export type ExtraPageKey =
  | 'cover' | 'credits' | 'title' | 'dedication' | 'epigraph' | 'acknowledgments' | 'about' | 'colophon';

/**
 * Livro de texto: página só com uma ilustração. Lugar: 'start' (antes da folha de rosto), 'front' (antes do primeiro
 * capítulo), o id do capítulo que vem antes, ou 'end' (no fim do livro).
 */
export interface ArtPage {
  key: 'illustration';
  id: string;
  after: string;
  imageId: string;
  color: null;
  /** Até a borda (cobre a página); senão inteira dentro das margens. */
  bleed: boolean;
}

/** Um trecho do livro de texto no PDF: onde começa e quantas páginas tem. */
export interface PageMapBlock {
  kind: 'cover' | 'title' | 'front' | 'toc' | 'chapter' | 'illustration' | 'back';
  /** A página ('dedication', 'about-author'…), o id do capítulo ou o da página de ilustração. */
  ref: string | null;
  title: string;
  firstPage: number;
  pageCount: number;
}

export interface PageMap {
  pageCount: number;
  blocks: PageMapBlock[];
}

export interface PagePreview {
  id: string;
  title: string;
  page: PageDesign;
  paragraphs: string[];
  /** Os parágrafos de cada bloco de texto. */
  blocks?: string[][];
}
export type BookStatus = 'DRAFT' | 'WRITING' | 'COMPLETE';
/** Tag BCP 47 do idioma do livro (orienta o corretor ortográfico do navegador). */
export type BookLanguage = 'pt-BR' | 'pt-PT' | 'en' | 'es';

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface BookSummary {
  id: string;
  title: string;
  synopsis: string | null;
  kind: BookKind;
  fandom: string | null;
  language: BookLanguage;
  coverUrl: string | null;
  status: BookStatus;
  /** Livros do mesmo universo compartilham personagens, lugares e linha do tempo. */
  universeId: string;
  chapterCount: number;
  wordCount: number;
  updatedAt: string;
  genre: BookGenre;
  /** null nos livros criados antes da classificação (o app pede ao abrir). */
  ageRating: AgeRating | null;
  /** Gêneros literários (até 3; ver shared/literary-genres). */
  literaryGenres?: string[];
}

/** Classificação indicativa do livro (as mesmas faixas da Estante). */
export type AgeRating = 'L' | '10' | '12' | '14' | '16' | '18';

export interface ChapterSummary {
  id: string;
  title: string;
  position: number;
  wordCount: number;
  version: number;
  updatedAt: string;
  /** Este capítulo abre uma parte do livro ("Parte I — A partida"); null = continua a anterior. */
  partTitle: string | null;
  /** No livro ilustrado, o desenho da página. */
  page: PageDesign;
  /** Marcado como concluído pelo autor; null = em escrita. */
  completedAt: string | null;
  /** O plano do capítulo (o que deve acontecer nele); null = sem plano. */
  plan?: string | null;
}

/** Palavras de um capítulo para a capa com IA abrir (ou o capítulo marcado como concluído); igual à API. */
export const COVER_MIN_WORDS = 500;

export interface BookDetail {
  id: string;
  title: string;
  synopsis: string | null;
  kind: BookKind;
  fandom: string | null;
  language: BookLanguage;
  coverUrl: string | null;
  status: BookStatus;
  /** Universo do livro: personagens e, depois, lugares, linha do tempo e regras. */
  universeId: string;
  genre: BookGenre;
  /** Livro de páginas (o infantil, ou o livro pronto em PDF): cada capítulo é uma página. */
  pictureBook: boolean;
  /** null nos livros criados antes da classificação (o app pede ao abrir). */
  ageRating: AgeRating | null;
  /** Gêneros literários (até 3; ver shared/literary-genres). */
  literaryGenres?: string[];
  createdAt: string;
  updatedAt: string;
  chapters: ChapterSummary[];
  /** Páginas antes e depois da história; null = a página não sai no livro. */
  pages: BookPages;
  /** Diagramação do PDF. */
  layout: BookLayout;
  /** Desenho da capa feita no editor; null = a capa não foi feita nele. */
  coverDesign: CoverDesign | null;
  /** Capa feita fora do app e importada em PDF; null = sem PDF. */
  coverPdf: CoverPdf | null;
  /** Guia de publicação: destino, ISBNs, palavras-chave e passos feitos. */
  publishing: Publishing;
}

export type PublishingDestination = 'kdp' | 'clube' | 'uiclap' | 'grafica';

/** Passos que o autor marca como feitos (o app não tem como conferir). */
export type PublishingStep = 'conta' | 'isbn-kdp' | 'ficha' | 'envio' | 'prova' | 'preco' | 'deposito';

/** O ISBN do impresso sai nos créditos do PDF; o do e-book, nos créditos e no identificador do ePub. */
export interface Publishing {
  destination: PublishingDestination | null;
  isbnPrint: string | null;
  isbnEbook: string | null;
  /** Até 7 (os campos do KDP). */
  keywords: string[];
  done: PublishingStep[];
}

/** Capa importada em PDF: só a frente (página em pé) ou a capa aberta (deitada). */
export interface CoverPdf {
  url: string;
  kind: 'front' | 'wrap';
  /** A página inteira (com as marcas de corte, se houver). */
  widthMm: number;
  heightMm: number;
  fileName: string;
  /** O tamanho do livro para o qual a capa foi feita (informado ou lido do PDF); null quando não se sabe. */
  trim?: string | null;
  /** A lombada medida (capa aberta). */
  spineMm?: number | null;
  bleedMm?: number | null;
  /** A margem das marcas de corte em volta da sangria (sai no PDF entregue). */
  marksMm?: number | null;
}

/** Escolhas da capa feita no editor (a imagem é desenhada no aparelho). */
export interface CoverDesign {
  template: 'classic' | 'band' | 'minimal';
  backgroundColor: string;
  /** Imagem da biblioteca do universo no fundo. */
  imageId: string | null;
  /** Quanto a imagem escurece, de 0 a 70. */
  shade: number;
  title: string;
  subtitle: string | null;
  author: string | null;
  font: 'serif' | 'sans';
  titleSize: 's' | 'm' | 'l';
  textColor: string;
  accentColor: string;
  /** Texto da contracapa (capa para gráfica); uma linha por parágrafo. */
  backText?: string | null;
  /** Contracapa: imagem de fundo (biblioteca) e quanto escurece (0 a 70). */
  backImageId?: string | null;
  backShade?: number;
  /** Contracapa: a foto de quem escreveu (a das Páginas do livro) e uma mini biografia. */
  backPhoto?: boolean;
  backBio?: string | null;
  /** Contracapa: código de barras do ISBN do impresso (padrão: sim, quando há ISBN). */
  barcode?: boolean;
  /** Orelha da frente (capa com orelhas): em geral, a sinopse. */
  flapText?: string | null;
  /** Título, subtítulo e autor escritos na frente (padrão: sim); não, quando a imagem já traz o título. */
  frontText?: boolean;
}

export type PrintProfile = 'kdp-white' | 'kdp-cream' | 'kdp-color-premium' | 'custom';

/** Medidas da capa aberta para gráfica, em mm. */
export interface PrintCoverSpec {
  profile: PrintProfile;
  /** Largura de cada orelha, em mm (0 = sem orelhas). */
  flapMm?: number;
  /** Páginas do miolo (o PDF diagramado, sem a página da capa). */
  pages: number;
  trimWidthMm: number;
  trimHeightMm: number;
  spineMm: number;
  bleedMm: number;
  widthMm: number;
  heightMm: number;
  /** Cabe texto na lombada. */
  spineText: boolean;
  warnings: string[];
  /** A capa importada em PDF, se houver, e (na capa aberta) se as medidas batem. */
  imported: 'front' | 'wrap' | null;
  importedWidthMm: number | null;
  importedHeightMm: number | null;
  importedFits: boolean | null;
  /** O tamanho do livro da capa importada, a lombada dela e a margem das marcas de corte, quando se sabe. */
  importedTrim: string | null;
  importedSpineMm: number | null;
  importedMarksMm: number | null;
}

/** Diagramação do PDF (as opções estão em book-layout). */
export type BookTrim =
  | 'a5' | '14x21' | '16x23' | '17x24' | '6x9'
  | '15x15' | '20x20' | '21x21' | '25x25' | '8.5x8.5' | '8.25x8.25'
  | '21x15' | '25x20' | '28x21' | '8.25x6'
  | 'custom';

export interface BookLayout {
  trim: BookTrim;
  fontSize: number;
  leading: 'compact' | 'normal' | 'airy';
  margins: 'narrow' | 'normal' | 'wide';
  chapterStyle: 'classic' | 'modern' | 'simple';
  sceneBreak: 'asterisks' | 'asterism' | 'diamond' | 'dots' | 'space';
  /** Só no tamanho personalizado (trim = custom), em mm. */
  customWidthMm: number | null;
  customHeightMm: number | null;
  /** Sangria do miolo para a gráfica (3,2 mm na borda de fora, em cima e embaixo). */
  bleed: boolean;
  /** Livro ilustrado: o Booksmith gera a folha de rosto, créditos e dedicatória (senão o autor monta tudo). */
  autoPages: boolean;
  /** Livro ilustrado: número de página pequeno no canto. */
  pageNumbers: boolean;
  /** Modo páginas (o livro pronto importado em PDF): cada capítulo é uma página, em qualquer gênero. */
  fixedLayout: boolean;
  /** A fonte do texto (id do catálogo, core/fonts/book-fonts). */
  font: string;
  /** Livro ilustrado: a ilustração de fundo das páginas que o Booksmith gera (créditos, dedicatória…); null = a cor. */
  pagesImageId: string | null;
  /** A cor de fundo dessas páginas (#rrggbb). */
  pagesColor: string;
  /** Livro ilustrado: o PDF com as páginas lado a lado (o livro aberto numa folha), como muitas gráficas pedem. */
  spreadSheets: boolean;
  /** Ornamento nos quatro cantos das páginas dos capítulos (PDF do livro de texto). */
  /** Um desenho pronto ou `custom:<id>` (criado com IA, da biblioteca de ornamentos). */
  ornament: 'none' | 'classic' | 'floral' | 'deco' | 'leaves' | 'filigree' | 'vine' | 'arabesque' | `custom:${string}`;
}

/** O resultado da importação do livro pronto em PDF. */
export interface PdfImport {
  pages: number;
  spreads: number;
  widthMm: number;
  heightMm: number;
  bleed: boolean;
  chapters: string[];
}

/** Páginas do PDF como imagens (prévia), numeradas a partir de 1. */
/** Uma ilustração do texto no PDF diagramado: tamanho na página e DPI para impressão. */
export interface PrintCheckIllustration {
  imageId: string;
  chapter: string;
  caption: string;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
  dpi: number;
  /** Entra no PDF (WebP não entra: sai só a legenda). */
  printable: boolean;
  /** Onde ela fica: auto, small, medium, wide, page, bleed, spread. */
  size: string;
  /** Largura mínima, em pixels, para 300 DPI no mesmo tamanho na página. */
  minWidthPx: number;
  ok: boolean;
}

export interface PrintCheck {
  minDpi: number;
  textWidthMm: number;
  illustrations: PrintCheckIllustration[];
  /** Há ilustração até a borda (ou dupla) e a diagramação está sem sangria. */
  needsBleed: boolean;
  /** Livro ilustrado: a conferência das páginas para a gráfica. */
  pages: PrintPageCheck[];
  /** Livro ilustrado: quantas páginas o miolo impresso tem. */
  pageCount: number;
}

/** Um item da conferência para a gráfica: ok (pronto), warn (falta) ou info (opcional ou como vai sair). */
export interface PrintPageCheck {
  key: string;
  label: string;
  status: 'ok' | 'warn' | 'info';
  detail: string;
}

export interface LayoutPreview {
  pageCount: number;
  pages: { number: number; image: string }[];
}

/** Créditos, dedicatória, epígrafe, agradecimentos e "sobre" (texto simples: cada linha, um parágrafo). */
export interface BookPages {
  credits: string | null;
  dedication: string | null;
  epigraph: string | null;
  epigraphSource: string | null;
  acknowledgments: string | null;
  aboutAuthor: string | null;
  /** Título da página "sobre"; null = o nome de quem escreveu. */
  aboutAuthorTitle: string | null;
  /** Falsa folha de rosto: só o título, antes da folha de rosto. */
  halfTitle: boolean;
  /** Ficha catalográfica (CIP), no verso da folha de rosto. */
  catalogCard: string | null;
  /** Colofão: a última página. */
  colophon: string | null;
  /** Foto de quem escreveu (biblioteca do universo): na página "sobre" e na contracapa. */
  authorPhotoId: string | null;
}

export interface BookRequest {
  title: string;
  synopsis: string | null;
  kind: BookKind;
  fandom: string | null;
  status?: BookStatus;
  language?: BookLanguage;
  /** Data URL de uma imagem nova; omitir mantém a capa atual. */
  cover?: string | null;
  /** Só na criação: entrar num universo que já existe (série). Sem ele, o livro ganha um universo novo. */
  universeId?: string | null;
  genre?: BookGenre;
  /** Obrigatória ao criar; omitir na edição mantém a atual. */
  ageRating?: AgeRating;
  /** Até 3; omitir na edição mantém os atuais. */
  literaryGenres?: string[];
}
