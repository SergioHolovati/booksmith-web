import { Pipe, PipeTransform, inject } from '@angular/core';

import { I18n } from './i18n';
import type { TranslationKey, TranslationParams } from './types';

/**
 * `{{ 'auth.login.title' | t }}` ou `{{ 'home.greeting' | t: { name: firstName() } }}`. Puro: trocar de idioma
 * recarrega o app.
 */
@Pipe({ name: 't' })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(key: TranslationKey, params?: TranslationParams): string {
    return this.i18n.t(key, params);
  }
}
