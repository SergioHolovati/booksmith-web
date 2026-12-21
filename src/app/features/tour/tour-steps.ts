import { appLocale } from '../../core/i18n/i18n';

/**
 * Tour de cada tela: balões que apontam para as partes da tela na primeira visita. `target` é um seletor CSS (vale o
 * primeiro elemento visível; vários separados por vírgula); sem alvo visível, o balão aparece no meio da tela. Ao mudar
 * uma tela, confira se os seletores dela continuam valendo.
 */
export interface TourStep {
  target?: string;
  title: string;
  text: string;
}

export interface TourPage {
  key: string;
  /** Caminho da tela, sem a busca (`/books/123`). */
  route: RegExp;
  steps: TourStep[];
}

export interface TourLabels {
  next: string;
  back: string;
  skip: string;
  done: string;
  never: string;
  progress: (n: number, total: number) => string;
}

const NAV = 'app-sidebar, app-bottom-nav';

const PT: TourPage[] = [
  {
    key: 'home',
    route: /^\/home$/,
    steps: [
      { title: 'Bem-vindo ao Booksmith', text: 'Um tour rápido por cada tela, só na primeira vez. Dá para pular quando quiser e rever pelo Manual, em Ajuda.' },
      { target: '.continue-card, .empty-state', title: 'Seu livro de agora', text: 'Aqui aparece o livro em que você está trabalhando: um toque e você volta para ele. Sem livro ainda? Comece por aqui.' },
      { target: 'app-writing-goal-card', title: 'Meta do dia', text: 'Defina quantas palavras quer escrever por dia e acompanhe a sequência de dias seguidos.' },
      { target: NAV, title: 'Navegação', text: 'Livros, Universos, Estante (onde os leitores leem) e Perfil, com plano, créditos, ajuda e o manual.' },
    ],
  },
  {
    key: 'books',
    route: /^\/books$/,
    steps: [
      { target: '.book-grid, .empty-state', title: 'Seus livros', text: 'Cada livro tem um tipo (romance, poesia, biografia, didático…) que ajusta os campos e a ajuda da IA.' },
      { target: 'p-button[routerLink="/books/new"]', title: 'Novo livro', text: 'Crie um livro do zero, ou crie e depois importe do Word.' },
      { target: 'a[routerLink="/trash"]', title: 'Lixeira', text: 'Apagou sem querer? Livros, capítulos e fichas ficam 30 dias aqui.' },
    ],
  },
  {
    key: 'book',
    route: /^\/books\/(?!new$)[^/]+$/,
    steps: [
      { target: '.hero', title: 'A tela do livro', text: 'Daqui você escreve, organiza, monta a capa, baixa e publica.' },
      { target: '.chapters', title: 'Capítulos', text: 'Crie, reordene, divida em partes. Toque em um capítulo para escrever.' },
      { target: 'p-button[icon="pi pi-file-import"]', title: 'Importar', text: 'Traga um livro do Word, LibreOffice ou Markdown, ou transcreva fotos do caderno.' },
      { target: 'a[href$="/characters"]', title: 'Personagens e mundo', text: 'Fichas de personagens, lugares, linha do tempo e continuidade. Use @ no texto para ligar o nome à ficha.' },
      { target: 'app-ask-book, app-plot-ideas', title: 'Assistente de IA', text: 'Pergunte ao livro ou peça ideias. A IA ajuda sem escrever por você.' },
      { target: 'p-button[icon="pi pi-download"]', title: 'Baixar', text: 'Word e PDF em qualquer plano; ePub no Escritor; PDF para gráfica no Autor.' },
      { target: 'p-button[icon="pi pi-users"]', title: 'Estante', text: 'Publique para leitores, receba comentários e, se quiser, venda capítulos ou o livro.' },
    ],
  },
  {
    key: 'editor',
    route: /^\/write\/[^/]+$/,
    steps: [
      { target: '.save-status', title: 'Salva sozinho', text: 'Cada pausa salva. Sem internet, guarda no aparelho e sobe quando a conexão volta.' },
      { target: '.toolbar', title: 'Formatação', text: 'Títulos, alinhamento, quadros de destaque, notas de rodapé, ilustrações e subcapítulos.' },
      { target: '[data-dictation]', title: 'Ditar', text: 'Fale e o editor escreve. Diga a pontuação: "vírgula", "ponto final", "novo parágrafo".' },
      { target: '[data-editor-book-notes]', title: 'Notas', text: 'Lembretes presos a trechos e notas do livro, sem misturar com o texto.' },
      { target: 'button:has(> .pi-history)', title: 'Histórico', text: 'Volte para qualquer versão anterior do capítulo.' },
      { target: 'button:has(> .pi-check-square)', title: 'Revisão', text: 'Repetições e frases longas sem IA; com IA, clareza e ritmo. Nos planos pagos, revisão precisa e reescrita.' },
    ],
  },
  {
    key: 'shelf',
    route: /^\/estante$/,
    steps: [
      { title: 'Estante', text: 'Onde se leem as obras publicadas no Booksmith. Comente trechos, curta e guarde na sua biblioteca.' },
      { target: 'a[routerLink="/estante/biblioteca"]', title: 'Sua biblioteca', text: 'As obras que você segue e as que comprou.' },
    ],
  },
  {
    key: 'plan',
    route: /^\/plano$/,
    steps: [
      { title: 'Seu plano', text: 'O que o seu plano libera, quanto já usou e as opções para mudar. Cancelar nunca apaga o que você escreveu.' },
    ],
  },
];

const EN: TourPage[] = [
  {
    key: 'home',
    route: /^\/home$/,
    steps: [
      { title: 'Welcome to Booksmith', text: 'A quick tour of each screen, only the first time. Skip whenever you like and see it again from the Manual, in Help.' },
      { target: '.continue-card, .empty-state', title: 'Your current book', text: 'The book you are working on shows here: one tap takes you back to it. No book yet? Start here.' },
      { target: 'app-writing-goal-card', title: 'Daily goal', text: 'Set how many words you want to write per day and follow your streak.' },
      { target: NAV, title: 'Navigation', text: 'Books, Universes, Shelf (where readers read) and Profile, with plan, credits, help and the manual.' },
    ],
  },
  {
    key: 'books',
    route: /^\/books$/,
    steps: [
      { target: '.book-grid, .empty-state', title: 'Your books', text: 'Each book has a type (novel, poetry, biography, textbook…) that adjusts the fields and the AI help.' },
      { target: 'p-button[routerLink="/books/new"]', title: 'New book', text: 'Create a book from scratch, or create it and then import from Word.' },
      { target: 'a[routerLink="/trash"]', title: 'Trash', text: 'Deleted something by accident? Books, chapters and sheets stay here for 30 days.' },
    ],
  },
  {
    key: 'book',
    route: /^\/books\/(?!new$)[^/]+$/,
    steps: [
      { target: '.hero', title: 'The book screen', text: 'From here you write, organize, design the cover, download and publish.' },
      { target: '.chapters', title: 'Chapters', text: 'Create, reorder, split into parts. Tap a chapter to write.' },
      { target: 'p-button[icon="pi pi-file-import"]', title: 'Import', text: 'Bring a book from Word, LibreOffice or Markdown, or transcribe notebook photos.' },
      { target: 'a[href$="/characters"]', title: 'Characters and world', text: 'Character and place sheets, timeline and continuity. Type @ in the text to link a name to its sheet.' },
      { target: 'app-ask-book, app-plot-ideas', title: 'AI assistant', text: 'Ask the book or ask for ideas. The AI helps without writing for you.' },
      { target: 'p-button[icon="pi pi-download"]', title: 'Download', text: 'Word and PDF on any plan; ePub on Writer; print-ready PDF on Author.' },
      { target: 'p-button[icon="pi pi-users"]', title: 'Shelf', text: 'Publish for readers, get comments and, if you like, sell chapters or the book.' },
    ],
  },
  {
    key: 'editor',
    route: /^\/write\/[^/]+$/,
    steps: [
      { target: '.save-status', title: 'Saves by itself', text: 'Every pause saves. Offline, it keeps the text on the device and uploads when you are back online.' },
      { target: '.toolbar', title: 'Formatting', text: 'Headings, alignment, callout boxes, footnotes, illustrations and sub-chapters.' },
      { target: '[data-dictation]', title: 'Dictate', text: 'Speak and the editor writes. Say the punctuation: "comma", "period", "new paragraph".' },
      { target: '[data-editor-book-notes]', title: 'Notes', text: 'Reminders pinned to passages and book notes, kept apart from the text.' },
      { target: 'button:has(> .pi-history)', title: 'History', text: 'Go back to any earlier version of the chapter.' },
      { target: 'button:has(> .pi-check-square)', title: 'Review', text: 'Repetitions and long sentences without AI; with AI, clarity and pacing. On paid plans, precise review and rewrite.' },
    ],
  },
  {
    key: 'shelf',
    route: /^\/estante$/,
    steps: [
      { title: 'Shelf', text: 'Where works published on Booksmith are read. Comment on passages, like and save them to your library.' },
      { target: 'a[routerLink="/estante/biblioteca"]', title: 'Your library', text: 'The works you follow and the ones you bought.' },
    ],
  },
  {
    key: 'plan',
    route: /^\/plano$/,
    steps: [
      { title: 'Your plan', text: 'What your plan includes, how much you have used and the options to change. Cancelling never deletes what you wrote.' },
    ],
  },
];

const LABELS_PT: TourLabels = {
  next: 'Próximo',
  back: 'Voltar',
  skip: 'Pular',
  done: 'Entendi',
  never: 'Não mostrar mais dicas',
  progress: (n, total) => `${n} de ${total}`,
};

const LABELS_EN: TourLabels = {
  next: 'Next',
  back: 'Back',
  skip: 'Skip',
  done: 'Got it',
  never: 'Don’t show tips again',
  progress: (n, total) => `${n} of ${total}`,
};

const EN_LOCALE = appLocale() === 'en-US';

export const TOUR_PAGES: TourPage[] = EN_LOCALE ? EN : PT;
export const TOUR_PAGES_PT = PT;
export const TOUR_PAGES_EN = EN;
export const TOUR_LABELS: TourLabels = EN_LOCALE ? LABELS_EN : LABELS_PT;

/** A tela do caminho, se tiver tour. */
export function tourFor(path: string, pages: TourPage[] = TOUR_PAGES): TourPage | undefined {
  const clean = path.split(/[?#]/)[0];
  return pages.find((page) => page.route.test(clean));
}
