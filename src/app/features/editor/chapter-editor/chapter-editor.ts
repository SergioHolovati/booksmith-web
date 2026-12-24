import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Editor, type JSONContent } from '@tiptap/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { BookRatingGateComponent } from '../../books/book-rating-gate/book-rating-gate';

import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { OfflineChapters } from '../../../core/offline/offline-chapters';
import { WritingApi, streakAfterToday } from '../../../core/api/writing.api';
import { isNetworkError, problemMessage } from '../../../core/api/problem';
import { Chapter, WritingStats } from '../../../core/models/api.models';
import { DraftStore } from '../../../core/util/draft-store';
import { countWords, formatCount } from '../../../core/util/word-count';
import { canonicalJson } from '../schema/canonical-json';
import { Dictation, dictationPieces, dictationSupported } from './dictation';
import { MIN_DICTATED_WORDS, PunctuationFix, applyPunctuation, dictatedParagraphs, wordCount } from './dictation-punctuation';
import { AssistApi } from '../../../core/api/assist.api';
import { addForeignWords } from '../../../core/util/foreign-words';
import { manuscriptExtensions } from '../schema/manuscript-extensions';
import { PoetryVerses } from '../schema/poetry-verses';
import { MentionTarget, refreshMentionLabels } from '../schema/mention';
import { UniverseApi } from '../../../core/api/universe.api';
import { ChapterHistoryComponent, HistoryActions } from '../chapter-history/chapter-history';
import { FindReplaceComponent } from '../../books/find-replace/find-replace';
import type { BookReplaced } from '../../../core/api/manuscript.api';
import { ChapterPlanComponent } from '../chapter-plan/chapter-plan';
import { ChapterNotesComponent } from '../chapter-notes/chapter-notes';
import { BookNotesFloatComponent } from '../book-notes-float/book-notes-float';
import { PointOfView, TEXT_ALIGNS, TextAlign } from '../schema/text-align';
import { ChapterReviewComponent } from '../chapter-review/chapter-review';
import { ReaderCommentsComponent } from '../reader-comments/reader-comments';
import { noteAt } from '../schema/comment-anchor';
import { proofreadOffParagraph } from '../schema/proofread-off';
import { PlacedIssue, Proofread, issueAt } from '../proofread/proofread';
import { Proofreader } from '../proofread/proofreader';
import { ProofreadPanelComponent } from '../proofread/proofread-panel';
import { NameHit, NameLinks, NameOption, ignoreName, ignoredNames, linkNames, nameAt, nameEntries, sameNameHits, scanNames } from '../name-links/name-links';
import { NameLinkPanelComponent } from '../name-links/name-link-panel';
import { IllustrationPickerComponent } from '../illustration/illustration-picker';
import { IllustrationPanelComponent } from '../illustration/illustration-panel';
import { ILLUSTRATIONS_LOADED } from '../schema/illustration';
import { PrintGeometry, dpiHint, printDpi, printGeometry, trimSize } from '../../../core/util/print-geometry';
import { BookGenre, BookLayout, PageDesign } from '../../../core/models/api.models';
import { DEFAULT_PAGE, PageDesignerComponent, boxView, newTextBox } from '../page-designer/page-designer';
import { FootnotePanelComponent } from '../footnote/footnote-panel';
import { CALLOUT_KINDS, CalloutKind } from '../schema/callout';
import { NodeSelection } from '@tiptap/pm/state';
import { UniverseImage } from '../../../core/models/api.models';
import { ChapterAutosave, SaveStatus } from './chapter-autosave';
import { MessageService } from 'primeng/api';
import { appLocale, translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

interface ToolbarState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  heading: boolean;
  blockquote: boolean;
  /** O tipo do quadro de destaque em que o cursor está (null = fora de um). */
  callout: string | null;
  indent: boolean;
  /** O alinhamento do bloco do cursor (null = o padrão). */
  align: TextAlign | null;
  /** O ponto de vista do subcapítulo, quando o cursor está num título. */
  povId: string | null;
  proofreadOff: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

const STATUS_LABEL: Record<SaveStatus, string> = {
  saved: translate('editor.chapterEditor.salvo'),
  pending: translate('editor.chapterEditor.alteracoesNaoSalvas'),
  saving: 'Salvando…',
  offline: translate('editor.chapterEditor.semConexaoSalvoNo'),
  conflict: translate('editor.chapterEditor.conflitoDeVersoes'),
  error: translate('editor.chapterEditor.erroAoSalvarSalvo'),
};

const LORE_HINT: Record<string, string> = {
  religion: translate('editor.chapterEditor.religiao'),
  government: translate('editor.chapterEditor.governo'),
  language: translate('editor.chapterEditor.idioma'),
  organization: translate('editor.chapterEditor.organizacao'),
  creature: translate('editor.chapterEditor.criatura'),
  object: translate('editor.chapterEditor.objeto'),
  term: translate('editor.chapterEditor.termo'),
};

import { CheckboxModule } from 'primeng/checkbox';
import { PoemFormComponent } from '../poem-form/poem-form';
import { VoiceCommandComponent } from '../../voice/voice-command';
import { VoiceReaderBarComponent } from '../../voice/voice-reader-bar';
@Component({
  selector: 'app-chapter-editor',
  imports: [ChapterPlanComponent, BookNotesFloatComponent, FindReplaceComponent, TPipe, BookRatingGateComponent, FormsModule, ButtonModule, CheckboxModule, DialogModule, ProgressSpinnerModule, ChapterHistoryComponent, ChapterNotesComponent, ChapterReviewComponent, PoemFormComponent, ProofreadPanelComponent, NameLinkPanelComponent, IllustrationPickerComponent, IllustrationPanelComponent, PageDesignerComponent, FootnotePanelComponent, ReaderCommentsComponent, VoiceCommandComponent, VoiceReaderBarComponent],
  templateUrl: './chapter-editor.html',
  styleUrls: ['./chapter-editor.scss', './page-nav.scss', './align-and-subchapter.scss', './dictation-punctuation.scss', './poetry.scss'],
  host: {
    '[style.--keyboard-offset.px]': 'keyboardOffset()',
    '(window:beforeunload)': 'onBeforeUnload($event)',
    '(document:visibilitychange)': 'onVisibilityChange()',
  },
})
export class ChapterEditorComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly offlineChapters = inject(OfflineChapters);
  private readonly drafts = inject(DraftStore);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly editorHost = viewChild<ElementRef<HTMLElement>>('editorHost');
  /** Comentários dos leitores da Estante neste capítulo: o botão só aparece quando há algum. */
  private readonly readerPanel = viewChild(ReaderCommentsComponent);
  readonly readerComments = computed(() => this.readerPanel()?.comments().length ?? 0);
  readonly freshReaderComments = computed(() => this.readerPanel()?.freshCount() ?? 0);
  readonly readersOpen = signal(false);

  readonly chapterId = input.required<string>();
  /** Parágrafo para mostrar ao abrir (?block=…), vindo de um alerta de continuidade. */
  readonly block = input<string | undefined>();

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly bookId = signal<string | null>(null);
  readonly title = signal('');
  /** O que deve acontecer no capítulo (vem do esqueleto com IA ou a pessoa escreve). */
  readonly plan = signal<string | null>(null);
  /** Idioma do livro: define o dicionário do corretor ortográfico do navegador. */
  readonly language = signal('pt-BR');
  readonly words = signal(0);
  /** Personagens, lugares e fichas do universo do livro, para o "@". */
  private readonly universeApi = inject(UniverseApi);
  private mentionTargets: MentionTarget[] = [];
  /** Meta do dia: as palavras de hoje quando o capítulo abriu, mais o que mudou desde então neste capítulo. */
  private readonly writing = inject(WritingApi);
  private readonly writingStats = signal<WritingStats | null>(null);
  private wordsAtOpen = 0;
  private goalCelebrated = false;
  readonly todayWords = computed(() => {
    const stats = this.writingStats();
    return stats ? Math.max(0, stats.today + this.words() - this.wordsAtOpen) : null;
  });
  readonly goalLabel = computed(() => {
    const stats = this.writingStats();
    const today = this.todayWords();
    return stats?.goal && today !== null ? translate('editor.chapterEditor.deHoje', { p0: formatCount(today), p1: formatCount(stats.goal) }) : null;
  });
  readonly goalReached = computed(() => {
    const goal = this.writingStats()?.goal;
    return !!goal && (this.todayWords() ?? 0) >= goal;
  });
  readonly focusMode = signal(false);
  readonly keyboardOffset = signal(0);
  readonly toolbar = signal<ToolbarState>({
    bold: false, italic: false, underline: false, heading: false, blockquote: false, callout: null, indent: false, align: null,
    povId: null, proofreadOff: false,
    canUndo: false, canRedo: false,
  });

  readonly conflictServer = signal<Chapter | null>(null);
  readonly resolving = signal(false);
  readonly historyOpen = signal(false);
  /** Buscar e trocar (começa só neste capítulo). */
  readonly findOpen = signal(false);
  readonly notesOpen = signal(false);
  readonly reviewOpen = signal(false);
  /** Poesia e cordel: a forma do poema (soneto, sextilha…) e a conferência sem IA. */
  readonly poemFormOpen = signal(false);
  readonly poemForm = signal<string | null>(null);
  /** A revisão lê o texto do servidor: salva o que estiver pendente antes. */
  readonly flushSave = (): Promise<void> => this.autosaveRef()?.flush() ?? Promise.resolve();
  /** Ilustrações: o universo do livro (para a biblioteca), o endereço de cada imagem e a selecionada no texto. */
  readonly universeId = signal<string | null>(null);
  /** Livro sem classificação (criado antes dela): o aviso pede antes de continuar. */
  readonly needsRating = signal(false);

  // ===== Livro ilustrado (infantil): cada capítulo é uma página =====
  readonly genre = signal<BookGenre | null>(null);
  /** Livro ilustrado: as páginas do livro, na ordem (para a anterior e a próxima). */
  readonly pageIds = signal<string[]>([]);
  readonly pageNumber = computed(() => this.pageIds().indexOf(this.chapterId()) + 1);
  readonly previousPageId = computed(() => this.pageIds()[this.pageNumber() - 2] ?? null);
  readonly nextPageId = computed(() => (this.pageNumber() ? (this.pageIds()[this.pageNumber()] ?? null) : null));
  readonly changingPage = signal(false);

  /** Vai para a página anterior ou a próxima, depois de salvar o que falta. */
  async goToPage(id: string | null): Promise<void> {
    if (!id || this.changingPage()) {
      return;
    }
    this.changingPage.set(true);
    try {
      await this.flushSave();
      await this.router.navigate(['/write', id]);
    } finally {
      this.changingPage.set(false);
    }
  }

  /** Volta para a tela de organizar as páginas (salva antes). */
  async openOrganizer(): Promise<void> {
    const bookId = this.bookId();
    if (!bookId || this.changingPage()) {
      return;
    }
    this.changingPage.set(true);
    try {
      await this.flushSave();
      await this.router.navigate(['/books', bookId, 'organizar']);
    } finally {
      this.changingPage.set(false);
    }
  }

  /** Na última página: cria a próxima e abre. */
  async newPageAfter(): Promise<void> {
    const bookId = this.bookId();
    if (!bookId || this.changingPage()) {
      return;
    }
    this.changingPage.set(true);
    try {
      await this.flushSave();
      const chapter = await this.offlineChapters.create(bookId);
      await this.router.navigate(['/write', chapter.id]);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('editor.chapterEditor.naoFoiPossivelCriar')), life: 5000 });
    } finally {
      this.changingPage.set(false);
    }
  }

  readonly pictureBook = computed(() => this.genre() === 'CHILDREN' || this.fixedPages());
  /** Livro de poesia: Enter muda de verso e Enter numa linha vazia, de estrofe. */
  readonly poetry = computed(() => this.genre() === 'POETRY' || this.genre() === 'CORDEL');
  /** O livro pronto em PDF (modo páginas), em qualquer gênero. */
  private readonly fixedPages = signal(false);
  readonly page = signal<PageDesign>(DEFAULT_PAGE);
  /** O texto da página, um item por parágrafo, para a prévia. */
  /** Livro ilustrado: os parágrafos de cada bloco de texto da página (a quebra de bloco separa um do outro). */
  readonly pageBlocks = signal<string[][]>([]);
  protected readonly bookLayout = signal<BookLayout | null>(null);
  readonly trimMm = computed<[number, number]>(() => {
    const layout = this.bookLayout();
    return layout ? trimSize(layout) : [200, 200];
  });
  /** Muda quando a lista de imagens chega (o mapa de endereços não é um signal). */
  private readonly imagesTick = signal(0);
  readonly backgroundUrl = computed(() => {
    this.imagesTick();
    const id = this.page().imageId;
    return id ? (this.imageUrls.get(id) ?? null) : null;
  });
  private readonly backgroundPx = signal<[number, number] | null>(null);
  readonly backgroundDpi = computed(() => {
    const px = this.backgroundPx();
    const layout = this.bookLayout();
    if (!px || !layout || !this.page().imageId) {
      return null;
    }
    // O zoom estica a mesma imagem: o DPI cai na mesma proporção
    const dpi = printDpi(this.page().spread ? 'spread' : 'bleed', px[0], px[1], printGeometry(layout), false).dpi;
    return dpiHint(Math.floor(dpi / (this.page().zoom || 1)));
  });
  /** O seletor de imagens escolhe para o texto (ilustração) ou para o fundo da página. */
  private pickerTarget: 'text' | 'background' = 'text';
  readonly pickerOpen = signal(false);
  readonly selectedIllustration = signal<{ pos: number; caption: string | null } | null>(null);
  /** O painel da nota de rodapé: nova (pos null, text null) ou a tocada no texto. */
  readonly footnote = signal<{ pos: number | null; text: string | null } | null>(null);
  private readonly imageUrls = new Map<string, string>();
  /** As medidas da página do livro, para o DPI de cada ilustração no editor. */
  private printGeometry: PrintGeometry | null = null;
  /** Corretor próprio: o erro tocado (painel de sugestões) e o corretor em si, criado com o editor. */
  readonly issue = signal<PlacedIssue | null>(null);
  /** O nome do universo escrito à mão que foi tocado, e quantas vezes ele aparece no capítulo. */
  readonly nameHit = signal<NameHit | null>(null);
  readonly nameHitCount = signal(1);
  private nameScanTimer: ReturnType<typeof setTimeout> | null = null;
  private proofreader: Proofreader | null = null;
  /** O editor para o painel de notas (o campo `editor` não é um signal). */
  readonly editorRef = signal<Editor | null>(null);
  private readonly notesPanel = viewChild(ChapterNotesComponent);
  /** As notas do livro inteiro, flutuando sobre o editor. */
  private readonly notesFloat = viewChild(BookNotesFloatComponent);
  readonly floatOpen = signal(false);
  readonly openNotes = computed(() => this.notesPanel()?.openCount() ?? 0);
  private readonly toast = inject(MessageService);

  /** O histórico passa pela fila do autosave: o texto pendente é enviado antes de salvar ou restaurar versões. */
  /** Depois do "Buscar e trocar": se este capítulo mudou, o editor mostra o texto novo (e a versão de lá). */
  async afterReplace(done: BookReplaced[]): Promise<void> {
    if (!done.some((r) => r.chapterId === this.chapterId()) || !this.autosave || !this.editor) {
      return;
    }
    const chapter = await this.autosave.adoptServerChange();
    this.editor.commands.setContent(chapter.content, { emitUpdate: false });
    this.updateWords();
  }

  readonly historyActions: HistoryActions = {
    saveVersion: async (label) => {
      await this.requireAutosave().saveNamedVersion(label);
      this.toast.add({ severity: 'success', summary: translate('editor.chapterEditor.versaoSalva'), life: 2500 });
    },
    restore: async (versionId) => {
      const restored = await this.requireAutosave().restoreVersion(versionId);
      this.editor?.commands.setContent(restored.content, { emitUpdate: false });
      this.updateWords();
      this.toast.add({
        severity: 'success',
        summary: translate('editor.chapterEditor.versaoRestaurada'),
        detail: translate('editor.chapterEditor.oTextoAnteriorFicou'),
        life: 3500,
      });
    },
  };

  private requireAutosave(): ChapterAutosave {
    if (!this.autosave) {
      throw new Error(translate('editor.chapterEditor.oEditorAindaEsta'));
    }
    return this.autosave;
  }

  private editor: Editor | null = null;
  private savedTitle = '';
  /** Em signal para que status e erro (signals do ChapterAutosave) sejam acompanhados pelo template. */
  private readonly autosaveRef = signal<ChapterAutosave | null>(null);

  readonly status = computed<SaveStatus>(() => this.autosaveRef()?.status() ?? 'saved');
  readonly statusLabel = computed(() => STATUS_LABEL[this.status()]);
  readonly errorMessage = computed(() => this.autosaveRef()?.errorMessage() ?? null);
  readonly wordsLabel = computed(() => `${formatCount(this.words())} ${this.words() === 1 ? 'palavra' : 'palavras'}`);
  readonly showConflict = computed(() => this.status() === 'conflict');

  private get autosave(): ChapterAutosave | null {
    return this.autosaveRef();
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    const viewport = window.visualViewport;
    const updateKeyboard = () => {
      // iOS não redimensiona a página ao abrir o teclado: a barra precisa subir sozinha
      if (viewport) {
        this.keyboardOffset.set(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop));
      }
    };
    viewport?.addEventListener('resize', updateKeyboard);
    viewport?.addEventListener('scroll', updateKeyboard);

    destroyRef.onDestroy(() => {
      if (this.nameScanTimer) {
        clearTimeout(this.nameScanTimer);
      }
      viewport?.removeEventListener('resize', updateKeyboard);
      viewport?.removeEventListener('scroll', updateKeyboard);
      const closing = this.chapterId();
      // Só depois do último envio do editor o capítulo passa ao envio em segundo plano (sem mandar o texto duas vezes)
      void (this.autosave?.flush() ?? Promise.resolve()).finally(() => {
        this.autosave?.dispose();
        this.offlineChapters.editorClosed(closing);
      });
      this.proofreader?.destroy();
      this.dictation?.stop();
      this.editor?.destroy();
    });

    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    const chapterId = this.chapterId();
    // Capítulo criado sem internet e a rede já voltou: primeiro ele vai ao servidor, senão a leitura daria 404
    await this.offlineChapters.ensureCreated(chapterId);
    const draft = await this.drafts.get(chapterId);

    let chapter: Chapter | null = null;
    try {
      chapter = await firstValueFrom(this.api.getChapter(chapterId));
    } catch (error) {
      if (!(isNetworkError(error) && draft)) {
        this.loadError.set(problemMessage(error, translate('editor.chapterEditor.naoFoiPossivelAbrir')));
        this.loading.set(false);
        return;
      }
    }

    // Sem rede, mas com rascunho local: abre o rascunho e sincroniza quando a conexão voltar
    const baseVersion = chapter?.version ?? draft!.baseVersion;
    let content: JSONContent = chapter?.content ?? draft!.content;
    let state: 'clean' | 'unsynced' | 'conflict' | 'offline' = chapter ? 'clean' : 'offline';

    if (chapter && draft) {
      if (canonicalJson(draft.content) === canonicalJson(chapter.content)) {
        await this.drafts.delete(chapterId); // rascunho já estava no servidor
      } else if (draft.baseVersion === chapter.version) {
        content = draft.content;
        state = 'unsynced';
      } else {
        content = draft.content;
        state = 'conflict';
        this.conflictServer.set(chapter);
      }
    }

    this.bookId.set(chapter?.bookId ?? null);
    this.genre.set(chapter?.genre ?? null);
    this.poemForm.set(chapter?.form ?? null);
    this.fixedPages.set(!!chapter?.pictureBook);
    this.page.set({ ...DEFAULT_PAGE, ...(chapter?.page ?? {}) });
    this.title.set(chapter?.title ?? '');
    this.plan.set(chapter?.plan ?? null);
    this.language.set(chapter?.language ?? 'pt-BR');
    this.savedTitle = this.title();
    this.loading.set(false);

    // O host do editor só existe depois que o template renderiza o estado carregado
    afterNextRender(() => this.createEditor(chapterId, baseVersion, content, state), { injector: this.injector });
  }

  /** O texto do editor vazio: no livro de poesia, como mudar de verso e de estrofe. */
  private placeholder(): string {
    return translate(this.poetry() ? 'editor.chapterEditor.comeceOPoema' : 'editor.chapterEditor.comeceAEscreverMenciona');
  }

  private createEditor(
    chapterId: string,
    baseVersion: number,
    content: JSONContent,
    state: 'clean' | 'unsynced' | 'conflict' | 'offline',
  ): void {
    const host = this.editorHost()?.nativeElement;
    if (!host) {
      return;
    }

    this.editor = new Editor({
      element: host,
      extensions: [
        ...manuscriptExtensions(this.placeholder(), () => this.mentionTargets, () => this.imageUrls, () => this.printGeometry),
        PoetryVerses.configure({ active: () => this.poetry() }),
        Proofread,
        NameLinks,
      ],
      content,
      editorProps: {
        attributes: {
          class: 'manuscript',
          spellcheck: 'true',
          lang: this.language(),
          autocapitalize: 'sentences',
          'aria-label': translate('editor.chapterEditor.textoDoCapitulo'),
        },
        // Texto colado não conta como escrito pelo autor (libera a reescrita inteira só com 1000 palavras dele)
        handlePaste: (_view, event) => {
          addForeignWords(chapterId, countWords(event.clipboardData?.getData('text/plain') ?? ''));
          return false;
        },
        // Tocar num trecho com nota abre a nota (o cursor continua indo para onde a pessoa tocou)
        handleClick: (view, pos) => {
          // Erro do corretor tem prioridade: o toque abre as sugestões
          const found = issueAt(view.state, pos);
          this.issue.set(found);
          if (found) {
            this.nameHit.set(null);
            return false;
          }
          // Nome do universo escrito à mão: oferece ligar à ficha
          const name = nameAt(view.state, pos);
          this.nameHit.set(name);
          this.nameHitCount.set(name ? sameNameHits(view.state, name).length : 1);
          if (name) {
            return false;
          }
          const id = this.editor ? noteAt(this.editor, pos) : null;
          if (id) {
            this.notesPanel()?.focus(id);
          }
          return false;
        },
      },
      onUpdate: () => {
        this.autosave?.markChanged();
        this.refreshPageText();
        this.updateWords();
        this.proofreader?.schedule();
        this.issue.set(null);
        this.nameHit.set(null);
        this.scheduleNameScan();
      },
      onTransaction: () => {
        this.updateToolbar();
        this.updateSelectedIllustration();
      },
    });

    this.editorRef.set(this.editor);
    this.refreshPageText();
    // Com o corretor próprio no ar, o do navegador sai (senão o texto fica com dois sublinhados)
    this.proofreader = new Proofreader(this.editor, chapterId, this.api, (available) =>
      this.editor?.view.dom.setAttribute('spellcheck', available ? 'false' : 'true'),
    );
    this.proofreader.schedule(300);
    // Capítulo criado sem internet: antes de salvar, ele precisa existir no servidor
    const autosave = new ChapterAutosave(chapterId, baseVersion, this.api, this.drafts, () => this.editor!.getJSON(),
      () => this.offlineChapters.ensureCreated(chapterId));
    this.offlineChapters.editorOpened(chapterId);
    this.autosaveRef.set(autosave);

    if (state === 'unsynced' || state === 'offline') {
      autosave.resumeUnsyncedDraft();
    } else if (state === 'conflict') {
      autosave.enterConflict();
    }

    this.updateWords();
    this.updateToolbar();
    this.wordsAtOpen = this.words();
    void this.loadWritingStats();
    void this.loadMentionTargets();
    this.revealBlock(host);
  }

  /**
   * Rola até o parágrafo indicado e o destaca por alguns segundos. O destaque é uma regra de estilo
   * temporária, e não uma classe no parágrafo: o ProseMirror desfaz mudanças feitas à mão no DOM dele.
   */
  private revealBlock(host: HTMLElement): void {
    const id = this.block();
    if (!id) {
      return;
    }
    const element = host.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(id)}"]`);
    if (!element) {
      return;
    }
    element.scrollIntoView({ block: 'center' });
    const style = document.createElement('style');
    style.dataset['reveal'] = id;
    style.textContent = `.manuscript [data-block-id="${CSS.escape(id)}"] {
      border-radius: 6px;
      background: rgba(234, 152, 70, .18);
      box-shadow: 0 0 0 6px rgba(234, 152, 70, .18);
    }`;
    document.head.appendChild(style);
    setTimeout(() => style.remove(), 5000);
  }

  // ===== Barra de formatação =====

  toggleBold(): void {
    this.editor?.chain().focus().toggleBold().run();
  }

  toggleItalic(): void {
    this.editor?.chain().focus().toggleItalic().run();
  }

  toggleUnderline(): void {
    this.editor?.chain().focus().toggleUnderline().run();
  }

  toggleHeading(): void {
    this.editor?.chain().focus().toggleHeading({ level: 2 }).run();
  }

  toggleQuote(): void {
    this.editor?.chain().focus().toggleBlockquote().run();
  }

  /** O menu dos quadros de destaque (versículo-chave, para refletir, oração…). */
  readonly calloutMenu = signal(false);
  readonly calloutKinds = CALLOUT_KINDS;

  setCallout(kind: CalloutKind): void {
    this.editor?.chain().focus().setCallout(kind).run();
    this.calloutMenu.set(false);
  }

  unsetCallout(): void {
    this.editor?.chain().focus().unsetCallout().run();
    this.calloutMenu.set(false);
  }

  // ===== Alinhamento e subcapítulo =====

  readonly alignMenu = signal(false);
  readonly aligns = TEXT_ALIGNS;
  readonly alignIcon = computed(() => `pi pi-align-${this.toolbar().align ?? 'justify'}`);

  setAlign(align: TextAlign | null): void {
    this.editor?.chain().focus().setTextAlign(align).run();
    this.alignMenu.set(false);
  }

  /** Os personagens do universo, para o ponto de vista do subcapítulo. */
  readonly characters = signal<PointOfView[]>([]);
  readonly subchapterMenu = signal(false);
  /** "Ponto de vista: " em cima do título do subcapítulo (string CSS, para o `content` do ::before). */
  readonly povPrefix = JSON.stringify(translate('editor.chapterEditor.perspectivaDe'));
  subchapterTitle = '';
  subchapterPov = '';

  openSubchapterMenu(): void {
    const open = !this.subchapterMenu();
    this.subchapterMenu.set(open);
    if (open) {
      this.alignMenu.set(false);
      this.calloutMenu.set(false);
      this.subchapterTitle = '';
      this.subchapterPov = this.toolbar().povId ?? '';
    }
  }

  /** No título do cursor, troca o ponto de vista; fora dele, insere um subcapítulo novo. */
  applySubchapter(): void {
    const editor = this.editor;
    if (!editor) {
      return;
    }
    const pov = this.characters().find((c) => c.id === this.subchapterPov) ?? null;
    if (this.toolbar().heading) {
      editor.chain().focus().setPointOfView(pov).run();
    } else {
      const title = this.subchapterTitle.trim() || pov?.name || '';
      editor.chain().focus().insertSubchapter(title, pov).run();
    }
    this.subchapterMenu.set(false);
  }

  /** No celular não há tecla Tab: o recuo também fica na barra. */
  toggleIndent(): void {
    this.editor?.chain().focus().toggleParagraphIndent().run();
  }

  applySuggestion(issue: PlacedIssue, replacement: string): void {
    this.proofreader?.apply(issue, replacement);
    this.issue.set(null);
  }

  /** Procura os nomes do universo escritos como texto, um pouco depois de parar de digitar. */
  private scheduleNameScan(delay = 800): void {
    if (this.nameScanTimer) {
      clearTimeout(this.nameScanTimer);
    }
    this.nameScanTimer = setTimeout(() => {
      this.nameScanTimer = null;
      const bookId = this.bookId();
      if (this.editor && !this.editor.isDestroyed && bookId && this.mentionTargets.length) {
        scanNames(this.editor, nameEntries(this.mentionTargets, ignoredNames(bookId)));
      }
    }, delay);
  }

  /** Liga o nome tocado (ou todos iguais no capítulo) à ficha escolhida. */
  linkName(hit: NameHit, option: NameOption, all: boolean): void {
    if (!this.editor) {
      return;
    }
    const hits = all ? sameNameHits(this.editor.state, hit) : [hit];
    const linked = linkNames(this.editor, hits, option);
    this.nameHit.set(null);
    if (all && linked > 1) {
      this.toast.add({ severity: 'success', summary: translate('editor.nameLink.ligados', { p0: linked }), life: 2500 });
    }
  }

  /** "Não é da ficha": o nome para de ser marcado neste livro. */
  ignoreNameHit(hit: NameHit): void {
    const bookId = this.bookId();
    if (bookId) {
      ignoreName(bookId, hit.folded);
    }
    this.nameHit.set(null);
    this.scheduleNameScan(0);
  }

  /** Atalho do painel: o parágrafo do erro sai da revisão (fala de personagem que fala errado). */
  skipParagraph(issue: PlacedIssue): void {
    if (this.editor) {
      proofreadOffParagraph(this.editor, issue.from);
    }
    this.issue.set(null);
  }

  /** Ditado: o navegador tem reconhecimento de voz (senão o botão nem aparece). */
  readonly canDictate = dictationSupported();
  readonly dictating = signal(false);
  private dictation: Dictation | null = null;
  /** Os parágrafos (ids dos blocos) que receberam texto do ditado nesta sessão. */
  private dictatedIds = new Set<string>();
  private readonly assistApi = inject(AssistApi);
  /** Ao parar o ditado, a IA pontua o trecho: o antes e o depois para aceitar. */
  readonly punctuation = signal<PunctuationFix[] | null>(null);
  readonly punctuationChosen = signal<ReadonlySet<string>>(new Set());
  readonly punctuating = signal(false);

  /** Liga ou desliga o ditado: o que o autor fala entra onde está o cursor, com a pontuação falada. */
  toggleDictation(): void {
    if (this.dictation) {
      this.dictation.stop();
      return;
    }
    const lang = appLocale().startsWith('en') ? 'en' : 'pt';
    this.dictatedIds = new Set();
    void this.assistApi.ensureStatus();
    const dictation = new Dictation(lang, (spoken) => this.insertDictated(spoken, lang), (error) => {
      this.dictation = null;
      this.dictating.set(false);
      void this.offerPunctuation();
      if (error && error !== 'no-speech' && error !== 'aborted') {
        this.toast.add({
          severity: 'warn',
          summary: translate(error === 'not-allowed' || error === 'service-not-allowed'
            ? 'editor.chapterEditor.ditadoSemPermissao' : 'editor.chapterEditor.ditadoFalhou'),
          life: 5000,
        });
      }
    });
    if (dictation.start()) {
      this.dictation = dictation;
      this.dictating.set(true);
      this.editor?.commands.focus();
    }
  }

  private insertDictated(spoken: string, lang: 'pt' | 'en'): void {
    const editor = this.editor;
    if (!editor) {
      return;
    }
    const { from } = editor.state.selection;
    const before = editor.state.doc.textBetween(Math.max(0, from - 200), from, '\n');
    const paragraphStart = before.lastIndexOf('\n');
    for (const piece of dictationPieces(spoken, lang, paragraphStart >= 0 ? before.slice(paragraphStart + 1) : before)) {
      if (piece.kind === 'paragraph') {
        editor.chain().focus().splitBlock().run();
      } else {
        editor.chain().focus().insertContent(piece.text).run();
      }
      const id = editor.state.selection.$from.parent.attrs['id'] as string | undefined;
      if (id) {
        this.dictatedIds.add(id);
      }
    }
  }

  /**
   * Ao parar o ditado: com a IA ligada e um trecho de pelo menos {@link MIN_DICTATED_WORDS} palavras, a IA pontua
   * os parágrafos ditados (um uso de IA) e o autor vê o antes e o depois para aceitar.
   */
  private async offerPunctuation(): Promise<void> {
    const editor = this.editor;
    const ids = this.dictatedIds;
    this.dictatedIds = new Set();
    const status = this.assistApi.status();
    // No Grátis o ditado continua; só a pontuação pela IA é dos planos pagos
    if (!editor || ids.size === 0 || !status?.enabled || status.remaining === 0 || status.writerTools === false) {
      return;
    }
    const paragraphs = dictatedParagraphs(editor.state.doc, ids);
    if (wordCount(paragraphs) < MIN_DICTATED_WORDS) {
      return;
    }
    this.punctuating.set(true);
    try {
      const result = await firstValueFrom(this.assistApi.punctuate(paragraphs.map((p) => p.text)));
      const fixes = result.paragraphs
        .filter((f) => paragraphs[f.index])
        .map((f) => ({ id: paragraphs[f.index].id, before: paragraphs[f.index].text, after: f.text }));
      if (fixes.length === 0) {
        this.toast.add({ severity: 'info', summary: translate('editor.chapterEditor.ditadoJaPontuado'), life: 3000 });
        return;
      }
      this.punctuationChosen.set(new Set(fixes.map((f) => f.id)));
      this.punctuation.set(fixes);
    } catch (error) {
      this.toast.add({ severity: 'warn', summary: problemMessage(error, translate('editor.chapterEditor.pontuarFalhou')), life: 5000 });
    } finally {
      this.punctuating.set(false);
    }
  }

  togglePunctuation(id: string, on: boolean): void {
    const next = new Set(this.punctuationChosen());
    if (on) {
      next.add(id);
    } else {
      next.delete(id);
    }
    this.punctuationChosen.set(next);
  }

  acceptPunctuation(): void {
    const editor = this.editor;
    const fixes = (this.punctuation() ?? []).filter((f) => this.punctuationChosen().has(f.id));
    this.punctuation.set(null);
    if (editor && fixes.length > 0) {
      const changed = applyPunctuation(editor, fixes);
      this.toast.add({ severity: 'success', summary: translate('editor.chapterEditor.ditadoPontuado', { n: changed }), life: 3000 });
    }
  }

  toggleProofreadOff(): void {
    this.editor?.chain().focus().toggleProofreadOff().run();
  }

  ignoreIssue(issue: PlacedIssue): void {
    this.proofreader?.ignore(issue);
    this.issue.set(null);
  }

  /** A palavra entra no dicionário do livro e deixa de ser marcada em todos os capítulos. */
  async addToDictionary(issue: PlacedIssue): Promise<void> {
    const bookId = this.bookId();
    if (!bookId) {
      return;
    }
    try {
      await firstValueFrom(this.api.addDictionaryWord(bookId, issue.word));
      this.proofreader?.accept(issue.word);
      this.issue.set(null);
      this.toast.add({ severity: 'success', summary: translate('editor.chapterEditor.noDicionarioDoLivro', { p0: issue.word }), life: 2500 });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 5000 });
    }
  }

  openIllustrationPicker(): void {
    if (!this.universeId()) {
      this.toast.add({ severity: 'info', summary: translate('editor.chapterEditor.abrindoABibliotecaDo'), life: 3000 });
      return;
    }
    this.pickerOpen.set(true);
  }

  insertIllustration(image: UniverseImage): void {
    this.imageUrls.set(image.id, image.url);
    if (this.pickerTarget === 'background') {
      this.pickerTarget = 'text';
      this.imagesTick.update((n) => n + 1);
      this.setPage({ ...this.page(), imageId: image.id });
      return;
    }
    this.editor?.chain().focus().insertIllustration({ imageId: image.id, caption: image.caption }).run();
  }

  /** A ilustração de fundo da página (livro ilustrado). */
  openBackgroundPicker(): void {
    this.pickerTarget = 'background';
    this.openIllustrationPicker();
  }

  /** Muda o desenho da página e salva pela fila do salvamento automático (a versão do capítulo muda junto). */
  setPage(page: PageDesign): void {
    const imageChanged = page.imageId !== this.page().imageId;
    this.page.set(page);
    if (imageChanged) {
      this.measureBackground();
    }
    this.autosave?.setPage(page).catch((error: unknown) =>
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('editor.chapterEditor.naoFoiPossivelSalvar')), life: 5000 }),
    );
  }

  /** O tamanho em pixels da ilustração de fundo, para o DPI na impressão. */
  private measureBackground(): void {
    this.backgroundPx.set(null);
    const url = this.backgroundUrl();
    if (!url) {
      return;
    }
    const img = new Image();
    img.onload = () => this.backgroundPx.set([img.naturalWidth, img.naturalHeight]);
    img.src = url;
  }

  /**
   * Livro ilustrado: um bloco de texto novo. A quebra de bloco vai para o fim do texto (o cursor fica depois dela,
   * para escrever o bloco) e o bloco entra no desenho, no jeito do último.
   */
  addTextBlock(): void {
    if (!this.editor) {
      return;
    }
    const page = this.page();
    const last = boxView(page, page.boxes?.length ?? 0);
    this.editor.chain().focus('end').insertContent([{ type: 'sceneBreak' }, { type: 'paragraph' }]).run();
    this.setPage({ ...page, boxes: [...(page.boxes ?? []), newTextBox(last)] });
  }

  /** Tira o bloco {@code index} (a partir de 1): a quebra antes dele some e o texto dele volta para o anterior. */
  removeTextBlock(index: number): void {
    if (!this.editor || index < 1) {
      return;
    }
    let seen = 0;
    let at: { from: number; to: number } | null = null;
    this.editor.state.doc.forEach((node, offset) => {
      if (node.type.name === 'sceneBreak' && ++seen === index && !at) {
        at = { from: offset, to: offset + node.nodeSize };
      }
    });
    const found = at as { from: number; to: number } | null;
    if (found) {
      this.editor.view.dispatch(this.editor.state.tr.delete(found.from, found.to));
    }
    const page = this.page();
    const boxes = [...(page.boxes ?? [])];
    boxes.splice(index - 1, 1);
    this.setPage({ ...page, boxes });
  }

  /** Os parágrafos do texto, para a prévia da página. */
  private refreshPageText(): void {
    if (!this.pictureBook() || !this.editor) {
      return;
    }
    const blocks: string[][] = [[]];
    this.editor.state.doc.forEach((node) => {
      if (node.type.name === 'sceneBreak') {
        blocks.push([]);
      } else if (node.type.name === 'paragraph' || node.type.name === 'heading') {
        const text = node.textContent.trim();
        if (text) {
          blocks[blocks.length - 1].push(text);
        }
      }
    });
    this.pageBlocks.set(blocks);
  }

  setIllustrationCaption(caption: string): void {
    const selected = this.selectedIllustration();
    const editor = this.editor;
    if (!selected || !editor) {
      return;
    }
    const node = editor.state.doc.nodeAt(selected.pos);
    if (node?.type.name === 'illustration') {
      editor.view.dispatch(editor.state.tr.setNodeMarkup(selected.pos, undefined, { ...node.attrs, caption: caption || null }));
    }
  }

  removeIllustration(): void {
    const selected = this.selectedIllustration();
    const editor = this.editor;
    const node = selected && editor ? editor.state.doc.nodeAt(selected.pos) : null;
    if (editor && selected && node?.type.name === 'illustration') {
      editor.view.dispatch(editor.state.tr.delete(selected.pos, selected.pos + node.nodeSize));
      this.selectedIllustration.set(null);
    }
  }

  /** Nota de rodapé nova, no lugar do cursor. */
  newFootnote(): void {
    this.footnote.set({ pos: null, text: null });
  }

  saveFootnote(text: string): void {
    const note = this.footnote();
    const editor = this.editor;
    if (!note || !editor) {
      return;
    }
    if (note.pos === null) {
      editor.chain().focus().insertFootnote(text).run();
    } else {
      const node = editor.state.doc.nodeAt(note.pos);
      if (node?.type.name === 'footnote') {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(note.pos, undefined, { ...node.attrs, text }));
      }
    }
    this.footnote.set(null);
  }

  removeFootnote(): void {
    const note = this.footnote();
    const editor = this.editor;
    const node = note?.pos !== null && note && editor ? editor.state.doc.nodeAt(note.pos) : null;
    if (editor && note?.pos !== null && note && node?.type.name === 'footnote') {
      editor.view.dispatch(editor.state.tr.delete(note.pos, note.pos + node.nodeSize));
    }
    this.footnote.set(null);
  }

  private updateSelectedIllustration(): void {
    const selection = this.editor?.state.selection;
    if (selection instanceof NodeSelection && selection.node.type.name === 'footnote') {
      this.footnote.set({ pos: selection.from, text: selection.node.attrs['text'] as string });
    } else if (this.footnote()?.pos !== null && this.footnote() !== null) {
      this.footnote.set(null);
    }
    if (selection instanceof NodeSelection && selection.node.type.name === 'illustration') {
      this.selectedIllustration.set({ pos: selection.from, caption: selection.node.attrs['caption'] as string | null });
    } else if (this.selectedIllustration()) {
      this.selectedIllustration.set(null);
    }
  }

  /** Endereço das imagens da biblioteca, para desenhar as ilustrações do capítulo. */
  private async loadImageUrls(universeId: string): Promise<void> {
    try {
      for (const image of await firstValueFrom(this.universeApi.listImages(universeId))) {
        this.imageUrls.set(image.id, image.url);
      }
      window.dispatchEvent(new Event(ILLUSTRATIONS_LOADED));
      this.imagesTick.update((n) => n + 1);
      if (this.pictureBook()) {
        this.measureBackground();
      }
    } catch {
      // sem a lista, a ilustração mostra só a legenda
    }
  }

  /** O botão do topo abre e fecha as notas do livro (flutuantes). */
  openNotesPanel(): void {
    this.floatOpen.update((open) => !open);
  }

  /** As notas antigas, presas a trechos deste capítulo. */
  openAnchoredNotes(): void {
    this.notesPanel()?.open();
  }

  /** Nota do livro pela barra: abre as notas flutuantes; com trecho selecionado, ele vai citado na nota. */
  addNote(): void {
    const editor = this.editor;
    if (!editor) {
      return;
    }
    const { from, to, empty } = editor.state.selection;
    this.notesFloat()?.startNew(empty ? null : editor.state.doc.textBetween(from, to, ' '));
  }

  insertSceneBreak(): void {
    this.editor?.chain().focus().insertSceneBreak().run();
  }

  undo(): void {
    this.editor?.chain().focus().undo().run();
  }

  redo(): void {
    this.editor?.chain().focus().redo().run();
  }

  // ===== Título, navegação e salvamento =====

  async saveTitle(): Promise<void> {
    const title = this.title().trim();
    if (!title || title === this.savedTitle || !this.autosave) {
      this.title.set(this.savedTitle);
      return;
    }
    try {
      await this.autosave.rename(title);
      this.savedTitle = title;
    } catch (error) {
      this.title.set(this.savedTitle);
      this.autosave.errorMessage.set(problemMessage(error, translate('editor.chapterEditor.naoFoiPossivelRenomear')));
    }
  }

  async back(): Promise<void> {
    await this.autosave?.flush();
    const bookId = this.bookId();
    await this.router.navigate(bookId ? ['/books', bookId] : ['/books']);
  }

  retrySave(): void {
    void this.autosave?.flush();
  }

  toggleFocusMode(): void {
    this.focusMode.update((value) => !value);
  }

  // ===== Conflito =====

  async keepMine(): Promise<void> {
    this.resolving.set(true);
    try {
      await this.autosave?.keepMine();
      this.conflictServer.set(null);
    } finally {
      this.resolving.set(false);
    }
  }

  async useServer(): Promise<void> {
    this.resolving.set(true);
    try {
      const server = this.conflictServer() ?? (await firstValueFrom(this.api.getChapter(this.chapterId())));
      await this.autosave?.useServer(server);
      this.editor?.commands.setContent(server.content, { emitUpdate: false });
      this.conflictServer.set(null);
      this.updateWords();
    } finally {
      this.resolving.set(false);
    }
  }

  // ===== Ciclo de vida da página =====

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.autosave?.hasUnsavedChanges()) {
      void this.autosave.flush();
      // O texto já está no aparelho, mas avisamos quem fecha a aba com algo ainda não enviado
      event.preventDefault();
    }
  }

  onVisibilityChange(): void {
    // No celular, trocar de app é o momento mais comum de perda de texto
    if (document.visibilityState === 'hidden') {
      void this.autosave?.flush();
    }
  }

  private updateWords(): void {
    this.words.set(countWords(this.editor?.getText({ blockSeparator: '\n' }) ?? ''));
    this.celebrateGoal();
  }

  /** Carrega quem pode ser mencionado e atualiza nomes de quem foi renomeado desde a última vez. */
  private async loadMentionTargets(): Promise<void> {
    const bookId = this.bookId();
    if (!bookId) {
      return;
    }
    try {
      const book = await firstValueFrom(this.api.getBook(bookId));
      const universeId = book.universeId;
      this.universeId.set(universeId);
      this.needsRating.set(!book.ageRating);
      this.printGeometry = printGeometry(book.layout);
      this.bookLayout.set(book.layout);
      this.pageIds.set(book.chapters.map((c) => c.id));
      void this.loadImageUrls(universeId);
      const [characters, places, lore] = await Promise.all([
        firstValueFrom(this.universeApi.listCharacters(universeId)),
        firstValueFrom(this.universeApi.listPlaces(universeId)),
        firstValueFrom(this.universeApi.listLore(universeId)),
      ]);
      this.characters.set(characters.map((c) => ({ id: c.id, name: c.name })));
      this.mentionTargets = [
        ...characters.map((c) => ({ id: c.id, kind: 'character' as const, label: c.name, hint: translate('editor.chapterEditor.personagem'), aliases: c.aliases })),
        ...places.map((p) => ({ id: p.id, kind: 'place' as const, label: p.name, hint: translate('editor.chapterEditor.lugar'), aliases: p.aliases })),
        ...lore.map((l) => ({ id: l.id, kind: 'lore' as const, label: l.name, hint: LORE_HINT[l.type] ?? translate('editor.chapterEditor.mundo'), aliases: l.aliases })),
      ];
      if (this.editor && refreshMentionLabels(this.editor, this.mentionTargets) > 0) {
        this.autosave?.markChanged();
      }
      this.scheduleNameScan(0);
    } catch {
      // sem a lista, o "@" não sugere nada; o resto do editor segue normal
    }
  }

  private async loadWritingStats(): Promise<void> {
    try {
      const stats = await firstValueFrom(this.writing.stats());
      this.goalCelebrated = stats.goalReached; // já batida antes de abrir: não comemora de novo
      this.writingStats.set(stats);
    } catch {
      // sem a meta, o editor segue normal
    }
  }

  /** Uma vez por abertura do capítulo, no momento em que a meta do dia é batida. */
  private celebrateGoal(): void {
    const stats = this.writingStats();
    if (this.goalCelebrated || !stats?.goal || !this.goalReached()) {
      return;
    }
    this.goalCelebrated = true;
    const streak = streakAfterToday(stats, this.todayWords() ?? 0);
    this.toast.add({
      severity: 'success',
      summary: translate('editor.chapterEditor.metaDoDiaBatida'),
      detail: streak > 1 ? translate('editor.chapterEditor.diasSeguidos', { p0: streak }) : translate('editor.chapterEditor.continueAmanhaParaComecar'),
      life: 5000,
    });
  }

  private updateToolbar(): void {
    const editor = this.editor;
    if (!editor) {
      return;
    }
    this.toolbar.set({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      heading: editor.isActive('heading'),
      blockquote: editor.isActive('blockquote'),
      callout: editor.isActive('callout') ? (editor.getAttributes('callout')['kind'] as string) : null,
      indent: editor.isActive('paragraph', { indent: true }),
      align: (editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph')['align'] as TextAlign | null) ?? null,
      povId: editor.isActive('heading') ? ((editor.getAttributes('heading')['pov'] as string | null) ?? null) : null,
      proofreadOff: editor.isActive('proofreadOff'),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    });
  }
}
