import { Component, computed, input } from '@angular/core';

/** Os ornamentos de canto da diagramação (os mesmos desenhos do PDF, em public/ornaments). */
export type OrnamentStyle = 'none' | 'classic' | 'floral' | 'deco' | 'leaves' | 'filigree' | 'vine' | 'arabesque';

const OTHERS: Exclude<OrnamentStyle, 'none' | 'classic'>[] = ['floral', 'deco', 'leaves', 'filigree', 'vine', 'arabesque'];

/**
 * O desenho da Estante: o que o autor escolheu na diagramação; sem escolha ("none") ou obra publicada antes dele,
 * o clássico. A Estante sempre mostra a folha com ornamento.
 */
export function shelfOrnament(style: string | null | undefined): Exclude<OrnamentStyle, 'none'> {
  return OTHERS.find((s) => s === style) ?? 'classic';
}

/**
 * Ornamento nos quatro cantos do elemento pai (que precisa de `position: relative`). O desenho é uma máscara: pega a
 * cor de `--orn-color` (padrão: a do texto), então serve no tema escuro, claro e sépia. Tamanho em `--orn-size` e
 * distância da borda em `--orn-inset`. Só decoração: escondido dos leitores de tela.
 */
@Component({
  selector: 'app-page-ornaments',
  template: `
    @if (url(); as u) {
      @for (corner of corners; track corner) {
        <span class="orn" [class]="'orn ' + corner" [style.--orn-image]="u" [attr.data-ornament]="ornament()"></span>
      }
    }
  `,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host { position: absolute; inset: 0; pointer-events: none; }
    .orn { position: absolute; width: var(--orn-size, 44px); height: var(--orn-size, 44px);
      background: var(--orn-color, currentColor); opacity: var(--orn-opacity, .6);
      -webkit-mask: var(--orn-image) no-repeat center / contain; mask: var(--orn-image) no-repeat center / contain; }
    .tl { top: var(--orn-inset, 8px); left: var(--orn-inset, 8px); }
    .tr { top: var(--orn-inset, 8px); right: var(--orn-inset, 8px); transform: scaleX(-1); }
    .bl { bottom: var(--orn-inset, 8px); left: var(--orn-inset, 8px); transform: scaleY(-1); }
    .br { bottom: var(--orn-inset, 8px); right: var(--orn-inset, 8px); transform: scale(-1, -1); }
  `,
})
export class PageOrnamentsComponent {
  readonly ornament = input<OrnamentStyle>('classic');
  readonly corners = ['tl', 'tr', 'bl', 'br'];
  readonly url = computed(() => (this.ornament() === 'none' ? null : `url('/ornaments/${this.ornament()}.png')`));
}
