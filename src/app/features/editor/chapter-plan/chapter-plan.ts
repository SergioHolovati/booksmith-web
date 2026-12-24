import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { problemMessage } from '../../../core/api/problem';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

export const MAX_PLAN = 2000;

/** O texto a gravar: sem espaços nas pontas; vazio vira null (apaga o plano). */
export function normalizePlan(text: string): string | null {
  const clean = text.trim().slice(0, MAX_PLAN);
  return clean ? clean : null;
}

/**
 * Plano do capítulo no topo do editor: o que deve acontecer aqui (vem do esqueleto com IA ou a pessoa escreve).
 * Fica aberto quando há plano; grava ao sair do campo. Não entra no texto do livro nem na exportação.
 */
@Component({
  selector: 'app-chapter-plan',
  imports: [TPipe, FormsModule],
  template: `
    <section class="plan" [class.open]="open()" data-chapter-plan>
      <button type="button" class="toggle" (click)="open.set(!open())" [attr.aria-expanded]="open()">
        <i class="pi pi-compass" aria-hidden="true"></i>
        <span>{{ 'editor.chapterPlan.titulo' | t }}</span>
        @if (!open() && !text) { <span class="muted">· {{ 'editor.chapterPlan.vazio' | t }}</span> }
        <i class="pi chevron" [class.pi-chevron-down]="!open()" [class.pi-chevron-up]="open()" aria-hidden="true"></i>
      </button>
      @if (open()) {
        <textarea class="bs-input" rows="3" [maxlength]="max" [(ngModel)]="text" (blur)="save()"
          [placeholder]="'editor.chapterPlan.dica' | t" [attr.aria-label]="'editor.chapterPlan.titulo' | t"
          data-chapter-plan-text></textarea>
      }
    </section>
  `,
  styles: `
    .plan { margin: 0 auto .5rem; max-width: 46rem; padding: 0 1rem; }
    .toggle { display: flex; align-items: center; gap: .4rem; width: 100%; min-height: var(--bs-touch, 44px); padding: 0;
      border: 0; background: none; color: var(--bs-text-muted); font: inherit; font-size: .85rem; cursor: pointer; text-align: left; }
    .toggle .muted { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chevron { margin-left: auto; font-size: .75rem; }
    textarea { width: 100%; font-family: inherit; font-size: .9rem; line-height: 1.5; }
  `,
})
export class ChapterPlanComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly toast = inject(MessageService);

  readonly chapterId = input.required<string>();
  readonly plan = input<string | null | undefined>(null);
  readonly open = signal(false);
  readonly max = MAX_PLAN;
  text = '';
  private saved: string | null = null;

  constructor() {
    effect(() => {
      const plan = this.plan() ?? null;
      this.text = plan ?? '';
      this.saved = plan;
      this.open.set(!!plan);
    });
  }

  async save(): Promise<void> {
    const plan = normalizePlan(this.text);
    if (plan === this.saved) {
      return;
    }
    try {
      await firstValueFrom(this.api.setChapterPlan(this.chapterId(), plan));
      this.saved = plan;
      this.toast.add({ severity: 'success', summary: translate('editor.chapterPlan.salvo'), life: 2000 });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('editor.chapterPlan.naoSalvou')) });
    }
  }
}
