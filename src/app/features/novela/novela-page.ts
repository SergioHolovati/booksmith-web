import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { CAST_FACES, CastMember, MAX_VOICE, Novela, NovelaApi, NovelaLimits, NovelaStyle } from '../../core/api/novela.api';
import { problemMessage, problemOf } from '../../core/api/problem';
import { compressImage } from '../../core/util/image';
import { GALLERY_MAX_DIMENSION } from '../../shared/gallery/image-gallery';
import { ChangeDialogComponent } from '../../shared/change-dialog/change-dialog';
import { NovelaScriptComponent } from './novela-script';
import { NovelaVideoKeyComponent } from './novela-video-key';
import { NovelaWorldComponent } from './novela-world';
import { NovelaImageJobs } from './novela-jobs';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** Com o teto de imagens na fila cheio, o "gerar tudo" tenta de novo a cada tanto (uma imagem leva ~20 s a 1 min). */
export const BUSY_RETRY_MS = 10_000;

/**
 * Pede; se a fila da pessoa está cheia ({@code novela_images_busy}), espera e pede de novo até caber ou a tela fechar.
 * Qualquer outro erro sobe na hora.
 */
export async function startWhenThereIsRoom(start: () => Promise<unknown>, wait: () => Promise<void>,
  closed: () => boolean): Promise<void> {
  for (;;) {
    try {
      await start();
      return;
    } catch (error) {
      if (problemOf(error)?.code !== 'novela_images_busy' || closed()) {
        throw error;
      }
      await wait();
    }
  }
}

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

/** Os personagens que o "Gerar tudo" desenha: ainda sem folha (precisa do estilo escolhido; a ficha pode ter lacunas). */
export function pendingSheets(novela: Novela): CastMember[] {
  return novela.style ? novela.cast.filter((m) => !m.sheetUrl) : [];
}

/**
 * Novela em vídeo (`/books/:bookId/novela`), parte 1: o estilo e o elenco. Para cada personagem, a ficha precisa
 * estar completa e a folha de referência (frente, perfil, costas e rostos) aprovada: é ela que mantém a mesma cara
 * em todas as cenas. Roteiro e vídeo vêm depois.
 */
@Component({
  selector: 'app-novela-page',
  providers: [ConfirmationService],
  imports: [TPipe, RouterLink, ButtonModule, ConfirmDialogModule, MessageModule, ProgressSpinnerModule, NovelaScriptComponent, NovelaVideoKeyComponent, NovelaWorldComponent, ChangeDialogComponent],
  template: `
    <div class="page narrow">
      <a [routerLink]="['/books', bookId()]" class="back-link"><i class="pi pi-arrow-left"></i> {{ 'ai.novelaPage.livro' | t }}</a>
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'ai.novelaPage.novelaEmVideo' | t }}</h1>
          <p class="page-subtitle">{{ 'ai.novelaPage.suaHistoriaEmEpisodios' | t }}</p>
        </div>
      </div>

      @if (!images()) {
        <p class="glass-card plan-note small" data-novela-plan-free>
          {{ 'ai.novelaPlan.gratis' | t: { p0: limits()?.maxSceneSeconds ?? 5 } }}
            <a routerLink="/plano" data-novela-plan-link>{{ 'ai.novelaPlan.verPlanos' | t }}</a>
        </p>
      }

      <nav class="steps" [attr.aria-label]="'ai.novelaPage.etapasDaNovela' | t">
        @for (s of visibleSteps(); track s.key; let i = $index) {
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
            <app-novela-script [bookId]="bookId()" [mode]="step() === 'script' ? 'script' : 'videos'" [cast]="n.cast"
              [images]="images()" [maxSeconds]="limits()?.maxSceneSeconds ?? 15" />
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
          <label class="glass-card kids" [class.on]="n.kids" data-novela-kids>
            <input type="checkbox" [checked]="n.kids" [disabled]="!n.style || busy() !== null"
              (change)="setKids(n, $any($event.target).checked)" data-novela-kids-input />
            <span class="kids-text">
              <strong>{{ 'ai.novelaPage.novelaInfantil' | t }}</strong>
              <small class="muted">{{ n.style ? ('ai.novelaPage.novelaInfantilExplica' | t) : ('ai.novelaPage.novelaInfantilAntes' | t) }}</small>
            </span>
          </label>
          @if (n.style) {
            <div class="direction" data-novela-direction>
              <h3>{{ 'ai.novelaPage.direcao' | t }}</h3>
              <label class="voice">
                <span>{{ 'ai.novelaPage.vozDoNarrador' | t }}</span>
                <input class="bs-input" type="text" [attr.maxlength]="maxVoice" [value]="n.narratorVoice ?? ''"
                  [disabled]="busy() !== null" (change)="setNarratorVoice(n, $any($event.target).value)"
                  data-novela-narrator-voice />
                <small class="muted">{{ saved() === 'narrator' ? ('ai.novelaPage.vozSalva' | t) : ('ai.novelaPage.vozDoNarradorDica' | t) }}</small>
              </label>
              <label class="glass-card kids" [class.on]="n.filmFinish" data-novela-finish>
                <input type="checkbox" [checked]="n.filmFinish" [disabled]="busy() !== null"
                  (change)="setFinish(n, $any($event.target).checked)" data-novela-finish-input />
                <span class="kids-text">
                  <strong>{{ 'ai.novelaPage.acabamentoDeCinema' | t }}</strong>
                  <small class="muted">{{ 'ai.novelaPage.acabamentoDeCinemaExplica' | t }}</small>
                </span>
              </label>
            </div>
          }
        </section>

        <section class="block" aria-labelledby="cast-title">
          <h2 id="cast-title">{{ 'ai.novelaPage.elenco' | t }} <small class="muted">{{ 'ai.novelaPage.deAprovados' | t: { p0: approvedOf(n), p1: n.cast.length } }}</small></h2>
          @if (n.cast.length === 0) {
            <p class="muted">{{ 'ai.novelaPage.oUniversoDoLivro' | t }}</p>
          }
          @if (images() && (toDraw(n).length > 0 || busy() === 'all' || jobs.runningOf('sheet') > 0)) {
            <div class="actions all">
              @if (toDraw(n).length > 0 || busy() === 'all') {
                <p-button [label]="'ai.novelaCast.gerarTudo' | t: { p0: toDraw(n).length }" icon="pi pi-sparkles" size="small"
                  [disabled]="busy() !== null" [loading]="busy() === 'all'" (onClick)="askGenerateAll(n)" data-cast-generate-all />
              }
              @if (jobs.runningOf('sheet'); as count) {
                <span class="small muted" aria-live="polite" data-cast-progress>{{ 'ai.novelaJobs.naFila' | t: { p0: count } }}</span>
              }
            </div>
          }
          <ul class="cast">
            @for (m of n.cast; track m.characterId) {
              <li class="glass-card member" [attr.data-cast]="m.characterId">
                <div class="member-head">
                  <strong>{{ m.name }}</strong>
                  @if (m.approved) { <span class="tag ok" data-cast-approved>{{ (images() ? 'ai.novelaPage.aprovada' : 'ai.novelaPlan.aprovado') | t }}</span> }
                  @else if (m.sheetUrl) { <span class="tag">{{ 'ai.novelaPage.esperandoAprovacao' | t }}</span> }
                </div>
                @if (m.missing.length) {
                  <p class="small muted" data-cast-hint>{{ 'ai.novelaPage.faltaNaFicha' | t: { p0: m.missing.join(', ') } }}
                    <a [routerLink]="['/books', bookId(), 'characters', m.characterId]">{{ 'ai.novelaPage.completarAFicha' | t }}</a></p>
                }
                @if (n.style && !images()) {
                  <p class="small muted" data-cast-text-only>{{ 'ai.novelaPlan.personagemPelaFicha' | t }}</p>
                  <div class="actions">
                    <p-button [label]="m.approved ? ('ai.novelaPage.desaprovar' | t) : ('ai.novelaPlan.aprovarPersonagem' | t)" size="small"
                      [severity]="m.approved ? 'secondary' : 'success'" [text]="m.approved"
                      [disabled]="busy() !== null" (onClick)="approve(m, !m.approved)" data-cast-approve />
                  </div>
                }
                @if (n.style && images()) {
                  <div class="faces-block" data-cast-faces>
                    <p class="small"><strong>{{ 'ai.novelaCast.rostos' | t }}</strong>
                      <span class="muted">{{ m.faces.length ? ('ai.novelaCast.escolhaUm' | t) : ('ai.novelaCast.explica' | t: { p0: faceCount }) }}</span></p>
                    @if (m.faces.length) {
                      <div class="faces" role="radiogroup" [attr.aria-label]="('ai.novelaCast.rostosDe' | t) + m.name">
                        @for (f of m.faces; track f.imageId; let i = $index) {
                          <button type="button" class="face" role="radio" [class.on]="m.exampleImageId === f.imageId"
                            [attr.aria-checked]="m.exampleImageId === f.imageId" [disabled]="busy() !== null"
                            (click)="pickFace(m, f.imageId)" data-cast-face>
                            <img [src]="f.url" [alt]="('ai.novelaCast.opcao' | t: { p0: i + 1 }) + ' ' + m.name" loading="lazy" />
                            @if (jobs.reviewing(f.imageId)) {
                              <span class="review-tag" data-image-review>{{ 'ai.novelaJobs.selo' | t }}</span>
                            }
                          </button>
                        }
                      </div>
                      @if (chosenFace(m)) {
                        <div class="chosen" data-cast-face-chosen>
                          <p class="small"><i class="pi pi-check-circle" aria-hidden="true"></i> {{ 'ai.novelaCast.rostoEscolhido' | t }}</p>
                          <p-button [label]="m.sheetUrl ? ('ai.novelaCast.refazerFolhaComEsteRosto' | t) : ('ai.novelaCast.gerarFolhaComEsteRosto' | t)"
                            icon="pi pi-sparkles" size="small"
                            [disabled]="busy() !== null || jobs.running('sheet', m.characterId)"
                            [loading]="busy() === m.characterId || jobs.running('sheet', m.characterId)"
                            (onClick)="askGenerate(m)" data-cast-face-sheet />
                        </div>
                      }
                    }
                    <div class="actions">
                      <p-button [label]="m.faces.length ? ('ai.novelaCast.outrosRostos' | t: { p0: faceCount }) : ('ai.novelaCast.gerarRostos' | t: { p0: faceCount })"
                        icon="pi pi-user" size="small" severity="secondary" [outlined]="true"
                        [disabled]="busy() !== null || jobs.running('faces', m.characterId)"
                        [loading]="busy() === 'faces-' + m.characterId || jobs.running('faces', m.characterId)"
                        (onClick)="generateFaces(m)" data-cast-faces-generate />
                    </div>
                    @if (jobs.running('faces', m.characterId)) {
                      <p class="small muted" aria-live="polite" data-cast-faces-running>{{ 'ai.novelaJobs.gerandoRostos' | t: { p0: faceCount } }}</p>
                    }
                  </div>
                }
                @if (images()) {
                <details class="example-wrap" [open]="!!m.exampleUrl && !chosenFace(m)">
                <summary class="small">{{ 'ai.novelaPage.usarImagemMinha' | t }} <span class="muted">{{ 'ai.novelaPage.opcional' | t }}</span></summary>
                <div class="example" data-cast-example>
                  @if (m.exampleUrl) {
                    <img class="example-img" [src]="m.exampleUrl" [alt]="('ai.novelaPage.imagemDeExemploDe' | t) + m.name" loading="lazy"
                      data-cast-example-img />
                  }
                  <div class="example-text">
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
                </details>
                @if (m.sheetUrl) {
                  <img class="sheet" [src]="m.sheetUrl" [alt]="('ai.novelaPage.folhaDeReferenciaDe' | t) + m.name" loading="lazy"
                    data-cast-sheet />
                  @if (jobs.reviewing(m.sheetImageId)) {
                    <span class="review-tag" data-image-review>{{ 'ai.novelaJobs.selo' | t }}</span>
                  }
                }
                <div class="actions">
                  <p-button [label]="m.sheetUrl ? ('ai.novelaPage.gerarDeNovo' | t) : ('ai.novelaPage.gerarFolhaDeReferencia' | t)" icon="pi pi-sparkles"
                    size="small" [severity]="m.sheetUrl ? 'secondary' : 'primary'" [outlined]="!!m.sheetUrl"
                    [disabled]="!n.style || busy() !== null || jobs.running('sheet', m.characterId)"
                    [loading]="busy() === m.characterId || jobs.running('sheet', m.characterId)" (onClick)="askGenerate(m)" data-cast-generate />
                  @if (m.sheetUrl) {
                    <p-button [label]="m.approved ? ('ai.novelaPage.desaprovar' | t) : ('ai.novelaPage.aprovar' | t)" size="small"
                      [severity]="m.approved ? 'secondary' : 'success'" [text]="m.approved"
                      [disabled]="busy() !== null" (onClick)="approve(m, !m.approved)" data-cast-approve />
                  }
                </div>
                }
                @if (n.style) {
                  <label class="voice" data-cast-voice>
                    <span>{{ 'ai.novelaPage.vozDoPersonagem' | t }}</span>
                    <input class="bs-input" type="text" [attr.maxlength]="maxVoice" [value]="m.voice ?? ''"
                      [disabled]="busy() !== null" (change)="setVoice(m, $any($event.target).value)"
                      [attr.aria-label]="('ai.novelaPage.vozDoPersonagem' | t) + ' — ' + m.name" data-cast-voice-input />
                    <small class="muted" aria-live="polite">{{ saved() === 'voice-' + m.characterId ? ('ai.novelaPage.vozSalva' | t) : ('ai.novelaPage.vozDoPersonagemDica' | t) }}</small>
                  </label>
                }
                @if (jobs.running('sheet', m.characterId)) {
                  <p class="small muted" aria-live="polite" data-cast-sheet-running>{{ 'ai.novelaJobs.gerando' | t }}</p>
                }
                @if (busy() === 'ex-' + m.characterId) {
                  <p class="small muted" aria-live="polite" data-cast-example-busy>{{ 'ai.novelaPage.enviandoAImagem' | t }}</p>
                }
              </li>
            }
          </ul>
          @if (images()) { <p class="small muted">{{ 'ai.novelaPage.cadaFolhaGeradaConta' | t }}</p> }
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
    <p-confirmdialog />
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
    .plan-note { margin: 0 0 .8rem; padding: .7rem .9rem; border-left: 3px solid var(--bs-accent, #e8a33d); }
    .sheet { width: 100%; height: auto; border-radius: 10px; background: #fff; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .example { display: flex; gap: .7rem; align-items: flex-start; padding: .6rem; border: 1px dashed var(--bs-border);
      border-radius: 10px; }
    .example-img { width: 56px; height: 56px; object-fit: cover; border-radius: 8px; flex: none; }
    .example-text { display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
    .file-btn { display: inline-flex; align-items: center; gap: .4rem; min-height: var(--bs-touch); padding: .3rem .8rem;
      border: 1px solid var(--bs-border); border-radius: 8px; font-size: .85rem; cursor: pointer; }
    .file-btn:focus-within { outline: 2px solid var(--bs-ember); outline-offset: 2px; }
    .file-btn.disabled { opacity: .5; cursor: default; }
    .center { display: flex; justify-content: center; }
    .all { margin-bottom: .7rem; }
    .faces-block { display: flex; flex-direction: column; gap: .4rem; }
    .kids { display: flex; align-items: flex-start; gap: .7rem; padding: .7rem .9rem; margin-top: .6rem; cursor: pointer; }
    .kids input { width: 1.3rem; height: 1.3rem; margin-top: .15rem; flex: none; accent-color: var(--bs-ember); }
    .kids.on { border-color: var(--bs-ember); }
    .kids-text { display: flex; flex-direction: column; gap: .15rem; }
    .direction { margin-top: 1rem; }
    .direction h3 { margin: 0 0 .5rem; font-size: 1rem; }
    .voice { display: flex; flex-direction: column; gap: .25rem; margin-top: .6rem; font-size: .9rem; }
    .voice input { width: 100%; }
    .chosen { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .7rem; padding: .5rem .6rem;
      border-radius: 10px; background: color-mix(in srgb, var(--bs-ember) 12%, transparent); }
    .chosen .pi { color: var(--bs-ember); }
    .example-wrap summary { cursor: pointer; min-height: var(--bs-touch); display: flex; align-items: center; gap: .3rem; }
    .example-wrap[open] summary { margin-bottom: .4rem; }
    .faces { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
    .face { padding: 0; border: 2px solid transparent; border-radius: 10px; background: none; cursor: pointer;
      overflow: hidden; min-height: var(--bs-touch); }
    .face img { display: block; width: 100%; aspect-ratio: 7 / 9; object-fit: cover; }
    .face.on { border-color: var(--bs-ember); }
    .face { position: relative; }
    .face .review-tag { position: absolute; left: 4px; right: 4px; bottom: 4px; margin: 0; text-align: center; }
    .face:focus-visible { outline: 2px solid var(--bs-ember); outline-offset: 2px; }
  `,
})
export class NovelaPageComponent {
  /** A tela fechou: o "gerar tudo" para de esperar vaga na fila. */
  private closed = false;
  private readonly api = inject(NovelaApi);
  private readonly confirm = inject(ConfirmationService);
  readonly jobs = inject(NovelaImageJobs);
  readonly faceCount = CAST_FACES;
  /** As folhas que o "Gerar tudo" ainda pode pedir (sem as que já estão na fila). */
  readonly toDraw = (n: Novela): CastMember[] => pendingSheets(n).filter((m) => !this.jobs.running('sheet', m.characterId));
  /** O personagem cuja folha está sendo refeita (o popup "o que mudar" aberto). */
  readonly redoing = signal<CastMember | null>(null);

  readonly bookId = input.required<string>();
  readonly novela = signal<Novela | null>(null);
  /** O campo de voz que acabou de ser salvo (mostra "Voz salva." no lugar da dica). */
  readonly saved = signal<string | null>(null);
  readonly maxVoice = MAX_VOICE;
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
  /** O que o plano libera na novela (null até carregar: mostra como nos planos pagos). */
  readonly limits = signal<NovelaLimits | null>(null);
  /** Imagens de referência (rostos, folhas, cenários e quadros); sem (Grátis), o vídeo sai direto do texto. */
  readonly images = computed(() => this.limits()?.images ?? true);
  /** Sem imagens não há a etapa de cenários (cada cenário é uma folha). */
  readonly visibleSteps = computed(() => this.steps.filter((s) => s.key !== 'world' || this.images()));
  /** Muda quando a chave da fal.ai muda: o roteiro recarrega (os botões de vídeo dependem dela). */
  readonly keyVersion = signal(0);
  readonly approvedOf = (n: Novela): number => approvedCount(n.cast);
  readonly ready = computed(() => !!this.novela()?.style);

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.closed = true));
    queueMicrotask(() => {
      this.jobs.watch(this.bookId());
      void this.load();
    });
    // Uma imagem terminou (aqui ou em segundo plano): recarrega o elenco.
    let seen = this.jobs.finished();
    effect(() => {
      const now = this.jobs.finished();
      if (now !== seen) {
        seen = now;
        untracked(() => void this.load());
      }
    });
  }

  async load(): Promise<void> {
    if (!this.limits()) {
      firstValueFrom(this.api.plan()).then((l) => this.limits.set(l), () => undefined);
    }
    try {
      this.novela.set(await firstValueFrom(this.api.get(this.bookId())));
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaPage.naoFoiPossivelAbrir')));
    }
  }

  /** Liga ou desliga a novela infantil (precisa do estilo já escolhido). */
  async setKids(novela: Novela, kids: boolean): Promise<void> {
    if (!novela.style) {
      return;
    }
    const style = novela.style;
    await this.run('kids', async () => this.novela.set(await firstValueFrom(this.api.setStyle(this.bookId(), style, kids))));
  }

  /** A voz fixa do personagem (vazia = sem); salva quando o campo perde o foco. */
  async setVoice(member: CastMember, voice: string): Promise<void> {
    if ((member.voice ?? '') === voice.trim()) {
      return;
    }
    await this.run('voice-' + member.characterId, async () => {
      this.novela.set(await firstValueFrom(this.api.setVoice(this.bookId(), member.characterId, voice)));
      this.saved.set('voice-' + member.characterId);
    });
  }

  async setNarratorVoice(novela: Novela, voice: string): Promise<void> {
    if ((novela.narratorVoice ?? '') === voice.trim()) {
      return;
    }
    await this.run('narrator', async () => {
      this.novela.set(await firstValueFrom(this.api.setDirection(this.bookId(), voice)));
      this.saved.set('narrator');
    });
  }

  async setFinish(novela: Novela, on: boolean): Promise<void> {
    await this.run('finish', async () =>
      this.novela.set(await firstValueFrom(this.api.setDirection(this.bookId(), novela.narratorVoice ?? '', on))));
  }

  async chooseStyle(style: NovelaStyle): Promise<void> {
    await this.run('style', async () => this.novela.set(await firstValueFrom(this.api.setStyle(this.bookId(), style))));
  }

  /** Um dos rostos da leva foi escolhido: é ele que vai como exemplo na folha. */
  chosenFace(member: CastMember): boolean {
    return !!member.exampleImageId && member.faces.some((f) => f.imageId === member.exampleImageId);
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

  /** Põe a folha na fila e volta na hora; o aviso e a imagem chegam quando ela sair. */
  async generate(member: CastMember, change: string | null): Promise<void> {
    await this.run(member.characterId, async () => {
      await this.jobs.start(this.bookId(), this.api.generateSheet(this.bookId(), member.characterId, change));
    });
  }

  async generateFaces(member: CastMember): Promise<void> {
    await this.run('faces-' + member.characterId, async () => {
      await this.jobs.start(this.bookId(), this.api.generateFaces(this.bookId(), member.characterId));
    });
  }

  async pickFace(member: CastMember, imageId: string): Promise<void> {
    if (member.exampleImageId === imageId) {
      return;
    }
    await this.run('face-' + member.characterId, async () =>
      this.novela.set(await firstValueFrom(this.api.pickFace(this.bookId(), member.characterId, imageId))));
  }

  /** Confirma quantas ilustrações vão sair e desenha as folhas que faltam, uma por vez. */
  askGenerateAll(novela: Novela): void {
    const pending = this.toDraw(novela);
    if (!pending.length) {
      return;
    }
    this.confirm.confirm({
      header: translate('ai.novelaCast.gerarTudoTitulo'),
      message: translate('ai.novelaCast.gerarTudoMensagem', { p0: pending.length }),
      acceptLabel: translate('ai.novelaCast.gerar'),
      rejectLabel: translate('ai.novelaCast.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.generateAll(pending),
    });
  }

  /**
   * Põe todas na fila. Cada pessoa tem um teto de imagens na fila ao mesmo tempo: chegando nele, espera uma sair e
   * continua. Para no primeiro pedido recusado por outro motivo (cota da semana, ficha): o que já foi fica.
   */
  async generateAll(pending: CastMember[]): Promise<void> {
    await this.run('all', async () => {
      for (const member of pending) {
        await startWhenThereIsRoom(
          () => this.jobs.start(this.bookId(), this.api.generateSheet(this.bookId(), member.characterId, null)),
          () => new Promise((resolve) => setTimeout(resolve, BUSY_RETRY_MS)),
          () => this.closed,
        );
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
