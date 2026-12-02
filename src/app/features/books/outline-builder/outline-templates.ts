import { BookGenre } from '../../../core/models/api.models';
import { translate } from '../../../core/i18n/i18n';
import type { pt } from '../../../core/i18n/pt';

/** As palavras dos modelos de sumário (`books.outlineTemplates.words`). */
type OutlineWord = keyof (typeof pt)['books']['outlineTemplates']['words'];

/** Um modelo de estrutura: o texto do sumário que ele preenche (o autor ajusta antes de criar). */
export interface OutlineTemplate {
  id: string;
  name: string;
  hint: string;
  /** Gêneros em que o modelo aparece primeiro. */
  genres: BookGenre[];
  text: string;
}

/** Repete um bloco N vezes: "Dia {n}" → Dia 1, Dia 2… */
function repeat(times: number, block: (n: number) => string): string {
  return Array.from({ length: times }, (_, i) => block(i + 1)).join('\n');
}

const SECTIONS = (titles: string[]) => titles.map((t) => `  ${t}`).join('\n');

const word = (key: OutlineWord, n?: number) => translate(`books.outlineTemplates.words.${key}`, { n });

const devotional = (days: number) => `${word('foreword')}
${word('howToUseDevotional')}
${repeat(days, (n) => `${word('day', n)}\n${SECTIONS([word('keyVerse'), word('reflection'), word('prayer'), word('practiceToday')])}`)}
${word('conclusion')}`;

export const OUTLINE_TEMPLATES: OutlineTemplate[] = [
  {
    id: 'devocional-30',
    name: translate('books.outlineTemplates.names.devotional30'),
    hint: translate('books.outlineTemplates.cadaDiaComVersiculo'),
    genres: ['CHRISTIAN', 'SPIRITUAL'],
    text: devotional(30),
  },
  {
    id: 'devocional-40',
    name: translate('books.outlineTemplates.names.devotional40'),
    hint: translate('books.outlineTemplates.paraJornadasDe40'),
    genres: ['CHRISTIAN', 'SPIRITUAL'],
    text: devotional(40),
  },
  {
    id: 'estudo-biblico',
    name: translate('books.outlineTemplates.names.bibleStudy'),
    hint: translate('books.outlineTemplates.paraCelulasPequenosGrupos'),
    genres: ['CHRISTIAN'],
    text: `${word('foreword')}
${word('introduction')}
${repeat(8, (n) => `${word('lesson', n)}\n${SECTIONS([word('baseText'), word('study'), word('toReflect'), word('groupQuestions'), word('prayer')])}`)}
${word('conclusion')}`,
  },
  {
    id: 'cristao-partes',
    name: translate('books.outlineTemplates.names.christianParts'),
    hint: translate('books.outlineTemplates.apresentacaoIntroducaoPartesCom'),
    genres: ['CHRISTIAN', 'SPIRITUAL'],
    text: `${word('foreword')}
${word('introduction')}
${word('part', 1)}
${repeat(4, (n) => `${word('chapter', n)}\n${SECTIONS([`${n}.1`, `${n}.2`, `${n}.3`])}`)}
${word('part', 2)}
${repeat(4, (n) => `${word('chapter', n + 4)}\n${SECTIONS([`${n + 4}.1`, `${n + 4}.2`, `${n + 4}.3`])}`)}
${word('conclusion')}
${word('finalPrayer')}`,
  },
  {
    id: 'autoajuda',
    name: translate('books.outlineTemplates.names.selfHelp'),
    hint: translate('books.outlineTemplates.cadaCapituloComIdeia'),
    genres: ['SELF_HELP', 'SPIRITUAL'],
    text: `${word('introHowToUse')}
${repeat(10, (n) => `${word('chapter', n)}\n${SECTIONS([word('centralIdea'), word('aStory'), word('exercise'), word('chapterSummary')])}`)}
${word('conclusionPlan')}`,
  },
  {
    id: 'didatico',
    name: translate('books.outlineTemplates.names.educational'),
    hint: translate('books.outlineTemplates.unidadesComObjetivosConteudo'),
    genres: ['EDUCATIONAL'],
    text: `${word('foreword')}
${repeat(6, (n) => `${word('unit', n)}\n${SECTIONS([word('objectives'), word('content'), word('examples'), word('exercises'), word('summary')])}`)}
${word('answerKey')}
${word('glossary')}
${word('references')}`,
  },
  {
    id: 'romance',
    name: translate('books.outlineTemplates.names.novel'),
    hint: translate('books.outlineTemplates.prologoTresPartesE'),
    genres: ['FICTION', 'OTHER'],
    text: `${word('prologue')}
${word('part1Beginning')}
${repeat(6, (n) => word('chapter', n))}
${word('part2Middle')}
${repeat(8, (n) => word('chapter', n + 6))}
${word('part3End')}
${repeat(6, (n) => word('chapter', n + 14))}
${word('epilogue')}`,
  },
];

/** Os modelos, com os do gênero do livro primeiro. */
export function templatesFor(genre: BookGenre | null | undefined): OutlineTemplate[] {
  if (!genre) {
    return OUTLINE_TEMPLATES;
  }
  const mine = OUTLINE_TEMPLATES.filter((t) => t.genres.includes(genre));
  return [...mine, ...OUTLINE_TEMPLATES.filter((t) => !t.genres.includes(genre))];
}
