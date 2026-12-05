import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { CastMember, Novela, NovelaApi, NovelaStyle } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { compressImage } from '../../core/util/image';
import { GALLERY_MAX_DIMENSION } from '../../shared/gallery/image-gallery';
import { ChangeDialogComponent } from '../../shared/change-dialog/change-dialog';
import { NovelaScriptComponent } from './novela-script';
import { NovelaVideoKeyComponent } from './novela-video-key';
import { NovelaWorldComponent } from './novela-world';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

export const NOVELA_STYLES: { value: NovelaStyle; label: string; hint: string }[] = [
  { value: 'anime', label: translate('ai.novelaPage.anime'), hint: translate('ai.novelaPage.tracoJaponesOlhosExpressivos') },
  { value: 'realistic', label: translate('ai.novelaPage.realista'), hint: translate('ai.novelaPage.comoUmFilme') },
  { value: 'render3d', label: translate('ai.novelaPage.animacao3d'), hint: translate('ai.novelaPage.comoOsFilmesDe') },
  { value: 'watercolor', label: translate('ai.novelaPage.aquarela'), hint: translate('ai.novelaPage.suavePintadoAMao') },
  { value: 'comic', label: translate('ai.novelaPage.quadrinhos'), hint: translate('ai.novelaPage.tracoDeHqContornos') },
];

/** Quantos personagens já têm a folha aprovada (o vídeo só usa os aprovados). */
export function approvedCount(cast: CastMember[]): number {
  return cast.filter((m) => m.approved).length;
}

/**
 * Novela em vídeo (`/books/:bookId/novela`), parte 1: o estilo e o elenco. Para cada personagem, a ficha precisa
 * estar completa e a folha de referência (frente, perfil, costas e rostos) aprovada: é ela que mantém a mesma cara
 * em todas as cenas. Roteiro e vídeo vêm depois.
 */
@Component({
  selector: 'app-novela-page',
  imports: [TPipe, RouterLink, ButtonModule, MessageModule, ProgressSpinnerModule, NovelaScriptComponent, NovelaVideoKeyComponent, NovelaWorldComponent, ChangeDialogComponent],
  template: `
    <div class="page narrow">
      <a [routerLink]="['/books', bookId()]" class="back-link"><i class="pi pi-arrow-left"></i> {{ 'ai.novelaPage.livro' | t }}</a>
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'ai.novelaPage.novelaEmVideo' | t }}</h1>
          <p class="page-subtitle">{{ 'ai.novelaPage.suaHistoriaEmEpisodios' | t }}</p>
        </div>
      </div>

      <nav class="steps" [attr.aria-label]="'ai.novelaPage.etapasDaNovela' | t">
        @for (s of steps; track s.key; let i = $index) {
          <button type="button" class="step" [class.on]="step() === s.key" [attr.aria-current]="step() === s.key ? 'step' : null"
            (click)="step.set(s.key)" [attr.data-novela-step]="s.key">{{ i + 1 }}. {{ s.label }}</button>
        }
      </nav>

      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-novela-error /> }

      @if (novela(); as n) {
        @if (step() === 'world') {
          <app-novela-world [bookId]="bookId()" [style]="n.style" (next)="step.set('videos')" />
        } @else if (step() !== 'cast') {
          @if (step() === 'videos') { <app-novela-video-key (changed)="keyVersion.update((v) => v + 1)" /> }
          @for (v of [keyVersion()]; track v) {
            <app-novela-script [bookId]="bookId()" [mode]="step() === 'script' ? 'script' : 'videos'" [cast]="n.cast" />
          }
        } @else {
        <section class="block" aria-labelledby="style-title">
          <h2 id="style-title">{{ 'ai.novelaPage.estilo' | t }}</h2>
          <div class="styles" role="radiogroup" [attr.aria-label]="'ai.novelaPage.estiloDaNovela' | t">
            @for (s of styles; track s.value) {
              <button type="button" class="glass-card style" role="radio" [attr.aria-checked]="n.style === s.value"
                [class.on]="n.style === s.value" [disabled]="busy() !== null" (click)="chooseStyle(s.value)"
                [attr.data-novela-style]="s.value">
                <strong>{{ s.label }}</strong><small class="muted">{{ s.hint }}</small>
              </button>
            }
          </div>
          @if (n.style && approvedOf(n) > 0) {
            <p class="small muted">{{ 'ai.novelaPage.trocarOEstiloNao' | t }}</p>
          }
        </section>

        <section class="block" aria-labelledby="cast-title">
          <h2 id="cast-title">{{ 'ai.novelaPage.elenco' | t }} <small class="muted">{{ 'ai.novelaPage.deAprovados' | t: { p0: approvedOf(n), p1: n.cast.length } }}</small></h2>
          @if (n.cast.length === 0) {
            <p class="muted">{{ 'ai.novelaPage.oUniversoDoLivro' | t }}</p>
          }
          <ul class="cast">
            @for (m of n.cast; track m.characterId) {
              <li class="glass-card member" [attr.data-cast]="m.characterId">
                <div class="member-head">
                  <strong>{{ m.name }}</strong>
                  @if (m.approved) { <span class="tag ok" data-cast-approved>{{ 'ai.novelaPage.aprovada' | t }}</span> }
                  @else if (m.sheetUrl) { <span class="tag">{{ 'ai.novelaPage.esperandoAprovacao' | t }}</span> }
                </div>
                @if (m.missing.length) {
                  <p class="small">{{ 'ai.novelaPage.faltaNaFicha' | t: { p0: m.missing.join(', ') } }}
                    <a [routerLink]="['/books', bookId(), 'characters', m.characterId]">{{ 'ai.novelaPage.completarAFicha' | t }}</a></p>
                }
                <div class="example" data-cast-example>
                  @if (m.exampleUrl) {
                    <img class="example-img" [src]="m.exampleUrl" [alt]="('ai.novelaPage.imagemDeExemploDe' | t) + m.name" loading="lazy"
                      data-cast-example-img />
                  }
                  <div class="example-text">
                    <p class="small"><strong>{{ 'ai.novelaPage.imagemDeExemplo' | t }}</strong> <span class="muted">{{ 'ai.novelaPage.opcional' | t }}</span></p>
                    <p class="small muted">
                      @if (m.exampleUrl) { {{ 'ai.novelaPage.aProximaFolhaSai' | t }} }
                      @else { {{ 'ai.novelaPage.temUmaImagemQue' | t: { p0: m.name } }} }
                    </p>
                    <div class="actions">
                      <label class="file-btn" [class.disabled]="busy() !== null">
                        <input type="file" accept="image/png,image/jpeg,image/webp" class="visually-hidden"
                          [disabled]="busy() !== null" (change)="pickExample(m, $event)" data-cast-example-input />
                        <i class="pi pi-image" aria-hidden="true"></i>
                        {{ m.exampleUrl ? ('ai.novelaPage.trocarImagem' | t) : ('ai.novelaPage.enviarImagemDeExemplo' | t) }}
                      </label>
                      @if (m.exampleUrl) {
                        <p-button [label]="'ai.novelaPage.tirar' | t" size="small" severity="secondary" [text]="true"
                          [disabled]="busy() !== null" (onClick)="removeExample(m)" data-cast-example-remove />
                      }
                    </div>
                  </div>
                </div>
                @if (m.sheetUrl) {
                  <img class="sheet" [src]="m.sheetUrl" [alt]="('ai.novelaPage.folhaDeReferenciaDe' | t) + m.name" loading="lazy"
                    data-cast-sheet />
                }
                <div class="actions">
                  <p-button [label]="m.sheetUrl ? ('ai.novelaPage.gerarDeNovo' | t) : ('ai.novelaPage.gerarFolhaDeReferencia' | t)" icon="pi pi-sparkles"
                    size="small" [severity]="m.sheetUrl ? 'secondary' : 'primary'" [outlined]="!!m.sheetUrl"
                    [disabled]="!n.style || m.missing.length > 0 || (busy() !== null && busy() !== m.characterId)"
                    [loading]="busy() === m.characterId" (onClick)="askGenerate(m)" data-cast-generate />
                  @if (m.sheetUrl) {
                    <p-button [label]="m.approved ? ('ai.novelaPage.desaprovar' | t) : ('ai.novelaPage.aprovar' | t)" size="small"
                      [severity]="m.approved ? 'secondary' : 'success'" [text]="m.approved"
                      [disabled]="busy() !== null" (onClick)="approve(m, !m.approved)" data-cast-approve />
                  }
                </div>
                @if (busy() === m.characterId) {
                  <p class="small muted" aria-live="polite">{{ 'ai.novelaPage.desenhandoLevaUns20' | t }}</p>
                }
                @if (busy() === 'ex-' + m.characterId) {
                  <p class="small muted" aria-live="polite" data-cast-example-busy>{{ 'ai.novelaPage.enviandoAImagem' | t }}</p>
                }
              </li>
            }
          </ul>
          <p class="small muted">{{ 'ai.novelaPage.cadaFolhaGeradaConta' | t }}</p>
          @if (approvedOf(n) > 0) {
            <p-button [label]="'ai.novelaPage.proximoRoteiro' | t" icon="pi pi-arrow-right" iconPos="right" size="small"
              (onClick)="step.set('script')" data-novela-next />
          }
        </section>
        }
      } @else if (!error()) {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </div>
    <app-change-dialog [open]="!!redoing()" [header]="'ai.novelaPage.refazerAFolha' | t" adjustLabel="Ajustar esta folha"
      [label]="'ai.novelaPage.oQueMudarNa' | t" [placeholder]="'ai.novelaPage.exCabeloMaisCurto' | t"
      hint="A folha atual vai como referência e só muda o que você escrever; o resto fica igual. Uma mudança por vez sai melhor. Gerar do zero faz outra pela ficha. Os dois contam como 1 ilustração."
      (adjust)="redo($event)" (fresh)="redo(null)" (closed)="redoing.set(null)" />
  `,
  styles: `
    .steps { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 1.2rem; }
    .step { min-height: var(--bs-touch); padding: .3rem .9rem; border: 1px solid var(--bs-border); border-radius: 999px;
      font: inherit; font-size: .88rem; color: var(--bs-text-soft); background: transparent; cursor: pointer; }
    .step.on { border-color: var(--bs-ember); color: var(--bs-text); }
    .block { margin-bottom: 1.5rem; }
    .block h2 { font-size: 1.05rem; margin: 0 0 .7rem; }
    .styles { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: .5rem; }
    .style { display: flex; flex-direction: column; gap: .2rem; padding: .7rem; text-align: left; cursor: pointer;
      color: var(--bs-text); font: inherit; min-height: var(--bs-touch); }
    .style.on { border-color: var(--bs-ember); box-shadow: 0 0 0 1px var(--bs-ember); }
    .cast { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .7rem; }
    .member { display: flex; flex-direction: column; gap: .5rem; padding: .9rem; overflow-wrap: anywhere; }
    .member-head { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
    .member p { margin: 0; }
    .tag { font-size: .72rem; padding: .1rem .5rem; border: 1px solid var(--bs-border); border-radius: 999px; }
    .tag.ok { border-color: var(--bs-success, #3fb37f); color: var(--bs-success, #3fb37f); }
    .sheet { width: 100%; height: auto; border-radius: 10px; background: #fff; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .example { display: flex; gap: .7rem; align-items: flex-start; padding: .6rem; border: 1px dashed var(--bs-border);
      border-radius: 10px; }
    .example-img { width: 84px; height: 84px; object-fit: cover; border-radius: 8px; flex: none; }
    .example-text { display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
    .file-btn { display: inline-flex; align-items: center; gap: .4rem; min-height: var(--bs-touch); padding: .3rem .8rem;
      border: 1px solid var(--bs-border); border-radius: 8px; font-size: .85rem; cursor: pointer; }
    .file-btn:focus-within { outline: 2px solid var(--bs-ember); outline-offset: 2px; }
    .file-btn.disabled { opacity: .5; cursor: default; }
    .center { display: flex; justify-content: center; }
  `,
})
export class NovelaPageComponent {
  private readonly api = inject(NovelaApi);
  /** O personagem cuja folha está sendo refeita (o popup "o que mudar" aberto). */
  readonly redoing = signal<CastMember | null>(null);

  readonly bookId = input.required<string>();
  readonly novela = signal<Novela | null>(null);
  readonly error = signal<string | null>(null);
  /** O personagem cuja folha está sendo gerada ("style" enquanto troca o estilo). */
  readonly busy = signal<string | null>(null);
  readonly styles = NOVELA_STYLES;
  readonly steps = [
    { key: 'cast', label: translate('ai.novelaPage.elenco') },
    { key: 'script', label: translate('ai.novelaPage.roteiro') },
    { key: 'world', label: translate('ai.novelaPage.cenarios') },
    { key: 'videos', label: translate('ai.novelaPage.videos') },
  ] as const;
  readonly step = signal<'cast' | 'script' | 'world' | 'videos'>('cast');
  /** Muda quando a chave da fal.ai muda: o roteiro recarrega (os botões de vídeo dependem dela). */
  readonly keyVersion = signal(0);
  readonly approvedOf = (n: Novela): number => approvedCount(n.cast);
  readonly ready = computed(() => !!this.novela()?.style);

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      this.novela.set(await firstValueFrom(this.api.get(this.bookId())));
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaPage.naoFoiPossivelAbrir')));
    }
  }

  async chooseStyle(style: NovelaStyle): Promise<void> {
    await this.run('style', async () => this.novela.set(await firstValueFrom(this.api.setStyle(this.bookId(), style))));
  }

  /** Sem folha, gera; com folha, pergunta o que mudar (a folha atual vai como referência). */
  askGenerate(member: CastMember): void {
    if (member.sheetUrl) {
      this.redoing.set(member);
    } else {
      void this.generate(member, null);
    }
  }

  redo(change: string | null): void {
    const member = this.redoing();
    this.redoing.set(null);
    if (member) {
      void this.generate(member, change);
    }
  }

  async generate(member: CastMember, change: string | null): Promise<void> {
    await this.run(member.characterId, async () => {
      const updated = await firstValueFrom(this.api.generateSheet(this.bookId(), member.characterId, change));
      const n = this.novela();
      if (n) {
        this.novela.set({ ...n, cast: n.cast.map((m) => (m.characterId === updated.characterId ? updated : m)) });
      }
    });
  }

  /** Reduz a imagem no aparelho e manda: ela vai para a galeria do universo e vira o exemplo do personagem. */
  async pickExample(member: CastMember, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    await this.run('ex-' + member.characterId, async () => {
      const dataUrl = await compressImage(file, GALLERY_MAX_DIMENSION, 0.85, 'portable');
      this.novela.set(await firstValueFrom(this.api.setExample(this.bookId(), member.characterId, dataUrl)));
    });
  }

  async removeExample(member: CastMember): Promise<void> {
    await this.run('ex-' + member.characterId, async () =>
      this.novela.set(await firstValueFrom(this.api.removeExample(this.bookId(), member.characterId))));
  }

  async approve(member: CastMember, approved: boolean): Promise<void> {
    await this.run(member.characterId, async () =>
      this.novela.set(await firstValueFrom(this.api.approve(this.bookId(), member.characterId, approved))));
  }

  private async run(key: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaPage.naoFoiPossivelConcluir')));
    } finally {
      this.busy.set(null);
    }
  }
}
