import { Component, ElementRef, computed, effect, input, output, signal, viewChild } from '@angular/core';
import { ButtonModule } from 'primeng/button';

import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** O trecho no card: no máximo isso de caracteres (o resto vira "…", cortado numa palavra). */
export const QUOTE_MAX = 280;

export type CardFormat = 'feed' | 'story';
export const CARD_SIZE: Record<CardFormat, { width: number; height: number }> = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

/** Limpa o trecho: um espaço entre as palavras e, se for longo, corta na última palavra inteira com "…". */
export function cardQuote(text: string, max = QUOTE_MAX): string {
  const flat = text.replace(/\s+/g, ' ').trim().replace(/^["“”«»]+|["“”«»]+$/g, '').trim();
  if (flat.length <= max) {
    return flat;
  }
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.—-]+$/, '') + '…';
}

/** Quebra o texto em linhas que cabem em {@code maxWidth}, medindo com {@code measure}. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
}

/**
 * O maior tamanho de letra (de {@code from} até {@code min}, de 4 em 4) em que o trecho cabe na altura; devolve o
 * tamanho e as linhas. {@code measure(texto, tamanho)} mede a largura.
 */
export function fitQuote(text: string, maxWidth: number, maxHeight: number, measure: (s: string, size: number) => number,
  { from, min }: { from: number; min: number } = { from: 76, min: 36 }): { size: number; lines: string[] } {
  for (let size = from; size >= min; size -= 4) {
    const lines = wrapLines(text, maxWidth, (s) => measure(s, size));
    if (lines.length * size * 1.4 <= maxHeight) {
      return { size, lines };
    }
  }
  return { size: min, lines: wrapLines(text, maxWidth, (s) => measure(s, min)) };
}

/** O link do card, com a origem para o funil (utm_source=card). */
export function cardLink(origin: string, slug: string, chapter: number): string {
  const params = new URLSearchParams({ utm_source: 'card', utm_campaign: 'citacao', utm_content: slug });
  return `${origin.replace(/\/$/, '')}/estante/obra/${slug}/${chapter}?${params.toString()}`;
}

/** O nome do arquivo da imagem: o título sem acentos nem símbolos. */
export function cardFileName(title: string): string {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '').slice(0, 40);
  return `${base || 'trecho'}-booksmith.png`;
}

const BG = '#0d0b0a';
const EMBER = '#ea9846';
const TEXT = '#f2f2f2';
const SOFT = '#bdb6ae';
const PROSE = "'Literata', Georgia, serif";
const UI = "'Inter', system-ui, sans-serif";

/** Desenha o card: fundo escuro com brilho âmbar, aspas, o trecho, o título e o autor, e a marca no pé. */
export function drawCard(ctx: CanvasRenderingContext2D, format: CardFormat, quote: string, title: string, author: string): void {
  const { width, height } = CARD_SIZE[format];
  const pad = 110;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.85, height * 0.08, 20, width * 0.85, height * 0.08, width * 0.9);
  glow.addColorStop(0, 'rgba(234, 152, 70, 0.28)');
  glow.addColorStop(1, 'rgba(234, 152, 70, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Aspas grandes
  ctx.fillStyle = EMBER;
  ctx.font = `700 220px ${PROSE}`;
  ctx.textBaseline = 'top';
  ctx.fillText('“', pad - 14, format === 'story' ? 250 : 120);

  // O trecho, no maior tamanho que cabe
  const top = format === 'story' ? 520 : 360;
  const bottomReserve = format === 'story' ? 520 : 400;
  const fit = fitQuote(quote, width - pad * 2, height - top - bottomReserve, (s, size) => {
    ctx.font = `italic 400 ${size}px ${PROSE}`;
    return ctx.measureText(s).width;
  });
  ctx.fillStyle = TEXT;
  ctx.font = `italic 400 ${fit.size}px ${PROSE}`;
  fit.lines.forEach((line, i) => ctx.fillText(line, pad, top + i * fit.size * 1.4));

  // Título e autor
  const metaTop = top + fit.lines.length * fit.size * 1.4 + 60;
  ctx.fillStyle = EMBER;
  ctx.fillRect(pad, metaTop, 90, 6);
  ctx.fillStyle = TEXT;
  ctx.font = `600 46px ${UI}`;
  const titleLines = wrapLines(title, width - pad * 2, (s) => ctx.measureText(s).width).slice(0, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, pad, metaTop + 40 + i * 58));
  ctx.fillStyle = SOFT;
  ctx.font = `400 38px ${UI}`;
  ctx.fillText(author, pad, metaTop + 50 + titleLines.length * 58);

  // Marca
  ctx.fillStyle = SOFT;
  ctx.font = `500 34px ${UI}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(translate('shelf.quoteCard.leiaNaEstante'), pad, height - pad);
  ctx.fillStyle = EMBER;
  ctx.font = `700 40px ${UI}`;
  const brand = 'booksmith.com.br';
  ctx.fillText(brand, width - pad - ctx.measureText(brand).width, height - pad);
}

/**
 * O card de citação: prévia, formato (feed ou stories), compartilhar a imagem com o link (no celular, o menu do
 * aparelho) ou baixar. A imagem é feita aqui mesmo, no aparelho: nada vai para o servidor.
 */
@Component({
  selector: 'app-quote-card',
  imports: [TPipe, ButtonModule],
  template: `
    <div class="backdrop" role="dialog" aria-modal="true" [attr.aria-label]="'shelf.quoteCard.titulo' | t" (click)="closed.emit()"
      (keydown.escape)="closed.emit()" data-quote-card>
      <div class="sheet glass-card" tabindex="-1" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
        <div class="head">
          <h2>{{ 'shelf.quoteCard.titulo' | t }}</h2>
          <button type="button" class="close" (click)="closed.emit()" [attr.aria-label]="'shelf.quoteCard.fechar' | t">
            <i class="pi pi-times" aria-hidden="true"></i></button>
        </div>
        <div class="formats" role="radiogroup">
          <button type="button" class="chip" [class.on]="format() === 'feed'" (click)="format.set('feed')" data-card-feed>
            {{ 'shelf.quoteCard.feed' | t }}</button>
          <button type="button" class="chip" [class.on]="format() === 'story'" (click)="format.set('story')" data-card-story>
            {{ 'shelf.quoteCard.stories' | t }}</button>
        </div>
        <canvas #canvas class="preview" [class.story]="format() === 'story'" role="img" [attr.aria-label]="quoteText()"></canvas>
        <div class="actions">
          @if (canShareFiles) {
            <p-button [label]="'shelf.quoteCard.compartilhar' | t" icon="pi pi-share-alt" (onClick)="share()" data-card-share />
          }
          <p-button [label]="'shelf.quoteCard.baixar' | t" icon="pi pi-download" severity="secondary" [outlined]="canShareFiles"
            (onClick)="download()" data-card-download />
        </div>
        <p class="small muted">{{ 'shelf.quoteCard.explica' | t }}</p>
      </div>
    </div>
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: flex-end; justify-content: center;
      background: rgba(0, 0, 0, .6); }
    @media (min-width: 640px) { .backdrop { align-items: center; } }
    .sheet { width: min(480px, 100%); max-height: 100dvh; overflow-y: auto; display: flex; flex-direction: column; gap: .7rem;
      padding: 1rem; border-radius: var(--bs-radius) var(--bs-radius) 0 0; background: var(--bs-bg); }
    @media (min-width: 640px) { .sheet { border-radius: var(--bs-radius); } }
    .head { display: flex; justify-content: space-between; align-items: center; }
    h2 { margin: 0; font-size: 1.05rem; }
    .close { background: none; border: 0; color: var(--bs-text); min-width: var(--bs-touch); min-height: var(--bs-touch); cursor: pointer; }
    .formats { display: flex; gap: .4rem; }
    .chip { min-height: 40px; padding: .2rem .9rem; border: 1px solid var(--bs-border); border-radius: 999px; background: none;
      color: var(--bs-text); font: inherit; font-size: .85rem; cursor: pointer; }
    .chip.on { border-color: var(--bs-accent); }
    .preview { width: 100%; height: auto; aspect-ratio: 1080 / 1350; border-radius: var(--bs-radius-sm); background: #0d0b0a; }
    .preview.story { aspect-ratio: 1080 / 1920; max-height: 60dvh; width: auto; align-self: center; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
    p { margin: 0; }
  `,
})
export class QuoteCardComponent {
  readonly quote = input.required<string>();
  readonly title = input.required<string>();
  readonly author = input.required<string>();
  readonly slug = input.required<string>();
  readonly chapter = input.required<number>();
  readonly closed = output<void>();

  readonly format = signal<CardFormat>('feed');
  readonly quoteText = computed(() => cardQuote(this.quote()));
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  readonly canShareFiles = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });

  constructor() {
    effect(() => {
      const element = this.canvas()?.nativeElement;
      const format = this.format();
      const quote = this.quoteText();
      if (element) {
        void this.render(element, format, quote);
      }
    });
  }

  private async render(element: HTMLCanvasElement, format: CardFormat, quote: string): Promise<void> {
    const { width, height } = CARD_SIZE[format];
    element.width = width;
    element.height = height;
    try {
      await document.fonts?.ready; // Literata e Inter carregadas, senão o card sai com a letra padrão
    } catch {
      // segue com o que tiver
    }
    const ctx = element.getContext('2d');
    if (ctx) {
      drawCard(ctx, format, quote, this.title(), this.author());
    }
  }

  private blob(): Promise<Blob | null> {
    const element = this.canvas()?.nativeElement;
    return new Promise((resolve) => (element ? element.toBlob(resolve, 'image/png') : resolve(null)));
  }

  link(): string {
    return cardLink(location.origin, this.slug(), this.chapter());
  }

  async share(): Promise<void> {
    const blob = await this.blob();
    if (!blob) {
      return;
    }
    const file = new File([blob], cardFileName(this.title()), { type: 'image/png' });
    try {
      await navigator.share({ files: [file], text: `${translate('shelf.quoteCard.textoCompartilhar', { title: this.title() })} ${this.link()}` });
    } catch {
      // A pessoa fechou o menu de compartilhar
    }
  }

  async download(): Promise<void> {
    const blob = await this.blob();
    if (!blob) {
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cardFileName(this.title());
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
