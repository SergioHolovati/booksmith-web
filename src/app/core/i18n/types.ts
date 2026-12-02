import type { Translation } from 'primeng/api';

import type { pt } from './pt';

/** A mesma forma do português, com texto em cada folha: o inglês precisa ter todas as chaves. */
export type Translations<T> = {
  [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? readonly string[] : Translations<T[K]>;
};

export type Dictionary = Translations<Omit<typeof pt, 'primeng'>> & { primeng: Translation };

/** As chaves com texto: `auth.login.title`, `common.save`… (as da PrimeNG ficam de fora). */
type Paths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : T[K] extends readonly unknown[]
      ? never
      : Paths<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type TranslationKey = Paths<Omit<typeof pt, 'primeng'>>;

/** Valores para `{nome}`; vazio (null/undefined) vira texto vazio. */
export type TranslationParams = Record<string, string | number | null | undefined>;
