import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { PrimeNG } from 'primeng/config';

import { environment } from '../../../environments/environment';
import { en } from './en';
import { pt } from './pt';
import type { Dictionary, TranslationKey, TranslationParams } from './types';

/**
 * Idioma do app: português do Brasil ou inglês. O português ({@link pt}) é a fonte; o inglês tem a mesma forma. Os
 * textos têm chave tipada: chave errada ou tradução faltando quebra o build.
 *
 * <p>Os dois dicionários vão junto com o app (o idioma é decidido ao abrir, antes de qualquer tela).
 *
 * <p>Ordem: o idioma da conta (depois do login) > o escolhido neste aparelho > o do navegador (português para
 * `pt-*`, inglês para o resto). Trocar de idioma recarrega o app: todas as telas, datas e componentes saem no
 * idioma novo de uma vez.
 */
export type Lang = 'pt' | 'en';

const STORAGE_KEY = 'booksmith.lang';

/** O idioma desta abertura do app (trocar recarrega): lido já ao carregar, para datas e números saírem certos. */
const CURRENT: Lang = stored() ?? fromBrowser();
/** O dicionário desta abertura: os dois vão junto com o app, para listas de rótulos fora dos componentes saírem certas. */
const dictionary: Dictionary = CURRENT === 'en' ? en : pt;

/** `pt-BR` ou `en-US`, para `Intl`, `toLocaleString` e os pipes de data e número. */
export function appLocale(): string {
  return CURRENT === 'en' ? 'en-US' : 'pt-BR';
}

/** O texto da chave no idioma do app, fora de componentes (funções utilitárias). */
export function translate(key: TranslationKey, params?: TranslationParams): string {
  const text = lookup(dictionary, key) ?? lookup(pt, key) ?? key;
  return params ? interpolate(text, params) : text;
}

@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly http = inject(HttpClient);
  private readonly primeng = inject(PrimeNG);
  private triedSavingAccount = false;

  readonly lang = signal<Lang>(CURRENT);
  /** Para datas e números (`Intl`, pipes do Angular). */
  readonly locale = computed(() => (this.lang() === 'en' ? 'en-US' : 'pt-BR'));
  /** Como a API guarda o idioma da conta. */
  readonly accountLocale = computed(() => (this.lang() === 'en' ? 'en' : 'pt-BR'));

  /** Antes da primeira tela: o `lang` da página e os textos da PrimeNG no idioma deste aparelho. */
  init(): void {
    document.documentElement.lang = CURRENT === 'en' ? 'en' : 'pt-BR';
    this.primeng.setTranslation(dictionary.primeng);
  }

  /** O texto da chave no idioma atual, com os valores no lugar de `{nome}`. */
  t(key: TranslationKey, params?: TranslationParams): string {
    return translate(key, params);
  }

  /** Troca o idioma (e guarda na conta, se houver sessão) e recarrega o app. */
  async change(lang: Lang, signedIn: boolean): Promise<void> {
    remember(lang);
    if (signedIn) {
      await this.saveAccount(lang === 'en' ? 'en' : 'pt-BR').catch(() => undefined);
    }
    window.location.reload();
  }

  /**
   * Depois do login ou da renovação: a conta manda no idioma. Conta sem idioma ainda (antiga ou do Google) recebe o
   * deste aparelho.
   */
  adoptAccount(locale: string | null | undefined): void {
    if (!locale) {
      if (!this.triedSavingAccount) {
        this.triedSavingAccount = true;
        void this.saveAccount(this.accountLocale()).catch(() => undefined);
      }
      return;
    }
    const lang: Lang = locale === 'en' ? 'en' : 'pt';
    if (lang !== this.lang()) {
      remember(lang);
      window.location.reload();
    }
  }

  private saveAccount(locale: string): Promise<unknown> {
    return new Promise((resolve, reject) =>
      this.http.put(`${environment.apiBaseUrl}/profile/locale`, { locale }).subscribe({ next: resolve, error: reject }),
    );
  }
}

/** Manda o idioma do app para a API: as mensagens de erro voltam nele. */
export const languageInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }
  const lang = inject(I18n).lang() === 'en' ? 'en' : 'pt-BR';
  return next(req.clone({ setHeaders: { 'Accept-Language': lang } }));
};

function stored(): Lang | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'en' || value === 'pt' ? value : null;
  } catch {
    return null;
  }
}

function remember(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // sem armazenamento (modo privado): vale o idioma do navegador
  }
}

function fromBrowser(): Lang {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return (languages[0] ?? 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

function lookup(dictionary: object, key: string): string | undefined {
  let value: unknown = dictionary;
  for (const part of key.split('.')) {
    if (value === null || typeof value !== 'object') {
      return undefined;
    }
    value = (value as Record<string, unknown>)[part];
  }
  return typeof value === 'string' ? value : undefined;
}

function interpolate(text: string, params: TranslationParams): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name] ?? '') : match));
}
