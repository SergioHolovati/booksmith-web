import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ManuscriptApi } from '../api/manuscript.api';
import { AuthService } from '../auth/auth.service';
import { ChapterDraft, DraftStore } from '../util/draft-store';
import { offlineCacheInterceptor, offlineKey } from './offline-cache.interceptor';
import { OfflineChapters } from './offline-chapters';
import { OfflineStore, PendingChapter } from './offline-store';

/** O depósito do aparelho na memória (o jsdom não tem IndexedDB). */
class FakeOfflineStore {
  readonly responses = new Map<string, unknown>();
  readonly pendingChapters = new Map<string, PendingChapter>();
  getResponse = (key: string) => Promise.resolve(this.responses.get(key));
  putResponse = (key: string, _userId: string, body: unknown) => {
    this.responses.set(key, body);
    return Promise.resolve();
  };
  addPending = (c: PendingChapter) => {
    this.pendingChapters.set(c.id, c);
    return Promise.resolve();
  };
  pending = (userId: string) => Promise.resolve([...this.pendingChapters.values()].filter((c) => c.userId === userId));
  isPending = (id: string) => Promise.resolve(this.pendingChapters.has(id));
  removePending = (id: string) => {
    this.pendingChapters.delete(id);
    return Promise.resolve();
  };
  clear = () => Promise.resolve();
}

class FakeDrafts {
  readonly drafts = new Map<string, ChapterDraft>();
  readonly backups: string[] = [];
  get = (id: string) => Promise.resolve(this.drafts.get(id) ?? null);
  all = () => Promise.resolve([...this.drafts.values()]);
  delete = (id: string) => {
    this.drafts.delete(id);
    return Promise.resolve();
  };
  backup = (id: string) => {
    this.backups.push(id);
    return Promise.resolve();
  };
}

const offlineError = new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' });
const book = {
  id: 'b1', language: 'pt-BR', genre: 'NOVEL', pictureBook: false,
  chapters: [{ id: 'c1', title: 'Capítulo 1', position: 1 }],
};

function fakeAuth(token: string | null) {
  const accessToken = signal(token);
  return { accessToken, user: computed(() => ({ id: 'u1' })), offline: computed(() => accessToken() === null) };
}

describe('modo offline', () => {
  describe('leituras guardadas no aparelho', () => {
    function setup() {
      const store = new FakeOfflineStore();
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(withInterceptors([offlineCacheInterceptor])),
          provideHttpClientTesting(),
          { provide: OfflineStore, useValue: store },
          { provide: AuthService, useValue: fakeAuth('t') },
        ],
      });
      return { http: TestBed.inject(HttpClient), backend: TestBed.inject(HttpTestingController), store };
    }

    it('guarda o livro com rede e mostra o guardado sem rede', async () => {
      const { http, backend, store } = setup();
      const url = `${environment.apiBaseUrl}/books/0b9a4c1e-1111-4222-8333-444455556666`;

      const online = firstValueFrom(http.get(url));
      backend.expectOne(url).flush(book);
      expect(await online).toEqual(book);
      await Promise.resolve();
      expect(store.responses.get(offlineKey('u1', '/books/0b9a4c1e-1111-4222-8333-444455556666'))).toEqual(book);

      const offline = firstValueFrom(http.get(url));
      backend.expectOne(url).error(new ProgressEvent('error'), { status: 0 });
      expect(await offline).toEqual(book);
    });

    it('não guarda o que não serve offline e repassa os outros erros', async () => {
      const { http, backend, store } = setup();
      const other = `${environment.apiBaseUrl}/me/plan`;
      const request = firstValueFrom(http.get(other));
      backend.expectOne(other).flush({ plan: 'FREE' });
      await request;
      expect(store.responses.size).toBe(0);

      const url = `${environment.apiBaseUrl}/books`;
      const failed = firstValueFrom(http.get(url));
      backend.expectOne(url).flush({ detail: 'x' }, { status: 500, statusText: 'Erro' });
      await expect(failed).rejects.toBeInstanceOf(HttpErrorResponse);
    });
  });

  describe('capítulo novo sem rede', () => {
    function setup(createChapter: (bookId: string, title?: string, id?: string) => unknown, token: string | null = null) {
      const store = new FakeOfflineStore();
      const drafts = new FakeDrafts();
      const saved: string[] = [];
      const api = {
        createChapter,
        saveChapterContent: (id: string) => {
          saved.push(id);
          return of({ version: 1 });
        },
      };
      TestBed.configureTestingModule({
        providers: [
          { provide: ManuscriptApi, useValue: api },
          { provide: OfflineStore, useValue: store },
          { provide: DraftStore, useValue: drafts },
          { provide: AuthService, useValue: fakeAuth(token) },
        ],
      });
      return { chapters: TestBed.inject(OfflineChapters), store, drafts, saved };
    }

    it('nasce no aparelho, entra no livro guardado e fica para enviar', async () => {
      const { chapters, store } = setup(() => throwError(() => offlineError));
      store.responses.set(offlineKey('u1', '/books/b1'), book);

      const { id } = await chapters.create('b1');

      const cachedBook = store.responses.get(offlineKey('u1', '/books/b1')) as typeof book;
      expect(cachedBook.chapters.map((c) => c.title)).toEqual(['Capítulo 1', 'Capítulo 2']);
      expect(store.responses.get(offlineKey('u1', `/chapters/${id}`))).toMatchObject({ id, bookId: 'b1', version: 0 });
      expect([...store.pendingChapters.values()]).toMatchObject([{ id, bookId: 'b1', title: 'Capítulo 2' }]);
    });

    it('sem o livro guardado no aparelho, avisa o erro de rede', async () => {
      const { chapters } = setup(() => throwError(() => offlineError));
      await expect(chapters.create('b1')).rejects.toBe(offlineError);
    });

    it('com a rede de volta, envia o capítulo com o mesmo id e depois o texto dos capítulos fechados', async () => {
      const sent: (string | undefined)[] = [];
      const { chapters, store, drafts, saved } = setup((_bookId, _title, id) => {
        sent.push(id);
        return of({ id });
      }, 'token');
      store.pendingChapters.set('novo', { id: 'novo', userId: 'u1', bookId: 'b1', title: 'Capítulo 2', createdAt: 1 });
      drafts.drafts.set('fechado', { chapterId: 'fechado', content: { type: 'doc' }, baseVersion: 3, savedAt: 1 });
      drafts.drafts.set('aberto', { chapterId: 'aberto', content: { type: 'doc' }, baseVersion: 3, savedAt: 1 });
      chapters.editorOpened('aberto');

      await chapters.sync();

      expect(sent).toEqual(['novo']);
      expect(store.pendingChapters.size).toBe(0);
      expect(saved).toEqual(['fechado']);
      expect(drafts.drafts.has('fechado')).toBe(false);
      expect(drafts.drafts.has('aberto')).toBe(true);
    });
  });
});
