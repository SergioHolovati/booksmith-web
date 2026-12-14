import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, of, switchMap, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { isNetworkError } from '../api/problem';
import { AuthService } from '../auth/auth.service';
import { OfflineStore } from './offline-store';

/**
 * As leituras que o app precisa para escrever sem internet: a lista de livros, o livro (com os capítulos), o
 * capítulo e o universo do livro (menções no editor). Só estas ficam guardadas no aparelho.
 */
const ID = '[0-9a-fA-F-]{36}';
const OFFLINE_READS = [
  /^\/books$/,
  new RegExp(`^/books/${ID}$`),
  new RegExp(`^/chapters/${ID}$`),
  /^\/universes$/,
  new RegExp(`^/universes/${ID}(/(characters|places|lore|timeline))?$`),
];

/** A chave de uma leitura guardada: a pessoa e o caminho (com os parâmetros) depois de /api/v1. */
export function offlineKey(userId: string, pathWithParams: string): string {
  return `${userId}|${pathWithParams}`;
}

/**
 * Com rede, guarda a resposta de cada leitura da lista acima; sem rede (status 0), responde com a última guardada
 * para a mesma pessoa. Sem nada guardado, o erro de rede segue como antes.
 */
export const offlineCacheInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET' || !req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }
  const path = req.url.slice(environment.apiBaseUrl.length);
  if (!OFFLINE_READS.some((pattern) => pattern.test(path))) {
    return next(req);
  }
  const userId = inject(AuthService).user()?.id;
  if (!userId) {
    return next(req);
  }
  const store = inject(OfflineStore);
  const key = offlineKey(userId, req.urlWithParams.slice(environment.apiBaseUrl.length));

  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse && event.status === 200) {
        store.putResponse(key, userId, event.body).catch(() => undefined);
      }
    }),
    catchError((error: unknown) => {
      if (!isNetworkError(error)) {
        return throwError(() => error);
      }
      return from(store.getResponse(key)).pipe(
        switchMap((body) =>
          body === undefined
            ? throwError(() => error)
            : of(new HttpResponse({ status: 200, body, url: req.urlWithParams })),
        ),
      );
    }),
  );
};
