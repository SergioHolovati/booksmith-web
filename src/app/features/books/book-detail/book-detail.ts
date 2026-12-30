import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ContinuityApi } from '../../../core/api/continuity.api';
import { ShelfApi } from '../../../core/api/shelf.api';
import { ShelfAccess } from '../../../core/api/shelf-access';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { OfflineChapters } from '../../../core/offline/offline-chapters';
import { NovelaApi } from '../../../core/api/novela.api';
import { MarketingApi } from '../../../core/api/marketing.api';
import { UniverseApi } from '../../../core/api/universe.api';
import { problemMessage } from '../../../core/api/problem';
import {
  BookDetail,
  ChapterSummary,
  CharacterSummary,
  ContinuityOverview,
  PlaceSummary,
  TimelineEvent,
} from '../../../core/models/api.models';
import { formatCount } from '../../../core/util/word-count';
import { trimSize } from '../../../core/util/print-geometry';
import { DEFAULT_PAGE } from '../../editor/page-designer/page-designer';
import { compressForPrint, isSpreadImage, naturalOrder, pageTitle } from '../illustration-pages';
import { BookCoverComponent } from '../book-cover';
import { groupIcon, groupLabel, isGroup } from '../../universes/groups';
import type { UniverseKind } from '../../../core/models/universe.models';
import { BookTypesApi, localized, unitPlural } from '../../../core/api/book-types.api';
import { KIND_LABEL, LANGUAGE_LABEL, STATUS_LABEL, castLabel, hasCast, hasPlotIdeas, hasPlotTools, isPictureBook, isPoetry, timelineLabel } from '../book-labels';
import { BookIdeasComponent } from '../book-ideas/book-ideas';
import { AskBookComponent } from '../ask-book/ask-book';
import { BookRatingGateComponent } from '../book-rating-gate/book-rating-gate';
import { BookTextsComponent } from '../book-texts/book-texts';
import { PlotIdeasComponent } from '../plot-ideas/plot-ideas';
import { FindReplaceComponent } from '../find-replace/find-replace';
import { bookPagesSummary } from '../page-organizer/organizer-items';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { VoiceCommandComponent } from '../../voice/voice-command';

/**
 * Páginas impressas do livro ilustrado: a folha de rosto, cada página e a dupla (2). A dupla começa numa página par
 * (a esquerda do livro aberto): se cair numa ímpar, entra uma página em branco antes. {@code missing}: quantas faltam
 * para um múltiplo de 4, como as gráficas imprimem.
 */
export function printedPages(chapters: { page?: { spread?: boolean } | null }[]): { total: number; blanks: number; missing: number } | null {
  if (!chapters.length) {
    return null;
  }
  let last = 1; // a folha de rosto
  let blanks = 0;
  for (const chapter of chapters) {
    if (chapter.page?.spread) {
      if ((last + 1) % 2 !== 0) {
        last++;
        blanks++;
      }
      last += 2;
    } else {
      last++;
    }
  }
  return { total: last, blanks, missing: (4 - (last % 4)) % 4 };
}

@Component({
  selector: 'app-book-detail',
  imports: [TPipe, FindReplaceComponent, BookRatingGateComponent, RouterLink, ButtonModule, ConfirmDialogModule, DialogModule, ProgressSpinnerModule, BookCoverComponent, AskBookComponent, BookTextsComponent,
    PlotIdeasComponent, BookIdeasComponent, VoiceCommandComponent],
  providers: [ConfirmationService],
  templateUrl: './book-detail.html',
  styleUrl: './book-detail.scss',
})
export class BookDetailComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly offlineChapters = inject(OfflineChapters);
  private readonly router = inject(Router);
  private readonly toast = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  private readonly universe = inject(UniverseApi);
  private readonly continuity = inject(ContinuityApi);
  private readonly shelf = inject(ShelfApi);
  /** A Estante fechada ao público some da tela do livro para quem não está liberado. */
  private readonly shelfAccess = inject(ShelfAccess);
  readonly shelfOpen = this.shelfAccess.open;

  readonly bookId = input.required<string>();

  readonly book = signal<BookDetail | null>(null);
  /** Janela de buscar e trocar. */
  readonly findOpen = signal(false);
  /** A novela só aparece para as contas liberadas (enquanto o vídeo é testado). */
  readonly novelaOpen = signal(false);
  private readonly novelaApi = inject(NovelaApi);
  readonly marketingOpen = signal(false);
  private readonly marketingApi = inject(MarketingApi);
  private readonly bookTypes = inject(BookTypesApi);

  /** Classificação escolhida no aviso (livros de antes dela). */
  onRated(book: BookDetail): void {
    this.book.set(book);
  }
  readonly error = signal<string | null>(null);
  readonly creatingChapter = signal(false);
  /** Importando ilustrações: quantas já foram e de quantas (null = parado). */
  readonly importing = signal<{ done: number; total: number } | null>(null);
  private cancelImport = false;
  readonly reordering = signal(false);
  /** Parte: o capítulo que a abre (diálogo aberto) e o nome em edição. */
  /** O capítulo sendo renomeado pela lista (sem abrir o editor). */
  readonly hasCast = hasCast;
  readonly hasPlotTools = hasPlotTools;
  readonly hasPlotIdeas = hasPlotIdeas;
  readonly castLabel = castLabel;
  readonly timelineLabel = timelineLabel;
  /** Livro infantil ilustrado: os capítulos são as páginas. */
  readonly pictureBook = computed(() => this.book()?.pictureBook ?? isPictureBook(this.book()?.genre));
  /** Livro de poesia: os capítulos são os poemas. */
  readonly poetry = computed(() => isPoetry(this.book()?.genre));
  /** "Poemas", "Receitas", "Entradas": a unidade do tipo no plural (null até o catálogo chegar). */
  readonly unitsLabel = computed(() => {
    const unit = localized(this.bookTypes.of(this.book()?.genre)?.unit);
    return unit ? unitPlural(unit) : null;
  });
  /** Os capítulos na ordem, para o comando por voz. */
  readonly chapterIds = computed(() => this.book()?.chapters.map((c) => c.id) ?? []);
  readonly printedPages = computed(() => printedPages(this.book()?.chapters ?? []));
  /** As páginas antes e depois da história (folha de rosto, dedicatória…): quantas e quantas faltam completar. */
  readonly pagesSummary = computed(() => {
    const book = this.book();
    if (!book || (this.pictureBook() && book.layout?.autoPages === false)) {
      return null;
    }
    return bookPagesSummary(book.pages);
  });
  readonly titleChapter = signal<ChapterSummary | null>(null);
  readonly titleDraft = signal('');
  readonly savingTitle = signal(false);
  readonly partChapter = signal<ChapterSummary | null>(null);
  readonly partDraft = signal('');
  readonly savingPart = signal(false);
  /** Personagens do universo do livro; null enquanto carrega (ou se falhar: o livro abre do mesmo jeito). */
  readonly characters = signal<CharacterSummary[] | null>(null);
  readonly places = signal<PlaceSummary[] | null>(null);
  readonly timeline = signal<TimelineEvent[] | null>(null);
  readonly continuityOverview = signal<ContinuityOverview | null>(null);
  /** Nome do universo do livro (uma série pode compartilhar um); null enquanto carrega. */
  readonly universeName = signal<string | null>(null);
  /** O universo do livro é uma série (livro que não é ficção): o link diz "Série". */
  /** O agrupamento do livro; o link só aparece quando é um (o caderno do livro avulso não tem link). */
  readonly universeKind = signal<UniverseKind | null>(null);
  readonly groupLabel = groupLabel;
  readonly groupIcon = groupIcon;
  /** Comentários de leitores na Estante que o autor ainda não viu (selo do botão "Na Estante"). */
  readonly newComments = signal(0);
  readonly placePreview = computed(() =>
    (this.places() ?? [])
      .slice(0, 3)
      .map((p) => p.name)
      .join(', '),
  );
  readonly characterPreview = computed(() =>
    (this.characters() ?? [])
      .slice(0, 3)
      .map((c) => c.name)
      .join(', '),
  );

  readonly totalWords = computed(() => this.book()?.chapters.reduce((sum, c) => sum + c.wordCount, 0) ?? 0);
  /** "Continuar escrevendo" abre o capítulo editado por último. */
  readonly lastChapter = computed(() =>
    [...(this.book()?.chapters ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null,
  );

  readonly statusLabel = STATUS_LABEL;
  readonly kindLabel = KIND_LABEL;
  readonly languageLabel = LANGUAGE_LABEL;
  readonly formatCount = formatCount;

  constructor() {
    void this.bookTypes.ensure();
    queueMicrotask(() => {
      void this.load();
      firstValueFrom(this.novelaApi.access()).then((a) => this.novelaOpen.set(a.enabled), () => this.novelaOpen.set(false));
      firstValueFrom(this.marketingApi.access()).then((a) => this.marketingOpen.set(a.enabled), () => this.marketingOpen.set(false));
    });
  }

  async load(): Promise<void> {
    this.error.set(null);
    try {
      const book = await firstValueFrom(this.api.getBook(this.bookId()));
      this.book.set(book);
      void this.loadCharacters(book.universeId);
      firstValueFrom(this.continuity.overview(book.id)).then(
        (overview) => this.continuityOverview.set(overview),
        () => this.continuityOverview.set(null),
      );
      if (!this.pictureBook() && (await this.shelfAccess.refresh())) {
        firstValueFrom(this.shelf.unseenComments(book.id)).then(
          (unseen) => this.newComments.set(unseen.count),
          () => this.newComments.set(0),
        );
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.bookDetail.naoFoiPossivelAbrir')));
    }
  }

  private async loadCharacters(universeId: string): Promise<void> {
    const [characters, places, timeline] = await Promise.allSettled([
      firstValueFrom(this.universe.listCharacters(universeId)),
      firstValueFrom(this.universe.listPlaces(universeId)),
      firstValueFrom(this.universe.timeline(universeId)),
    ]);
    this.characters.set(characters.status === 'fulfilled' ? characters.value : null);
    this.places.set(places.status === 'fulfilled' ? places.value : null);
    this.timeline.set(timeline.status === 'fulfilled' ? timeline.value : null);
    firstValueFrom(this.universe.listUniverses()).then(
      (universes) => {
        const found = universes.find((u) => u.id === universeId);
        this.universeName.set(found && isGroup(found.kind) ? found.name : null);
        this.universeKind.set(found?.kind ?? null);
      },
      () => this.universeName.set(null),
    );
  }

  async newChapter(): Promise<void> {
    this.creatingChapter.set(true);
    try {
      // Sem internet, nasce neste aparelho e sobe quando a rede voltar
      const chapter = await this.offlineChapters.create(this.bookId());
      await this.router.navigate(['/write', chapter.id]);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('books.bookDetail.naoFoiPossivelCriar')) });
    } finally {
      this.creatingChapter.set(false);
    }
  }

  /**
   * Livro ilustrado: várias ilustrações de uma vez, uma página nova para cada (no fim do livro, na ordem dos nomes
   * dos arquivos). Imagem na proporção do livro aberto vira página dupla. Uma que falhe não para as outras.
   */
  async importIllustrations(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = naturalOrder(Array.from(input.files ?? []));
    input.value = '';
    const book = this.book();
    if (!files.length || !book) {
      return;
    }
    const [trimW, trimH] = trimSize(book.layout);
    const failed: string[] = [];
    let created = 0;
    this.cancelImport = false;
    this.importing.set({ done: 0, total: files.length });
    for (const [i, file] of files.entries()) {
      if (this.cancelImport) {
        break;
      }
      try {
        const art = await compressForPrint(file);
        const image = await firstValueFrom(this.universe.uploadImage(book.universeId, art.dataUrl, pageTitle(file.name), []));
        const chapter = await firstValueFrom(this.api.createChapter(book.id, pageTitle(file.name)));
        await firstValueFrom(this.api.setChapterPage(chapter.id, {
          ...DEFAULT_PAGE, imageId: image.id, spread: isSpreadImage(art.width, art.height, trimW, trimH),
        }));
        created++;
      } catch {
        failed.push(file.name);
      }
      this.importing.set({ done: i + 1, total: files.length });
    }
    this.importing.set(null);
    await this.load();
    if (created) {
      this.toast.add({ severity: 'success', life: 5000,
        summary: created === 1 ? translate('books.bookDetail.n1PaginaCriada') : translate('books.bookDetail.paginasCriadas', { p0: created }),
        detail: this.cancelImport ? translate('books.bookDetail.importacaoInterrompidaAsQue') : undefined });
    }
    if (failed.length) {
      this.toast.add({ severity: 'warn', life: 8000, summary: translate('books.bookDetail.algumasIlustracoesNaoForam'),
        detail: failed.slice(0, 5).join(', ') + (failed.length > 5 ? translate('books.bookDetail.eMais', { p0: failed.length - 5 }) : '') });
    }
  }

  stopImport(): void {
    this.cancelImport = true;
  }

  async move(index: number, direction: -1 | 1): Promise<void> {
    const book = this.book();
    const target = index + direction;
    if (!book || target < 0 || target >= book.chapters.length) {
      return;
    }

    const reordered = [...book.chapters];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    // Otimista: a lista muda na hora e volta se a API recusar
    this.book.set({ ...book, chapters: reordered });
    this.reordering.set(true);
    try {
      const saved = await firstValueFrom(this.api.reorderChapters(book.id, reordered.map((c) => c.id)));
      this.book.update((current) => (current ? { ...current, chapters: saved } : current));
    } catch (error) {
      this.book.set(book);
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('books.bookDetail.naoFoiPossivelReordenar')) });
    } finally {
      this.reordering.set(false);
    }
  }

  confirmDeleteChapter(chapter: ChapterSummary): void {
    this.confirm.confirm({
      header: translate('books.bookDetail.excluirCapitulo'),
      message: translate('books.bookDetail.vaiParaALixeira', { p0: chapter.title }),
      acceptLabel: translate('books.bookDetail.excluir'),
      rejectLabel: translate('books.bookDetail.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: async () => {
        try {
          await firstValueFrom(this.api.deleteChapter(chapter.id));
          this.book.update((b) => (b ? { ...b, chapters: b.chapters.filter((c) => c.id !== chapter.id) } : b));
        } catch (error) {
          this.toast.add({ severity: 'error', summary: problemMessage(error) });
        }
      },
    });
  }

  confirmDeleteBook(): void {
    const book = this.book();
    if (!book) {
      return;
    }
    this.confirm.confirm({
      header: translate('books.bookDetail.excluirLivro'),
      message: translate('books.bookDetail.eSeusCapitulosVao', { p0: book.title }),
      acceptLabel: translate('books.bookDetail.excluir'),
      rejectLabel: translate('books.bookDetail.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: async () => {
        try {
          await firstValueFrom(this.api.deleteBook(book.id));
          this.toast.add({ severity: 'success', summary: translate('books.bookDetail.livroMovidoParaA'), detail: translate('books.bookDetail.podeSerRestauradoPor') });
          await this.router.navigate(['/books']);
        } catch (error) {
          this.toast.add({ severity: 'error', summary: problemMessage(error) });
        }
      },
    });
  }

  /** O capítulo sendo marcado ou desmarcado como concluído. */
  readonly completing = signal<string | null>(null);

  async toggleCompleted(chapter: ChapterSummary): Promise<void> {
    this.completing.set(chapter.id);
    try {
      const saved = await firstValueFrom(this.api.setChapterCompleted(chapter.id, !chapter.completedAt));
      this.book.update((b) => (b ? {
        ...b,
        chapters: b.chapters.map((c) => (c.id === saved.id ? { ...c, completedAt: saved.completedAt } : c)),
      } : b));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 5000 });
    } finally {
      this.completing.set(null);
    }
  }

  editTitle(chapter: ChapterSummary): void {
    this.titleDraft.set(chapter.title);
    this.titleChapter.set(chapter);
    // O campo aparece com o diálogo: foca e seleciona o nome, para digitar por cima
    setTimeout(() => {
      const input = document.getElementById('chapter-title') as HTMLInputElement | null;
      input?.focus();
      input?.select();
    });
  }

  async saveTitle(): Promise<void> {
    const chapter = this.titleChapter();
    const book = this.book();
    const title = this.titleDraft().trim();
    if (!chapter || !book || !title || this.savingTitle()) {
      return;
    }
    if (title === chapter.title) {
      this.titleChapter.set(null);
      return;
    }
    this.savingTitle.set(true);
    try {
      const saved = await firstValueFrom(this.api.renameChapter(chapter.id, title));
      this.book.set({ ...book, chapters: book.chapters.map((c) => (c.id === saved.id ? { ...c, title: saved.title } : c)) });
      this.titleChapter.set(null);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 5000 });
    } finally {
      this.savingTitle.set(false);
    }
  }

  editPart(chapter: ChapterSummary): void {
    this.partDraft.set(chapter.partTitle ?? '');
    this.partChapter.set(chapter);
  }

  async savePart(): Promise<void> {
    const title = this.partDraft().trim();
    if (title) {
      await this.applyPart(title);
    }
  }

  async removePart(): Promise<void> {
    await this.applyPart(null);
  }

  private async applyPart(title: string | null): Promise<void> {
    const chapter = this.partChapter();
    const book = this.book();
    if (!chapter || !book) {
      return;
    }
    this.savingPart.set(true);
    try {
      const saved = await firstValueFrom(this.api.setChapterPart(chapter.id, title));
      this.book.set({ ...book, chapters: book.chapters.map((c) => (c.id === saved.id ? { ...c, partTitle: saved.partTitle } : c)) });
      this.partChapter.set(null);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 5000 });
    } finally {
      this.savingPart.set(false);
    }
  }
}

