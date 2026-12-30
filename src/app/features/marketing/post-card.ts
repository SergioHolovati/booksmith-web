import { Component, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { firstValueFrom } from 'rxjs';

import { CARD_TEXT_MAX, MarketingApi, MarketingPost, postText } from '../../core/api/marketing.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { CARD_SIZE, CardFormat, cardFileName, fitQuote, wrapLines } from '../shelf/quote-card';

export interface CardColors {
  bg: string;
  accent: string;
  text: string;
  soft: string;
}

const FALLBACK: CardColors = { bg: '#0d0b0a', accent: '#ea9846', text: '#f5f2ee', soft: '#c9c2ba' };
const PROSE = "'Literata', Georgia, serif";
const UI = "'Inter', system-ui, sans-serif";

/** A luminância relativa (WCAG) de uma cor #rrggbb. */
export function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * As cores da imagem a partir da paleta do kit: o fundo é a cor mais escura (se não for escura o bastante, um quase
 * preto), o destaque é a cor que mais aparece sobre o fundo. O texto é sempre claro sobre o fundo escuro.
 */
export function cardColors(palette: string[]): CardColors {
  const colors = palette.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase());
  if (!colors.length) {
    return FALLBACK;
  }
  const byDark = [...colors].sort((a, b) => luminance(a) - luminance(b));
  const bg = luminance(byDark[0]) <= 0.06 ? byDark[0] : FALLBACK.bg;
  const accent = colors
    .filter((c) => c !== bg)
    .sort((a, b) => contrast(b, bg) - contrast(a, bg))
    .find((c) => contrast(c, bg) >= 3) ?? FALLBACK.accent;
  return { bg, accent, text: FALLBACK.text, soft: FALLBACK.soft };
}

/** O texto da imagem: a frase do post ou, sem ela, a ideia (sem espaços sobrando, no tamanho). */
export function cardTextOf(post: Pick<MarketingPost, 'cardText' | 'idea'>): string {
  return (post.cardText ?? post.idea ?? '').replace(/\s+/g, ' ').trim().slice(0, CARD_TEXT_MAX);
}

/** Desenha a imagem do post: a frase grande, a capa (se houver), o título e o endereço da página. */
export function drawPostCard(ctx: CanvasRenderingContext2D, format: CardFormat,
  { text, title, link, colors, cover }: { text: string; title: string; link: string; colors: CardColors; cover: HTMLImageElement | null }): void {
  const { width, height } = CARD_SIZE[format];
  const pad = 100;
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.15, height * 0.1, 10, width * 0.15, height * 0.1, width);
  glow.addColorStop(0, `${colors.accent}55`);
  glow.addColorStop(1, `${colors.accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = colors.accent;
  ctx.fillRect(pad, format === 'story' ? 240 : 130, 110, 8);

  // O pé: capa pequena, título e endereço
  const footHeight = cover ? 330 : 170;
  const footTop = height - pad - footHeight - (format === 'story' ? 160 : 0);
  let textLeft = pad;
  if (cover && cover.naturalWidth > 0) {
    const h = footHeight;
    const w = Math.min(h * (cover.naturalWidth / cover.naturalHeight), 260);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 30;
    ctx.drawImage(cover, pad, footTop, w, h);
    ctx.restore();
    textLeft = pad + w + 50;
  }
  ctx.textBaseline = 'top';
  ctx.fillStyle = colors.text;
  ctx.font = `600 50px ${UI}`;
  const titleLines = wrapLines(title, width - textLeft - pad, (s) => ctx.measureText(s).width).slice(0, 3);
  const titleTop = cover ? footTop + footHeight - titleLines.length * 62 - 70 : footTop;
  titleLines.forEach((line, i) => ctx.fillText(line, textLeft, titleTop + i * 62));
  ctx.fillStyle = colors.accent;
  ctx.font = `600 34px ${UI}`;
  const linkLines = wrapLines(link, width - textLeft - pad, (s) => ctx.measureText(s).width).slice(0, 1);
  ctx.fillText(linkLines[0] ?? '', textLeft, titleTop + titleLines.length * 62 + 18);

  // A frase, no maior tamanho que cabe entre o traço e o pé
  const top = (format === 'story' ? 240 : 130) + 80;
  const fit = fitQuote(text, width - pad * 2, footTop - top - 80, (s, size) => {
    ctx.font = `700 ${size}px ${PROSE}`;
    return ctx.measureText(s).width;
  }, { from: 96, min: 44 });
  ctx.fillStyle = colors.text;
  ctx.font = `700 ${fit.size}px ${PROSE}`;
  fit.lines.forEach((line, i) => ctx.fillText(line, pad, top + i * fit.size * 1.3));
}

/**
 * A imagem pronta do post: a frase (editável), feed ou stories, com ou sem a capa, nas cores da marca. É feita aqui
 * no aparelho; "Compartilhar" manda a imagem com a legenda (no celular, direto para o Instagram ou o TikTok).
 */
@Component({
  selector: 'app-post-card',
  imports: [TPipe, FormsModule, ButtonModule, InputTextModule],
  template: `
    <div class="backdrop" role="dialog" aria-modal="true" [attr.aria-label]="'marketing.posts.card.titulo' | t" (click)="closed.emit()"
      (keydown.escape)="closed.emit()" data-post-card>
      <div class="sheet glass-card" tabindex="-1" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
        <div class="head">
          <h2>{{ 'marketing.posts.card.titulo' | t }} · {{ 'marketing.posts.dia' | t: { n: post().day } }}</h2>
          <button type="button" class="close" (click)="closed.emit()" [attr.aria-label]="'marketing.posts.card.fechar' | t">
            <i class="pi pi-times" aria-hidden="true"></i></button>
        </div>
        <label class="field">
          <span>{{ 'marketing.posts.card.frase' | t }}</span>
          <input pInputText [ngModel]="text()" (ngModelChange)="text.set($event)" [attr.maxlength]="max" data-card-text />
          <small class="muted">{{ 'marketing.posts.card.fraseDica' | t: { n: max } }}</small>
        </label>
        <div class="formats">
          <button type="button" class="chip" [class.on]="format() === 'feed'" (click)="format.set('feed')" data-card-feed>
            {{ 'marketing.posts.card.feed' | t }}</button>
          <button type="button" class="chip" [class.on]="format() === 'story'" (click)="format.set('story')" data-card-story>
            {{ 'marketing.posts.card.stories' | t }}</button>
          @if (coverUrl()) {
            <label class="chip check"><input type="checkbox" [checked]="withCover()" (change)="withCover.set(!withCover())"
              data-card-cover /> {{ 'marketing.posts.card.capa' | t }}</label>
          }
        </div>
        <canvas #canvas class="preview" [class.story]="format() === 'story'" role="img" [attr.aria-label]="shownText()"></canvas>
        <div class="actions">
          @if (canShareFiles) {
            <p-button [label]="'marketing.posts.card.compartilhar' | t" icon="pi pi-share-alt" (onClick)="share()" data-card-share />
          }
          <p-button [label]="'marketing.posts.card.baixar' | t" icon="pi pi-download" severity="secondary" [outlined]="canShareFiles"
            (onClick)="download()" data-card-download />
          @if (changed()) {
            <p-button [label]="'marketing.posts.card.salvarFrase' | t" icon="pi pi-check" [text]="true" [loading]="saving()"
              (onClick)="saveText()" data-card-save />
          }
        </div>
        <p class="small muted">{{ 'marketing.posts.card.explica' | t }}</p>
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
    .head { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    h2 { margin: 0; font-size: 1.05rem; }
    .close { background: none; border: 0; color: var(--bs-text); min-width: var(--bs-touch); min-height: var(--bs-touch); cursor: pointer; }
    .field { display: flex; flex-direction: column; gap: .3rem; }
    .formats { display: flex; flex-wrap: wrap; gap: .4rem; }
    .chip { min-height: 40px; padding: .2rem .9rem; border: 1px solid var(--bs-border); border-radius: 999px; background: none;
      color: var(--bs-text); font: inherit; font-size: .85rem; cursor: pointer; display: inline-flex; align-items: center; gap: .4rem; }
    .chip.on { border-color: var(--bs-accent); }
    .preview { width: 100%; height: auto; aspect-ratio: 1080 / 1350; border-radius: var(--bs-radius-sm); background: #0d0b0a; }
    .preview.story { aspect-ratio: 1080 / 1920; max-height: 60dvh; width: auto; align-self: center; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
    p { margin: 0; }
  `,
})
export class PostCardComponent {
  private readonly api = inject(MarketingApi);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();
  readonly post = input.required<MarketingPost>();
  readonly title = input.required<string>();
  readonly palette = input.required<string[]>();
  readonly coverUrl = input<string | null>(null);
  /** O endereço que vai escrito na imagem (a página do livro, ou o site). */
  readonly link = input.required<string>();
  readonly closed = output<void>();
  readonly saved = output<MarketingPost>();

  readonly max = CARD_TEXT_MAX;
  readonly format = signal<CardFormat>('feed');
  readonly withCover = signal(true);
  readonly text = signal('');
  readonly saving = signal(false);
  readonly shownText = computed(() => this.text().replace(/\s+/g, ' ').trim() || cardTextOf(this.post()));
  readonly changed = computed(() => this.text().trim() !== (this.post().cardText ?? '').trim() && this.text().trim() !== '');
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly cover = signal<HTMLImageElement | null>(null);
  readonly canShareFiles = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });

  constructor() {
    queueMicrotask(() => {
      this.text.set(cardTextOf(this.post()));
      const url = this.coverUrl();
      if (url) {
        const image = new Image();
        image.onload = () => this.cover.set(image);
        image.src = url;
      }
    });
    effect(() => {
      const element = this.canvas()?.nativeElement;
      const format = this.format();
      const text = this.shownText();
      const cover = this.withCover() ? this.cover() : null;
      if (element) {
        void this.render(element, format, text, cover);
      }
    });
  }

  private async render(element: HTMLCanvasElement, format: CardFormat, text: string, cover: HTMLImageElement | null): Promise<void> {
    const { width, height } = CARD_SIZE[format];
    element.width = width;
    element.height = height;
    try {
      await document.fonts?.ready;
    } catch {
      // segue com a letra que tiver
    }
    const ctx = element.getContext('2d');
    if (ctx) {
      drawPostCard(ctx, format, { text, title: this.title(), link: this.link(), colors: cardColors(this.palette()), cover });
    }
  }

  private blob(): Promise<Blob | null> {
    const element = this.canvas()?.nativeElement;
    return new Promise((resolve) => (element ? element.toBlob(resolve, 'image/png') : resolve(null)));
  }

  async share(): Promise<void> {
    const blob = await this.blob();
    if (!blob) {
      return;
    }
    const file = new File([blob], cardFileName(this.title()), { type: 'image/png' });
    try {
      await navigator.share({ files: [file], text: postText(this.post()) });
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

  async saveText(): Promise<void> {
    this.saving.set(true);
    try {
      const post = await firstValueFrom(this.api.saveCardText(this.bookId(), this.post().id, this.text().trim()));
      this.saved.emit(post);
      this.toast.add({ severity: 'success', summary: translate('marketing.page.salvo') });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.saving.set(false);
    }
  }
}
