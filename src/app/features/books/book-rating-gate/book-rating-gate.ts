import { Component, inject, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { problemMessage } from '../../../core/api/problem';
import { AgeRating, BookDetail } from '../../../core/models/api.models';
import { AGE_RATINGS, AGE_RATING_HINT, AGE_RATING_LABEL } from '../book-labels';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

/**
 * Livro criado antes da classificação indicativa: o autor escolhe antes de continuar (não fecha sem escolher).
 * Aparece na página do livro, no editor e na publicação da Estante.
 */
@Component({
  selector: 'app-book-rating-gate',
  imports: [TPipe, ButtonModule, DialogModule, MessageModule],
  template: `
    <p-dialog [header]="'books.bookRatingGate.qualAClassificacaoDo' | t" [visible]="true" [modal]="true" [closable]="false"
      [closeOnEscape]="false" [draggable]="false" [style]="{ width: 'min(460px, calc(100vw - 32px))' }"
      data-rating-gate>
      <p class="small">{{ 'books.bookRatingGate.agoraTodoLivroTem' | t }} <strong>{{ 'books.bookRatingGate.editarLivro' | t }}</strong>.</p>
      <div class="ratings" role="radiogroup" [attr.aria-label]="'books.bookRatingGate.classificacaoIndicativa' | t">
        @for (r of ratings; track r) {
          <button type="button" class="chip" role="radio" [class.on]="chosen() === r" [attr.aria-checked]="chosen() === r"
            (click)="chosen.set(r)" [attr.data-gate-rating]="r">{{ label[r] }}</button>
        }
      </div>
      @if (chosen(); as r) { <p class="small muted">{{ hint[r] }}</p> }
      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" /> }
      <ng-template #footer>
        <p-button [label]="'books.bookRatingGate.salvar' | t" icon="pi pi-check" [disabled]="!chosen()" [loading]="saving()" (onClick)="save()"
          data-gate-save />
      </ng-template>
    </p-dialog>
  `,
  styles: `
    .ratings { display: flex; flex-wrap: wrap; gap: .4rem; margin: .5rem 0; }
    .chip { min-height: var(--bs-touch); padding: .3rem .9rem; border: 1px solid var(--bs-border); border-radius: 999px;
      background: transparent; color: var(--bs-text); font: inherit; cursor: pointer; }
    .chip.on { border-color: var(--bs-ember); box-shadow: 0 0 0 1px var(--bs-ember); }
  `,
})
export class BookRatingGateComponent {
  private readonly api = inject(ManuscriptApi);

  readonly bookId = input.required<string>();
  readonly saved = output<BookDetail>();

  readonly ratings = AGE_RATINGS;
  readonly label = AGE_RATING_LABEL;
  readonly hint = AGE_RATING_HINT;
  readonly chosen = signal<AgeRating | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  async save(): Promise<void> {
    const rating = this.chosen();
    if (!rating) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      this.saved.emit(await firstValueFrom(this.api.updateAgeRating(this.bookId(), rating)));
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.bookRatingGate.naoFoiPossivelSalvar')));
    } finally {
      this.saving.set(false);
    }
  }
}
