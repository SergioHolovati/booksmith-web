import { Component, computed, input } from '@angular/core';

import { environment } from '../../../environments/environment';

/** Os ornamentos de canto da diagramação (os mesmos desenhos do PDF, em public/ornaments). */
export type BuiltInOrnament = 'none' | 'classic' | 'floral' | 'deco' | 'leaves' | 'filigree' | 'vine' | 'arabesque';

/** Um dos desenhos prontos ou um criado com IA (`custom:<id>`, guardado na biblioteca de ornamentos). */
export type OrnamentStyle = BuiltInOrnament | `custom:${string}`;

const OTHERS: Exclude<BuiltInOrnament, 'none' | 'classic'>[] = ['floral', 'deco', 'leaves', 'filigree', 'vine', 'arabesque'];

const CUSTOM = /^custom:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** O id do ornamento criado com IA, ou null quando é um desenho pronto. */
export function customOrnamentId(style: string | null | undefined): string | null {
  return style && CUSTOM.test(style) ? style.slice('custom:'.length) : null;
}

/** A imagem (canto superior esquerdo) de um ornamento da biblioteca; os outros cantos são espelhados. */
export function customOrnamentImage(id: string): string {
  return `${environment.apiBaseUrl}/ornaments/${id}/image.png`;
}

/**
 * O desenho da Estante: o que o autor escolheu na diagramação; sem escolha ("none") ou obra publicada antes dele,
 * o clássico. A Estante sempre mostra a folha com ornamento.
 */
export function shelfOrnament(style: string | null | undefined): Exclude<OrnamentStyle, 'none'> {
  if (customOrnamentId(style)) {
    return style as `custom:${string}`;
  }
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
  readonly url = computed(() => {
    const style = this.ornament();
    const custom = customOrnamentId(style);
    if (custom) {
      return `url('${customOrnamentImage(custom)}')`;
    }
    return style === 'none' ? null : `url('/ornaments/${style}.png')`;
  });
}
