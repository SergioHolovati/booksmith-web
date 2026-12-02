import { BookDetail, PrintCheckIllustration, Publishing, PublishingDestination, PublishingStep } from '../../../core/models/api.models';
import { printCheckSummary } from '../print-check';
import { TRIM_GROUPS } from '../book-layout/book-layout';
import { appLocale, translate } from '../../../core/i18n/i18n';

/** Para onde o livro vai. O site abre numa aba nova; a gráfica é a que o autor escolher. */
export const DESTINATIONS: { value: PublishingDestination; label: string; hint: string; site: string | null }[] = [
  { value: 'kdp', label: translate('books.publishGuideSteps.amazonKdp'), hint: translate('books.publishGuideSteps.impressoEEBook'), site: 'https://kdp.amazon.com' },
  { value: 'clube', label: translate('books.publishGuideSteps.clubeDeAutores'), hint: translate('books.publishGuideSteps.impressaoSobDemandaE'), site: 'https://clubedeautores.com.br' },
  { value: 'uiclap', label: 'UICLAP', hint: translate('books.publishGuideSteps.impressaoSobDemanda'), site: 'https://uiclap.com' },
  { value: 'grafica', label: translate('books.publishGuideSteps.grafica'), hint: translate('books.publishGuideSteps.umaTiragemNumaGrafica'), site: null },
];

/** Regras do KDP que o app confere (as mesmas da capa para gráfica). */
export const KDP_TRIMS = ['a5', '6x9', '8.5x8.5', '8.25x8.25', '8.25x6'];
export const KDP_MIN_PAGES = 24;
export const KDP_DESCRIPTION_MAX = 4000;
export const MAX_KEYWORDS = 7;

const TRIM_LABEL: Record<string, string> = Object.fromEntries(
  TRIM_GROUPS.flatMap((g) => g.trims).map((t) => [t.value, t.label.replace(' KDP', '')]),
);

export const EMPTY_PUBLISHING: Publishing = { destination: null, isbnPrint: null, isbnEbook: null, keywords: [], done: [] };

/**
 * ok: feito (o app conferiu ou o autor marcou). todo: falta. warn: tem algo errado para o destino.
 * info: o app não confere; é só o caminho.
 */
export type ItemStatus = 'ok' | 'todo' | 'warn' | 'info';

export interface GuideItem {
  key: string;
  title: string;
  detail: string;
  status: ItemStatus;
  /** Onde resolver no app. */
  route?: string[];
  routeLabel?: string;
  /** Passo que o autor marca como feito (o app não tem como saber). */
  step?: PublishingStep;
}

export interface GuideSection {
  title: string;
  items: GuideItem[];
}

/** O que o app guarda, sempre com as listas (livro antigo vem com "{}"). */
export function normalizePublishing(value: Partial<Publishing> | null | undefined): Publishing {
  return {
    destination: value?.destination ?? null,
    isbnPrint: value?.isbnPrint ?? null,
    isbnEbook: value?.isbnEbook ?? null,
    keywords: value?.keywords ?? [],
    done: value?.done ?? [],
  };
}

/** Só os números do ISBN. */
export function isbnDigits(isbn: string): string {
  return isbn.replace(/[^0-9]/g, '');
}

/** O mesmo que o servidor confere: 13 números, 978 ou 979, dígito verificador certo. null = está certo (ou vazio). */
export function isbnProblem(text: string | null): string | null {
  const isbn = (text ?? '').trim().replace(/^isbn[:\s]*/i, '');
  if (!isbn) {
    return null;
  }
  if (!/^[0-9][0-9 -]*[0-9]$/.test(isbn)) {
    return translate('books.publishGuideSteps.useSoNumerosE');
  }
  const digits = isbnDigits(isbn);
  if (digits.length !== 13) {
    return translate('books.publishGuideSteps.sao13NumerosAqui', { p0: digits.length });
  }
  if (!digits.startsWith('978') && !digits.startsWith('979')) {
    return translate('books.publishGuideSteps.oIsbnComecaCom');
  }
  const sum = [...digits].reduce((total, d, i) => total + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return sum % 10 === 0 ? null : translate('books.publishGuideSteps.oUltimoNumeroNao');
}

function stepItem(publishing: Publishing, step: PublishingStep, title: string, detail: string, route?: string[], routeLabel?: string): GuideItem {
  return { key: step, title, detail, status: publishing.done.includes(step) ? 'ok' : 'todo', step, route, routeLabel };
}

/**
 * O checklist do livro para o destino escolhido. {@code pages}: páginas do miolo na diagramação (null = ainda
 * contando). {@code illustrations}: as ilustrações do texto com o DPI na diagramação (null = ainda conferindo). Os textos dizem o que fazer e onde; o que muda com o tempo (preço do ISBN, tamanhos de cada
 * plataforma) fica para conferir no site oficial.
 */
export function guideSections(
  book: BookDetail,
  publishing: Publishing,
  pages: number | null,
  illustrations: PrintCheckIllustration[] | null = [],
): GuideSection[] {
  const destination = publishing.destination;
  const kdp = destination === 'kdp';
  const site = DESTINATIONS.find((d) => d.value === destination);
  const words = book.chapters.reduce((total, c) => total + c.wordCount, 0);
  const synopsis = book.synopsis?.trim() ?? '';
  const trim = book.layout?.trim ?? 'a5';
  const id = book.id;

  const text: GuideItem[] = [
    {
      key: 'chapters',
      title: translate('books.publishGuideSteps.oTexto'),
      detail: words > 0
        ? translate('books.publishGuideSteps.palavrasAntesDeEnviar', { p0: book.chapters.length, p1: book.chapters.length === 1 ? translate('books.publishGuideSteps.capitulo') : translate('books.publishGuideSteps.capitulos'), p2: words.toLocaleString(appLocale()) })
        : translate('books.publishGuideSteps.escrevaOuImporteOs'),
      status: words > 0 ? 'ok' : 'todo',
      route: ['/books', id],
      routeLabel: translate('books.publishGuideSteps.capitulos'),
    },
    {
      key: 'synopsis',
      title: translate('books.publishGuideSteps.sinopse'),
      detail: !synopsis
        ? translate('books.publishGuideSteps.vaiNaPaginaDo')
        : kdp && synopsis.length > KDP_DESCRIPTION_MAX
          ? translate('books.publishGuideSteps.oKdpAceitaAte', { p0: KDP_DESCRIPTION_MAX.toLocaleString(appLocale()), p1: synopsis.length.toLocaleString(appLocale()) })
          : translate('books.publishGuideSteps.prontaARevisaoDos'),
      status: !synopsis ? 'todo' : kdp && synopsis.length > KDP_DESCRIPTION_MAX ? 'warn' : 'ok',
      route: ['/books', id, 'edit'],
      routeLabel: translate('books.publishGuideSteps.editar'),
    },
    {
      key: 'about',
      title: translate('books.publishGuideSteps.sobreOAutor'),
      detail: book.pages?.aboutAuthor ? translate('books.publishGuideSteps.prontoSaiNoFim') : translate('books.publishGuideSteps.opcionalMasAsLojas'),
      status: book.pages?.aboutAuthor ? 'ok' : 'todo',
      route: ['/books', id, 'paginas'],
      routeLabel: translate('books.publishGuideSteps.paginas'),
    },
  ];

  const kdpTrim = !kdp || KDP_TRIMS.includes(trim);
  const fewPages = kdp && pages !== null && pages < KDP_MIN_PAGES;
  const files: GuideItem[] = [
    {
      key: 'layout',
      title: translate('books.publishGuideSteps.tamanho', { p0: TRIM_LABEL[trim] ?? trim }),
      detail: !kdpTrim
        ? translate('books.publishGuideSteps.oKdpNaoImprime')
        : kdp
          ? translate('books.publishGuideSteps.oKdpImprimeNeste')
          : translate('books.publishGuideSteps.confiraSeImprimeEm', { p0: site?.label ?? translate('books.publishGuideSteps.aGrafica'), p1: TRIM_LABEL[trim] ?? trim }),
      status: kdpTrim ? (kdp ? 'ok' : 'info') : 'warn',
      route: ['/books', id, 'diagramacao'],
      routeLabel: translate('books.publishGuideSteps.diagramacao'),
    },
    {
      key: 'pages',
      title: pages === null ? translate('books.publishGuideSteps.contandoAsPaginas') : translate('books.publishGuideSteps.paginas2', { p0: pages }),
      detail: fewPages
        ? translate('books.publishGuideSteps.oKdpImprimeA', { p0: KDP_MIN_PAGES })
        : translate('books.publishGuideSteps.aLombadaDaCapa'),
      status: pages === null ? 'info' : fewPages ? 'warn' : 'ok',
    },
    ...illustrationItems(illustrations),
    {
      key: 'cover',
      title: translate('books.publishGuideSteps.capa'),
      detail: book.coverUrl ? translate('books.publishGuideSteps.aFrenteEstaPronta') : translate('books.publishGuideSteps.facaACapaNo'),
      status: book.coverUrl ? 'ok' : 'todo',
      route: ['/books', id, 'capa'],
      routeLabel: translate('books.publishGuideSteps.capa'),
    },
    {
      key: 'print-cover',
      title: translate('books.publishGuideSteps.capaAbertaParaImpressao'),
      detail: translate('books.publishGuideSteps.contracapaLombadaEFrente'),
      status: 'info',
      route: ['/books', id, 'capa', 'grafica'],
      routeLabel: translate('books.publishGuideSteps.capaParaGrafica'),
    },
    {
      key: 'files',
      title: translate('books.publishGuideSteps.mioloEmPdfE'),
      detail: translate('books.publishGuideSteps.baixeOPdfDiagramado'),
      status: 'info',
      route: ['/books', id, 'export'],
      routeLabel: translate('books.publishGuideSteps.baixar'),
    },
  ];

  const isbnDone = !!publishing.isbnPrint || (kdp && publishing.done.includes('isbn-kdp'));
  const register: GuideItem[] = [
    {
      key: 'isbn',
      title: 'ISBN',
      detail: kdp
        ? translate('books.publishGuideSteps.oKdpDaUm')
        : translate('books.publishGuideSteps.oIsbnEEmitido'),
      status: isbnDone ? 'ok' : 'todo',
    },
    ...(kdp ? [stepItem(publishing, 'isbn-kdp', translate('books.publishGuideSteps.vouUsarOIsbn'), translate('books.publishGuideSteps.marqueSeNaoFor'))] : []),
    stepItem(publishing, 'ficha', translate('books.publishGuideSteps.fichaCatalografica'),
      translate('books.publishGuideSteps.feitaPorUmBibliotecario'),
      ['/books', id, 'paginas'], translate('books.publishGuideSteps.creditos')),
  ];

  const store: GuideItem[] = [
    {
      key: 'keywords',
      title: 'Palavras-chave',
      detail: translate('books.publishGuideSteps.dePenseNoQue', { p0: publishing.keywords.length, p1: MAX_KEYWORDS }),
      status: publishing.keywords.length > 0 ? 'ok' : 'todo',
    },
    stepItem(publishing, 'conta', site?.site ? translate('books.publishGuideSteps.contaNo', { p0: site.label }) : translate('books.publishGuideSteps.graficaEscolhida'),
      site?.site ? translate('books.publishGuideSteps.crieAContaE') : translate('books.publishGuideSteps.pecaOrcamentoAMais')),
    stepItem(publishing, 'envio', translate('books.publishGuideSteps.arquivosEnviados'), translate('books.publishGuideSteps.oMioloEmPdf')),
    stepItem(publishing, 'prova', translate('books.publishGuideSteps.provaImpressaConferida'), translate('books.publishGuideSteps.pecaUmExemplarE')),
    stepItem(publishing, 'preco', translate('books.publishGuideSteps.precoELojasDefinidos'), translate('books.publishGuideSteps.someOCustoDe')),
  ];

  const after: GuideItem[] = [
    stepItem(publishing, 'deposito', translate('books.publishGuideSteps.depositoLegalNaBiblioteca'),
      translate('books.publishGuideSteps.pelaLei10994')),
  ];

  return [
    { title: translate('books.publishGuideSteps.oLivro'), items: text },
    { title: translate('books.publishGuideSteps.osArquivos'), items: files },
    { title: translate('books.publishGuideSteps.registro'), items: register },
    { title: translate('books.publishGuideSteps.naLoja'), items: store },
    { title: translate('books.publishGuideSteps.depoisDePublicar'), items: after },
  ];
}

/** As ilustrações para impressão (300 DPI); sem ilustração no texto, o item não aparece. */
function illustrationItems(illustrations: PrintCheckIllustration[] | null): GuideItem[] {
  if (illustrations === null) {
    return [{ key: 'illustrations', title: translate('books.publishGuideSteps.conferindoAsIlustracoes'), detail: translate('books.publishGuideSteps.emQueTamanhoCada'), status: 'info' }];
  }
  if (!illustrations.length) {
    return [];
  }
  const problem = printCheckSummary(illustrations);
  const count = illustrations.length === 1 ? translate('books.publishGuideSteps.n1Ilustracao') : translate('books.publishGuideSteps.ilustracoes', { p0: illustrations.length });
  return [{
    key: 'illustrations',
    title: translate('books.publishGuideSteps.ilustracoes2'),
    detail: problem ?? translate('books.publishGuideSteps.com300DpiOu', { p0: count }),
    status: problem ? 'warn' : 'ok',
  }];
}

/** Quanto do caminho já está feito (o que é só informação não conta). */
export function progress(sections: GuideSection[]): { done: number; total: number } {
  const items = sections.flatMap((s) => s.items).filter((i) => i.status !== 'info');
  return { done: items.filter((i) => i.status === 'ok').length, total: items.length };
}
