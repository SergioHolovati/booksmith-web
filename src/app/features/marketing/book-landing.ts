import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';

import { BookSample, MarketingApi, PublicBookPage, StoreLink, daysUntil } from '../../core/api/marketing.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** A cor de destaque da página: a primeira da marca, ou a do app. Só enfeite (borda e botões), nunca texto. */
export function accentOf(palette: string[]): string | null {
  return palette.find((c) => /^#[0-9a-f]{6}$/i.test(c)) ?? null;
}

/**
 * A página aberta do livro (`/l/<endereço>`), sem conta: capa, slogan, logline, quantos dias faltam para o lançamento,
 * os botões das lojas, sinopse, ganchos, o que os leitores disseram, "para quem gostou de", o primeiro capítulo para
 * ler ali e o "me avise do lançamento". O clique conta (sem dado de quem clicou) e abre a loja numa aba nova.
 */
@Component({
  selector: 'app-book-landing',
  imports: [TPipe, FormsModule],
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
          @if (daysLeft(); as days) {
            <p class="countdown" data-landing-countdown>
              {{ (days === 1 ? 'marketing.publico.amanha' : 'marketing.publico.faltam') | t: { n: days } }}
            </p>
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
          @if (p.praise.length) {
            <section class="praise" [attr.aria-label]="'marketing.publico.disseram' | t" data-landing-praise>
              @for (item of p.praise; track $index) {
                <blockquote>
                  <p>“{{ item.text }}”</p>
                  @if (item.name) {
                    <cite>— {{ item.name }}</cite>
                  }
                </blockquote>
              }
            </section>
          }
          @if (p.comparables.length) {
            <p class="muted">{{ 'marketing.publico.paraQuem' | t }}: {{ p.comparables.join(', ') }}</p>
          }
          @if (p.sample) {
            @if (sample(); as s) {
              <section class="sample" data-landing-sample-text>
                @if (s.chapterTitle) {
                  <h2>{{ s.chapterTitle }}</h2>
                }
                @for (paragraph of s.paragraphs; track $index) {
                  <p>{{ paragraph }}</p>
                }
                <button type="button" class="store" (click)="sample.set(null)">{{ 'marketing.publico.fecharTrecho' | t }}</button>
              </section>
            } @else {
              <button type="button" class="store" [disabled]="sampleLoading()" (click)="openSample(p)" data-landing-sample>
                {{ (sampleLoading() ? 'marketing.publico.carregando' : 'marketing.publico.leiaComeco') | t }}
              </button>
              @if (sampleError()) {
                <p class="muted small">{{ 'marketing.publico.erroTrecho' | t }}</p>
              }
            }
          }
          @if (p.leadsOpen) {
            <section class="lead" data-landing-lead>
              @if (leadDone()) {
                <p data-landing-lead-done>{{ 'marketing.publico.avisoPronto' | t }}</p>
              } @else {
                <h2>{{ 'marketing.publico.avisoTitulo' | t }}</h2>
                <form (ngSubmit)="sendLead(p)">
                  <input type="email" name="email" required maxlength="254" autocomplete="email" [(ngModel)]="email"
                    [attr.aria-label]="'marketing.publico.avisoEmail' | t" [placeholder]="'marketing.publico.avisoEmail' | t"
                    data-landing-lead-email />
                  <!-- Campo-isca: escondido de gente; robô preenche e o pedido é ignorado -->
                  <input class="trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"
                    [(ngModel)]="website" />
                  <label class="consent">
                    <input type="checkbox" name="consent" [(ngModel)]="consent" data-landing-lead-consent />
                    <span>{{ 'marketing.publico.avisoAceite' | t }}
                      <a href="/privacidade" target="_blank" rel="noopener">{{ 'marketing.publico.avisoPrivacidade' | t }}</a></span>
                  </label>
                  <button type="submit" class="store" [disabled]="leadSending() || !consent" data-landing-lead-send>
                    {{ 'marketing.publico.avisoEnviar' | t }}</button>
                  @if (leadError(); as message) {
                    <p class="muted small" data-landing-lead-error>{{ message }}</p>
                  }
                </form>
              }
            </section>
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
    .countdown { margin: 0; padding: 0.3rem 0.9rem; border-radius: 999px; border: 1px solid var(--accent-color); font-weight: 600; }
    .praise { align-self: stretch; display: flex; flex-direction: column; gap: 0.75rem; margin: 0.5rem 0; }
    blockquote { margin: 0; padding: 0.2rem 0 0.2rem 1rem; border-left: 3px solid var(--accent-color); text-align: left; }
    blockquote p { margin: 0; font-style: italic; line-height: 1.5; }
    cite { display: block; margin-top: 0.3rem; font-style: normal; opacity: 0.8; font-size: 0.9rem; }
    .sample { align-self: stretch; text-align: left; display: flex; flex-direction: column; gap: 0.9rem; margin-top: 0.5rem;
      font-family: 'Literata', Georgia, serif; line-height: 1.7; }
    .sample h2 { font-size: 1.3rem; text-align: center; margin: 0.5rem 0; }
    .sample p { margin: 0; }
    button.store { width: 100%; background: none; font: inherit; font-weight: 600; cursor: pointer; }
    button.store:disabled { opacity: 0.6; cursor: default; }
    .lead { align-self: stretch; display: flex; flex-direction: column; gap: 0.6rem; margin-top: 1rem; padding: 1rem;
      border-radius: 0.6rem; border: 1px solid var(--accent-color); }
    .lead h2 { margin: 0; font-size: 1.1rem; }
    .lead form { display: flex; flex-direction: column; gap: 0.6rem; }
    .lead input[type='email'] { min-height: 44px; padding: 0 0.8rem; border-radius: 0.5rem; border: 1px solid currentColor;
      background: transparent; color: inherit; font: inherit; }
    .consent { display: flex; gap: 0.5rem; align-items: flex-start; text-align: left; font-size: 0.9rem; }
    .consent input { margin-top: 0.2rem; width: 1.1rem; height: 1.1rem; flex-shrink: 0; }
    .consent a { color: inherit; }
    .trap { position: absolute; left: -10000px; width: 1px; height: 1px; opacity: 0; }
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
  readonly daysLeft = computed(() => {
    const date = this.page()?.launchDate;
    const days = date ? daysUntil(date) : 0;
    return days > 0 ? days : null;
  });
  readonly sample = signal<BookSample | null>(null);
  readonly sampleLoading = signal(false);
  readonly sampleError = signal(false);
  email = '';
  website = '';
  consent = false;
  readonly leadSending = signal(false);
  readonly leadDone = signal(false);
  readonly leadError = signal<string | null>(null);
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

  async openSample(page: PublicBookPage): Promise<void> {
    this.sampleLoading.set(true);
    this.sampleError.set(false);
    try {
      this.sample.set(await firstValueFrom(this.api.sample(page.slug)));
    } catch {
      this.sampleError.set(true);
    } finally {
      this.sampleLoading.set(false);
    }
  }

  async sendLead(page: PublicBookPage): Promise<void> {
    if (!this.consent || !this.email.trim()) {
      return;
    }
    this.leadSending.set(true);
    this.leadError.set(null);
    try {
      await firstValueFrom(this.api.lead(page.slug, this.email.trim(), this.consent, this.website));
      this.leadDone.set(true);
    } catch (error) {
      this.leadError.set(problemMessage(error, translate('marketing.publico.avisoErro')));
    } finally {
      this.leadSending.set(false);
    }
  }

  clicked(page: PublicBookPage, link: StoreLink): void {
    firstValueFrom(this.api.click(page.slug, link.store)).catch(() => undefined);
  }
}
