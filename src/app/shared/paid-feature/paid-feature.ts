import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../../core/i18n/t.pipe';

/** Aviso no lugar de uma funcionalidade que o plano da conta não tem, com o caminho para os planos. */
@Component({
  selector: 'app-paid-feature',
  imports: [RouterLink, TPipe],
  template: `
    <p class="paid-note" data-paid-feature [attr.data-plan]="plan()">
      <i class="pi pi-star" aria-hidden="true"></i>
      @if (text()) {
        <span>{{ text() }}</span>
      }
      <span>{{ (plan() === 'AUTOR' ? 'common.paidFeature.autor' : 'common.paidFeature.escritor') | t }}</span>
      <a routerLink="/plano">{{ 'common.paidFeature.verPlanos' | t }}</a>
    </p>
  `,
  styles: `
    .paid-note {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: .35rem;
      margin: .25rem 0;
      font-size: .9rem;
      color: var(--bs-text-soft);
    }

    i {
      color: var(--bs-ember);
    }
  `,
})
export class PaidFeatureComponent {
  readonly plan = input<'ESCRITOR' | 'AUTOR'>('ESCRITOR');
  /** O nome da funcionalidade, antes do aviso (opcional). */
  readonly text = input<string>('');
}
