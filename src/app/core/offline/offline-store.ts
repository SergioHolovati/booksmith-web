import { Injectable } from '@angular/core';

/**
 * O que o app guarda no aparelho para funcionar sem internet (IndexedDB, à parte dos rascunhos do editor):
 * - `responses`: a última resposta de cada leitura que importa offline (livros, capítulos, universo), por pessoa;
 * - `pending-chapters`: capítulos criados sem internet, que vão para o servidor quando a rede voltar.
 * Tudo é apagado ao sair da conta (aparelho compartilhado).
 */
export interface CachedResponse {
  key: string;
  userId: string;
  body: unknown;
  savedAt: number;
}

export interface PendingChapter {
  id: string;
  userId: string;
  bookId: string;
  title: string;
  createdAt: number;
}

const DB_NAME = 'booksmith-offline';
const DB_VERSION = 1;
const RESPONSES = 'responses';
const PENDING = 'pending-chapters';

@Injectable({ providedIn: 'root' })
export class OfflineStore {
  private db: Promise<IDBDatabase | null> | null = null;

  async getResponse<T>(key: string): Promise<T | undefined> {
    const found = await this.request<CachedResponse>(RESPONSES, 'readonly', (store) => store.get(key));
    return found?.body as T | undefined;
  }

  async putResponse(key: string, userId: string, body: unknown): Promise<void> {
    const entry: CachedResponse = { key, userId, body, savedAt: Date.now() };
    await this.request(RESPONSES, 'readwrite', (store) => store.put(entry));
  }

  async addPending(chapter: PendingChapter): Promise<void> {
    await this.request(PENDING, 'readwrite', (store) => store.put(chapter));
  }

  async pending(userId: string): Promise<PendingChapter[]> {
    const all = (await this.request<PendingChapter[]>(PENDING, 'readonly', (store) => store.getAll())) ?? [];
    return all.filter((c) => c.userId === userId).sort((a, b) => a.createdAt - b.createdAt);
  }

  async isPending(chapterId: string): Promise<boolean> {
    return !!(await this.request<PendingChapter>(PENDING, 'readonly', (store) => store.get(chapterId)));
  }

  async removePending(chapterId: string): Promise<void> {
    await this.request(PENDING, 'readwrite', (store) => store.delete(chapterId));
  }

  async clear(): Promise<void> {
    await this.request(RESPONSES, 'readwrite', (store) => store.clear());
    await this.request(PENDING, 'readwrite', (store) => store.clear());
  }

  private async request<T>(
    storeName: string,
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T | undefined> {
    const db = await this.open();
    if (!db) {
      return undefined;
    }
    return new Promise<T | undefined>((resolve, reject) => {
      const request = operation(db.transaction(storeName, mode).objectStore(storeName));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    });
  }

  /** null quando o IndexedDB não está disponível (ex.: modo privado de alguns navegadores): o app só não fica offline. */
  private open(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    this.db ??= new Promise((resolve) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(RESPONSES)) {
          db.createObjectStore(RESPONSES, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(PENDING)) {
          db.createObjectStore(PENDING, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
    return this.db;
  }
}
