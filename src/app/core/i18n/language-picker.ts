import { Component, inject, input } from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { I18n, Lang } from './i18n';
import { TPipe } from './t.pipe';

/**
 * Escolha do idioma do app (português ou inglês). Com sessão, fica guardado na conta (e-mails e mensagens também
 * mudam); sem, só neste aparelho. Trocar recarrega o app.
 */
@Component({
  selector: 'app-language-picker',
  imports: [TPipe],
  template: `
    <label class="language" [class.compact]="compact()">
      @if (!compact()) {
        <span class="label">{{ 'common.language.label' | t }}</span>
      }
      <select class="bs-input" [value]="i18n.lang()" (change)="change($event)" data-language-picker
        [attr.aria-label]="'common.language.label' | t">
        <option value="pt">{{ 'common.language.pt' | t }}</option>
        <option value="en">{{ 'common.language.en' | t }}</option>
      </select>
      @if (!compact()) {
        <small class="muted">{{ 'common.language.hint' | t }}</small>
      }
    </label>
  `,
  styles: `
    .language { display: flex; flex-direction: column; gap: .35rem; }
    .language.compact { flex-direction: row; justify-content: center; }
    .language.compact select { width: auto; font-size: .85rem; padding: .3rem .5rem; }
    .label { font-weight: 600; }
  `,
})
export class LanguagePickerComponent {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);

  /** Só a lista, sem título nem explicação (telas de entrada). */
  readonly compact = input(false);

  change(event: Event): void {
    const lang = (event.target as HTMLSelectElement).value as Lang;
    if (lang !== this.i18n.lang()) {
      void this.i18n.change(lang, this.auth.isAuthenticated());
    }
  }
}
