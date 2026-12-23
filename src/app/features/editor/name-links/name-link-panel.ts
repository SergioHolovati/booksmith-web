import { Component, input, output } from '@angular/core';

import { TPipe } from '../../../core/i18n/t.pipe';
import { NameHit, NameOption } from './name-links';

/**
 * Tocar num nome sublinhado: ligar este à ficha, ligar todos do capítulo ou dizer que não é ela. Fica logo acima da
 * barra de formatação, como as sugestões do corretor.
 */
@Component({
  imports: [TPipe],
  selector: 'app-name-link-panel',
  template: `
    <section class="pf-panel" role="dialog" [attr.aria-label]="'editor.nameLink.titulo' | t" data-name-link>
      <div class="pf-head">
        <span class="pf-kind">{{ 'editor.nameLink.titulo' | t }}</span>
        <button type="button" class="pf-close" (click)="dismiss.emit()" [attr.aria-label]="'editor.proofreadPanel.fechar' | t">
          <i class="pi pi-times"></i></button>
      </div>
      <p class="pf-message">{{ 'editor.nameLink.pergunta' | t: { p0: hit().text } }}</p>
      @for (option of hit().options; track option.target.id) {
        <div class="pf-suggestions">
          <button type="button" class="pf-suggestion" (mousedown)="$event.preventDefault()" (click)="linkOne.emit(option)"
            [attr.data-name-link-one]="option.target.id">
            <i class="pi" [class.pi-user]="option.target.kind === 'character'" [class.pi-map-marker]="option.target.kind === 'place'"
              [class.pi-sun]="option.target.kind === 'lore'" aria-hidden="true"></i>
            {{ 'editor.nameLink.ligarA' | t: { p0: option.target.label } }}
            <small class="hint">{{ option.target.hint }}</small>
          </button>
          @if (count() > 1) {
            <button type="button" class="pf-suggestion secondary" (mousedown)="$event.preventDefault()"
              (click)="linkAll.emit(option)" [attr.data-name-link-all]="option.target.id">
              {{ 'editor.nameLink.ligarTodos' | t: { p0: count() } }}</button>
          }
        </div>
      }
      <div class="pf-actions">
        <button type="button" class="pf-link" (click)="ignore.emit()" data-name-ignore>{{ 'editor.nameLink.naoE' | t }}</button>
      </div>
    </section>
  `,
  styleUrl: '../proofread/proofread-panel.scss',
  styles: `
    .pf-suggestions { margin-bottom: .4rem; }
    .pf-suggestion { display: inline-flex; align-items: center; gap: .4rem; }
    .pf-suggestion.secondary { border-color: var(--bs-border); background: var(--bs-surface); font-weight: 500; }
    .hint { color: var(--bs-muted); font-weight: 400; }
  `,
})
export class NameLinkPanelComponent {
  readonly hit = input.required<NameHit>();
  /** Quantas vezes o mesmo nome aparece como texto no capítulo. */
  readonly count = input(1);
  readonly linkOne = output<NameOption>();
  readonly linkAll = output<NameOption>();
  readonly ignore = output<void>();
  readonly dismiss = output<void>();
}
