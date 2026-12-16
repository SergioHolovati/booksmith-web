/** Bíblia do universo: personagens, lugares, lore, linha do tempo, relações e continuidade. */

// ===== Bíblia do Universo =====

export type CharacterRole = 'protagonist' | 'antagonist' | 'supporting' | 'minor';

/** Ficha do personagem (§4.3 do produto). Todos os campos são opcionais. */
export interface CharacterSheet {
  role?: CharacterRole;
  age?: string;
  birthday?: string;
  occupation?: string;
  personality?: string;
  voice?: string;
  fears?: string;
  desires?: string;
  secrets?: string;
  backstory?: string;
  notes?: string;
}

/** Valores do formulário de aparência: texto (opção ou livre), lista ou número. */
export type AppearanceValue = string | string[] | number;
export type AppearanceValues = Record<string, AppearanceValue>;

export interface CharacterSummary {
  id: string;
  name: string;
  aliases: string[];
  role: CharacterRole | null;
  /** Ex.: "Olhos verdes, cabelo ruivo, cacheado". */
  appearanceSummary: string;
  /** Retrato escolhido na biblioteca de imagens. */
  portraitUrl: string | null;
  updatedAt: string;
}

export interface Character {
  id: string;
  universeId: string;
  name: string;
  aliases: string[];
  sheet: CharacterSheet;
  appearance: AppearanceValues;
  appearanceFormVersion: number;
  appearanceSummary: string;
  portraitId: string | null;
  portraitUrl: string | null;
  /** Valores dos campos próprios do autor (chaves de {@link CustomFieldDefinition}). */
  custom: AppearanceValues;
  version: number;
  updatedAt: string;
}

/** Personagem achado no livro que ainda não tem ficha (sugestão da IA; nada é criado sem o autor). */
export interface CharacterSuggestion {
  name: string;
  aliases: string[];
  role: CharacterRole;
  age: string;
  occupation: string;
  summary: string;
  /** Só o que o texto diz: chave do campo da aparência → valor (o app casa com as opções). */
  appearance: { field: string; value: string }[];
  /** Quantas vezes o nome (e os apelidos) aparece no livro. */
  mentions: number;
}

/** Acontecimento proposto pela IA para a linha do tempo, com os ids das fichas já resolvidos. */
export interface TimelineSuggestion {
  title: string;
  whenLabel: string;
  description: string;
  chapterId: string | null;
  chapter: number;
  chapterTitle: string;
  characterIds: string[];
  characterNames: string[];
  placeId: string | null;
  placeName: string;
}

export interface TimelineSuggestions {
  universeId: string;
  suggestions: TimelineSuggestion[];
  /** Capítulos lidos (0: o personagem não aparece no livro, e a IA nem foi chamada). */
  analyzedChapters: number;
  /** O livro passou do limite e só o começo foi lido. */
  partial: boolean;
  remaining: number;
}

/** Parágrafo do ditado pontuado pela IA (`index` na ordem enviada). */
export interface PunctuatedParagraph {
  index: number;
  text: string;
}

export interface Punctuation {
  paragraphs: PunctuatedParagraph[];
  remaining: number;
}

/** O texto tirado das fotos (Markdown: "# " nos títulos, linha em branco entre estrofes ou parágrafos). */
export interface Transcription {
  text: string;
  /** Trechos que a IA não leu com certeza, como ficaram no texto. */
  doubts: string[];
  remaining: number;
}

export interface CharacterSuggestions {
  suggestions: CharacterSuggestion[];
  /** Quantos nomes novos o app achou no texto (0: nada novo, e a IA nem foi chamada). */
  analyzed: number;
  remaining: number;
}

export interface CharacterUpdate {
  version: number;
  name: string;
  aliases: string[];
  sheet: CharacterSheet;
  appearance: AppearanceValues;
  custom?: AppearanceValues;
}

/**
 * Campos próprios do autor, por tipo de ficha: "character", "place" e cada tipo do mundo ("creature"...). Mesmo
 * formato dos formulários da API; chaves e valores das opções são gerados pelo servidor.
 */
export type CustomFieldDefinition = Partial<Record<string, AppearanceField[]>>;

/** Campo em edição na tela de campos próprios: sem chave ainda, se é novo. */
export interface CustomFieldDraft {
  key?: string;
  label: string;
  type: 'text' | 'longtext' | 'choice' | 'multi' | 'scale';
  options?: { value?: string; label: string }[];
  allowCustom?: boolean;
  poles?: [string, string];
}

/** Definição do formulário de aparência, servida pela API (§12.1): o app monta a tela a partir dela. */
export interface AppearanceFormDefinition {
  id: string;
  version: number;
  tabs: AppearanceTab[];
}

/** Seção do montador de personagem a que a aba pertence. */
export type AppearanceGroup = 'appearance' | 'personality';

export interface AppearanceTab {
  key: string;
  label: string;
  group?: AppearanceGroup;
  /** Explicação curta mostrada no alto da aba. */
  help?: string;
  fields: AppearanceField[];
}

/** {@code meters}: medida em metros, guardada como "1.78m" (a altura). */
export type AppearanceFieldType = 'choice' | 'multi' | 'color' | 'scale' | 'meters' | 'text' | 'longtext';

export interface AppearanceField {
  key: string;
  label: string;
  type: AppearanceFieldType;
  options?: AppearanceOption[];
  allowCustom?: boolean;
  min?: number;
  max?: number;
  /** Rótulos da escala, do mínimo ao máximo. */
  labels?: string[];
  /** Escala de temperamento: os dois polos, mostrados nas pontas do controle ("Introvertido", "Extrovertido"). */
  poles?: [string, string];
  placeholder?: string;
  help?: string;
}

export interface AppearanceOption {
  value: string;
  label: string;
  hex?: string;
}

export type PlaceType =
  | 'city' | 'town' | 'neighborhood' | 'building' | 'home' | 'school' | 'workplace' | 'shop' | 'nature'
  | 'water' | 'mountain' | 'realm' | 'region' | 'planet' | 'vehicle' | 'other';

/** Ficha do lugar (§4.2 do produto). {@code parentId}: o lugar que contém este ("dentro de"). */
export interface PlaceSheet {
  type?: PlaceType;
  parentId?: string;
  location?: string;
  description?: string;
  atmosphere?: string;
  rules?: string;
  history?: string;
  notes?: string;
}

export interface PlaceSummary {
  id: string;
  name: string;
  aliases: string[];
  type: PlaceType | null;
  parentId: string | null;
  parentName: string | null;
  excerpt: string | null;
  /** Posição no mapa do universo (0 a 1), para lugares criados a partir do mapa gerado. */
  mapX: number | null;
  mapY: number | null;
  portraitUrl: string | null;
  updatedAt: string;
}

export interface Place {
  id: string;
  universeId: string;
  name: string;
  aliases: string[];
  sheet: PlaceSheet;
  mapX: number | null;
  mapY: number | null;
  portraitId: string | null;
  portraitUrl: string | null;
  custom: AppearanceValues;
  version: number;
  updatedAt: string;
}

/** Um lugar do mapa gerado, para criar em lote. `key` e `parentKey` ligam os itens do mesmo lote. */
export interface MapPlace {
  key: string;
  name: string;
  type: PlaceType;
  parentKey: string | null;
  x: number;
  y: number;
  description: string | null;
  atmosphere: string | null;
}

export interface MapImport {
  created: number;
  /** Nomes que já existiam no universo e não foram criados de novo. */
  skipped: string[];
}

/** Contexto do mundo: religião, sistema político, idioma ou organização. */
export type LoreType = 'religion' | 'government' | 'language' | 'organization' | 'creature' | 'object' | 'term';

export interface LoreTypeDefinition {
  label: string;
  plural: string;
  /** Ícone PrimeIcons, sem o prefixo "pi " ("pi-sun"). */
  icon: string;
  /** Texto do botão de criar ("Criar religião"). */
  add: string;
  help: string;
  summaryField: string;
  fields: AppearanceField[];
}

/** Fichas do contexto do mundo, servidas pela API (`GET /forms/lore`). */
export interface LoreDefinition {
  id: string;
  version: number;
  types: Record<LoreType, LoreTypeDefinition>;
}

export interface PlaceRef {
  id: string;
  name: string;
}

export interface LoreSummary {
  id: string;
  type: LoreType;
  name: string;
  aliases: string[];
  summary: string | null;
  places: PlaceRef[];
  updatedAt: string;
}

export interface Lore {
  id: string;
  universeId: string;
  type: LoreType;
  name: string;
  aliases: string[];
  values: AppearanceValues;
  places: PlaceRef[];
  custom: AppearanceValues;
  version: number;
  updatedAt: string;
}

export interface LoreUpdate {
  version: number;
  name: string;
  aliases: string[];
  values: AppearanceValues;
  placeIds: string[];
  custom?: AppearanceValues;
}

/** Item do mundo gerado com o mapa; os lugares vão pelo nome. */
export interface LoreDraft {
  type: LoreType;
  name: string;
  values: AppearanceValues;
  placeNames: string[];
}

export interface LoreImport {
  created: number;
  skipped: string[];
}

export interface PlaceUpdate {
  version: number;
  name: string;
  aliases: string[];
  sheet: PlaceSheet;
  custom?: AppearanceValues;
}

// ===== Linha do tempo =====

export interface EntityRef {
  id: string;
  name: string;
}

export interface TimelineEvent {
  id: string;
  universeId: string;
  title: string;
  /** "Verão de 1999", "Três dias depois". */
  whenLabel: string | null;
  description: string | null;
  chapterId: string | null;
  place: EntityRef | null;
  characters: EntityRef[];
  kind: EventKind | null;
  /** Data no calendário do mundo; nula quando só há o "quando" em texto. */
  date: WorldDate | null;
  /** "12 de Brumal de 312 E.C.", calculado pela API com o calendário do universo. */
  dateLabel: string | null;
  /** Idade de cada personagem do evento, a partir do nascimento dele na linha do tempo. */
  ages: { id: string; name: string; years: number }[];
  /** Fichas do mundo envolvidas (religiões, governos, organizações, objetos…). */
  lore: EntityRef[];
  version: number;
  updatedAt: string;
}

export type EventKind =
  | 'birth'
  | 'death'
  | 'war'
  | 'battle'
  | 'founding'
  | 'coronation'
  | 'treaty'
  | 'catastrophe'
  | 'discovery'
  | 'journey'
  | 'wedding';

export interface TimelineEventUpdate {
  version: number;
  title: string;
  whenLabel: string | null;
  description: string | null;
  chapterId: string | null;
  placeId: string | null;
  characterIds: string[];
  kind: EventKind | null;
  date: WorldDate | null;
  loreIds: string[];
}

/** Data no calendário do mundo: ano obrigatório; mês e dia, opcionais. */
export interface WorldDate {
  era: string;
  year: number;
  month?: number | null;
  day?: number | null;
}

export interface CalendarEra {
  key: string;
  name: string;
  abbreviation: string;
  /** Duração em anos; nula só na última era (a atual). */
  years: number | null;
}

/** Calendário do mundo (§4.2 do produto). Sem um definido, a API devolve o nosso. */
export interface WorldCalendar {
  eras: CalendarEra[];
  months: { name: string; days: number }[];
  weekdays: string[];
}

// ===== Relações entre personagens =====

export type RelationKind =
  | 'parent'
  | 'sibling'
  | 'spouse'
  | 'romance'
  | 'friend'
  | 'mentor'
  | 'rival'
  | 'enemy'
  | 'ally'
  | 'serves'
  | 'other';

export interface Relation {
  id: string;
  universeId: string;
  from: EntityRef;
  to: EntityRef;
  kind: RelationKind;
  /** O tipo lê de `from` para `to` ("é mãe de"); senão vale para os dois lados. */
  directed: boolean;
  description: string | null;
  /** Eventos da linha do tempo em que a relação começa e termina. */
  since: EntityRef | null;
  until: EntityRef | null;
  version: number;
  updatedAt: string;
}

export interface RelationRequest {
  fromId: string;
  toId: string;
  kind: RelationKind;
  description: string | null;
  sinceEventId: string | null;
  untilEventId: string | null;
}

export interface UpdateRelationRequest extends RelationRequest {
  version: number;
}

// ===== Continuidade =====

export type AlertStatus = 'open' | 'fixed' | 'ignored' | 'intentional';

export interface AlertEvidence {
  chapterId: string;
  chapterTitle: string;
  blockId: string | null;
  quote: string;
  /** Parte da citação a destacar ("azuis", "Kaell"). */
  highlight: string;
}

export interface ContinuityAlert {
  id: string;
  type: 'attribute' | 'naming';
  severity: 'low' | 'medium' | 'high';
  confidence: number;
  message: string;
  evidence: AlertEvidence[];
  status: AlertStatus;
  createdAt: string;
}

export interface ContinuityOverview {
  lastAnalysis: { analyzedAt: string; chapters: number; entities: number } | null;
  alerts: ContinuityAlert[];
  /** O que a análise atual verifica, para a tela explicar. */
  checks: string[];
  /** Só na resposta de uma análise. */
  created: number | null;
  fixed: number | null;
}
