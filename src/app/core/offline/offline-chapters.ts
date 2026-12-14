import { Injectable, effect, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../api/manuscript.api';
import { isNetworkError, problemOf } from '../api/problem';
import { AuthService } from '../auth/auth.service';
import { translate } from '../i18n/i18n';
import { BookDetail, ChapterSummary, PageDesign } from '../models/book.models';
import { Chapter } from '../models/chapter.models';
import { DraftStore } from '../util/draft-store';
import { addForeignWords, takeForeignWords } from '../util/foreign-words';
import { offlineKey } from './offline-cache.interceptor';
import { OfflineStore, PendingChapter } from './offline-store';

/**
 * Escrever sem internet (app Android e PWA): capítulo novo criado no aparelho, e o envio de tudo quando a rede volta.
 *
 * - Capítulo novo sem rede: nasce com um id gerado aqui, entra no livro guardado no aparelho e abre no editor; o
 *   texto vai para o rascunho local como qualquer outro.
 * - Rede de volta (ou sessão renovada): primeiro os capítulos novos (o servidor aceita o id do aparelho e não
 *   duplica num envio repetido), depois o texto dos capítulos que não estão abertos no editor (o editor aberto
 *   envia o próprio). Conflito (409) fica para quando a pessoa abrir o capítulo, como sempre.
 */
@Injectable({ providedIn: 'root' })
export class OfflineChapters {
  private readonly api = inject(ManuscriptApi);
  private readonly store = inject(OfflineStore);
  private readonly drafts = inject(DraftStore);
  private readonly auth = inject(AuthService);

  /** Capítulos abertos agora no editor: o editor envia o texto deles. */
  private readonly open = new Set<string>();
  private syncing: Promise<void> | null = null;

  constructor() {
    window.addEventListener('online', () => void this.sync());
    // Sessão aberta ou renovada (inclusive ao voltar do modo offline): envia o que ficou no aparelho
    effect(() => {
      if (this.auth.accessToken()) {
        queueMicrotask(() => void this.sync());
      }
    });
  }

  /**
   * Cria o capítulo: com rede, no servidor; sem rede, neste aparelho (só em livro já aberto aqui antes).
   * @returns o capítulo, para abrir no editor
   */
  async create(bookId: string, title?: string): Promise<{ id: string }> {
    const id = crypto.randomUUID();
    try {
      return await firstValueFrom(this.api.createChapter(bookId, title, id));
    } catch (error) {
      if (!isNetworkError(error)) {
        throw error;
      }
      const created = await this.createHere(bookId, id, title);
      if (!created) {
        throw error;
      }
      return created;
    }
  }

  editorOpened(chapterId: string): void {
    this.open.add(chapterId);
  }

  editorClosed(chapterId: string): void {
    this.open.delete(chapterId);
  }

  /** Antes do editor salvar: um capítulo criado sem rede precisa existir no servidor. */
  async ensureCreated(chapterId: string): Promise<void> {
    if (await this.store.isPending(chapterId)) {
      await this.sync();
    }
  }

  /** Envia o que ficou no aparelho. Uma rodada por vez; sem sessão ou sem rede, não faz nada. */
  sync(): Promise<void> {
    if (!this.auth.accessToken() || !navigator.onLine) {
      return Promise.resolve();
    }
    this.syncing ??= this.run().finally(() => (this.syncing = null));
    return this.syncing;
  }

  private async run(): Promise<void> {
    const userId = this.auth.user()?.id;
    if (!userId) {
      return;
    }
    for (const chapter of await this.store.pending(userId)) {
      if (!(await this.sendNew(chapter))) {
        return; // sem rede de novo: tenta na próxima
      }
    }
    for (const draft of await this.drafts.all()) {
      if (this.open.has(draft.chapterId) || (await this.store.isPending(draft.chapterId))) {
        continue;
      }
      const foreign = takeForeignWords(draft.chapterId);
      try {
        await firstValueFrom(this.api.saveChapterContent(draft.chapterId, draft.baseVersion, draft.content, foreign));
        await this.drafts.delete(draft.chapterId);
      } catch (error) {
        addForeignWords(draft.chapterId, foreign);
        if (isNetworkError(error)) {
          return;
        }
        // Conflito ou capítulo apagado em outro aparelho: o rascunho fica; o editor resolve ao abrir
      }
    }
  }

  /** @returns false quando a rede caiu de novo no meio */
  private async sendNew(chapter: PendingChapter): Promise<boolean> {
    try {
      await firstValueFrom(this.api.createChapter(chapter.bookId, chapter.title, chapter.id));
      await this.store.removePending(chapter.id);
      return true;
    } catch (error) {
      if (isNetworkError(error)) {
        return false;
      }
      const status = problemOf(error)?.status;
      if (status === 409 || status === 404) {
        // O livro foi apagado em outro aparelho (ou o id não serve): o texto vira cópia de segurança e o pendente sai
        const draft = await this.drafts.get(chapter.id);
        if (draft) {
          await this.drafts.backup(chapter.id, draft.content);
          await this.drafts.delete(chapter.id);
        }
        await this.store.removePending(chapter.id);
      }
      return true;
    }
  }

  /** O capítulo novo neste aparelho, no livro guardado aqui. Null quando o livro nunca foi aberto neste aparelho. */
  private async createHere(bookId: string, id: string, title?: string): Promise<{ id: string } | null> {
    const userId = this.auth.user()?.id;
    if (!userId) {
      return null;
    }
    const bookKey = offlineKey(userId, `/books/${bookId}`);
    const book = await this.store.getResponse<BookDetail>(bookKey);
    if (!book) {
      return null;
    }
    const position = book.chapters.length + 1;
    const name = title?.trim() || translate(book.pictureBook ? 'common.offlineMode.pageTitle' : 'common.offlineMode.chapterTitle', { n: position });
    const now = new Date().toISOString();
    const page = null as unknown as PageDesign; // o editor completa com o desenho padrão
    const summary: ChapterSummary = {
      id, title: name, position, wordCount: 0, version: 0, updatedAt: now, partTitle: null, page, completedAt: null,
    };
    const chapter: Chapter = {
      id, bookId, title: name, position, language: book.language, content: { type: 'doc', content: [{ type: 'paragraph' }] },
      wordCount: 0, contentHash: '', version: 0, updatedAt: now, genre: book.genre, page, pictureBook: book.pictureBook,
    };
    await this.store.putResponse(bookKey, userId, { ...book, chapters: [...book.chapters, summary] });
    await this.store.putResponse(offlineKey(userId, `/chapters/${id}`), userId, chapter);
    await this.store.addPending({ id, userId, bookId, title: name, createdAt: Date.now() });
    return { id };
  }
}
