import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * O logo do Booksmith (versão 1, 11/12/2026): livro aberto sobre a bigorna e o martelo acima, pronto para bater.
 * Mede 1em: o tamanho vem do `font-size` de quem usa. A borda do livro usa `--logo-gap` (o fundo atrás dele).
 */
@Component({
  selector: 'app-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 5 59 57" focusable="false">
      <path class="an" d="M1 40H55Q58 40 58 43V45H51C46 45 43 47 42 51L41.5 54C43 56 46 57 49 57V60H15V57C18 57 21 56 22.5 54L22 51C21 47 18 46 13 46C7 46 3 44 1 40Z"/>
      <path class="bk" d="M32 40C25 36 16 36 8 38.5L7 32C16 29.5 25 30 32 34Z"/>
      <path class="bk" d="M32 40C39 36 48 36 56 38.5L57 32C48 29.5 39 30 32 34Z"/>
      <path class="pg" d="M31.5 38C25 34.3 16 34.3 7.8 36.3M31.5 36C25 32.2 16 32.2 7.4 34.2M32.5 38C39 34.3 48 34.3 56.2 36.3M32.5 36C39 32.2 48 32.2 56.6 34.2M32 34V40"/>
      <g transform="translate(28.5 22.5) rotate(-30)">
        <rect class="hl" x="3" y="-2" width="23" height="4" rx="2"/>
        <rect class="hd" x="-4" y="-7" width="8" height="14" rx="1.6"/>
      </g>
    </svg>
  `,
  styles: `
    :host { display: inline-block; width: 1em; height: 1em; line-height: 0; flex: none; }
    svg { width: 100%; height: 100%; }
    .an, .hl { fill: #f4e7d4; }
    .bk { fill: #fff6ea; stroke: var(--logo-gap, #090909); stroke-width: 1.4; stroke-linejoin: round; paint-order: stroke; }
    .pg { fill: none; stroke: var(--bs-ember, #ff7a1a); stroke-width: 1.1; stroke-linecap: round; }
    .hd { fill: var(--bs-ember, #ff7a1a); }
  `,
})
export class BrandLogoComponent {}
