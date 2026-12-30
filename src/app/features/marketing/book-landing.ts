import { Component, computed, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';

import { MarketingApi, PublicBookPage, StoreLink } from '../../core/api/marketing.api';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** A cor de destaque da página: a primeira da marca, ou a do app. Só enfeite (borda e botões), nunca texto. */
export function accentOf(palette: string[]): string | null {
  return palette.find((c) => /^#[0-9a-f]{6}$/i.test(c)) ?? null;
}

/**
 * A página aberta do livro (`/l/<endereço>`), sem conta: capa, slogan, logline, sinopse, ganchos, "para quem gostou
 * de" e os botões das lojas. O clique conta (sem dado de quem clicou) e abre a loja numa aba nova.
 */
@Component({
  selector: 'app-book-landing',
  imports: [TPipe],
  template: `
    <main class="landing" [style.--accent]="accent()" data-book-landing>
      @if (notFound()) {
        <p class="muted center" data-landing-not-found>{{ 'marketing.publico.naoEncontrada' | t }}</p>
      } @else if (page(); as p) {
        <article>
          @if (p.coverUrl) {
            <img class="cover" [src]="p.coverUrl" [alt]="p.title" data-landing-cover />
          }
          <h1 data-landing-title>{{ p.title }}</h1>
          @if (p.slogan) {
            <p class="slogan">{{ p.slogan }}</p>
          }
          @if (p.logline) {
            <p class="logline">{{ p.logline }}</p>
          }
          @if (p.links.length) {
            <section class="stores" [attr.aria-label]="'marketing.publico.ondeLer' | t">
              @for (link of p.links; track link.url) {
                <a class="store" [href]="link.url" target="_blank" rel="noopener nofollow" (click)="clicked(p, link)"
                  [attr.data-landing-store]="link.store">{{ label(link) }}</a>
              }
            </section>
          }
          @for (paragraph of paragraphs(); track $index) {
            <p class="synopsis">{{ paragraph }}</p>
          }
          @if (p.hooks.length) {
            <ul class="hooks">
              @for (hook of p.hooks; track $index) {
                <li>{{ hook }}</li>
              }
            </ul>
          }
          @if (p.comparables.length) {
            <p class="muted">{{ 'marketing.publico.paraQuem' | t }}: {{ p.comparables.join(', ') }}</p>
          }
          <footer class="muted small"><a href="/">{{ 'marketing.publico.feitoCom' | t }}</a></footer>
        </article>
      }
    </main>
  `,
  styles: `
    .landing { max-width: 40rem; margin: 0 auto; padding: 2rem 1.25rem 3rem; --accent-color: var(--accent, var(--p-primary-color)); }
    article { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.75rem; }
    .cover { width: min(16rem, 70vw); border-radius: 0.5rem; box-shadow: 0 10px 30px rgb(0 0 0 / 35%); border-bottom: 4px solid var(--accent-color); }
    h1 { margin: 0.5rem 0 0; font-size: 1.9rem; }
    .slogan { font-size: 1.15rem; font-weight: 600; margin: 0; }
    .logline { margin: 0; }
    .stores { display: flex; flex-direction: column; gap: 0.5rem; width: 100%; margin: 0.75rem 0; }
    .store { display: block; padding: 0.85rem; border-radius: 0.6rem; border: 2px solid var(--accent-color); color: inherit; font-weight: 600; text-decoration: none; }
    .store:hover { background: color-mix(in srgb, var(--accent-color) 20%, transparent); }
    .synopsis { align-self: stretch; text-align: left; margin: 0; line-height: 1.6; }
    .hooks { align-self: stretch; text-align: left; padding-left: 1.2rem; margin: 0; display: flex; flex-direction: column; gap: 0.4rem; }
    .hooks li::marker { color: var(--accent-color); }
    footer { margin-top: 2rem; }
    footer a { color: inherit; }
    .center { text-align: center; }
  `,
})
export class BookLandingComponent {
  private readonly api = inject(MarketingApi);
  private readonly title = inject(Title);

  readonly slug = input.required<string>();
  readonly page = signal<PublicBookPage | null>(null);
  readonly notFound = signal(false);
  readonly accent = computed(() => accentOf(this.page()?.palette ?? []));
  readonly paragraphs = computed(() =>
    (this.page()?.longSynopsis ?? '')
      .split(/\n+/)
      .map((p) => p.trim())
      .filter((p) => p),
  );

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      const page = await firstValueFrom(this.api.publicPage(this.slug()));
      this.page.set(page);
      this.title.setTitle(page.title);
    } catch {
      this.notFound.set(true);
    }
  }

  label(link: StoreLink): string {
    return link.label || translate(`marketing.pagina.lojas.${link.store}` as never);
  }

  clicked(page: PublicBookPage, link: StoreLink): void {
    firstValueFrom(this.api.click(page.slug, link.store)).catch(() => undefined);
  }
}
