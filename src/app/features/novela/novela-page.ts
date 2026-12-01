import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { CastMember, Novela, NovelaApi, NovelaStyle } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { ChangeDialogComponent } from '../../shared/change-dialog/change-dialog';
import { NovelaScriptComponent } from './novela-script';
import { NovelaVideoKeyComponent } from './novela-video-key';

export const NOVELA_STYLES: { value: NovelaStyle; label: string; hint: string }[] = [
  { value: 'anime', label: 'Anime', hint: 'Traço japonês, olhos expressivos' },
  { value: 'realistic', label: 'Realista', hint: 'Como um filme' },
  { value: 'render3d', label: 'Animação 3D', hint: 'Como os filmes de estúdio' },
  { value: 'watercolor', label: 'Aquarela', hint: 'Suave, pintado à mão' },
  { value: 'comic', label: 'Quadrinhos', hint: 'Traço de HQ, contornos fortes' },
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
  imports: [RouterLink, ButtonModule, MessageModule, ProgressSpinnerModule, NovelaScriptComponent, NovelaVideoKeyComponent, ChangeDialogComponent],
  template: `
    <div class="page narrow">
      <a [routerLink]="['/books', bookId()]" class="back-link"><i class="pi pi-arrow-left"></i> Livro</a>
      <div class="page-header">
        <div>
          <h1 class="page-title">Novela em vídeo</h1>
          <p class="page-subtitle">Sua história em episódios curtos e verticais, para as redes: o elenco com a aparência
            travada, o roteiro em cenas de 5 segundos e o vídeo de cada cena.</p>
        </div>
      </div>

      <nav class="steps" aria-label="Etapas da novela">
        @for (s of steps; track s.key; let i = $index) {
          <button type="button" class="step" [class.on]="step() === s.key" [attr.aria-current]="step() === s.key ? 'step' : null"
            (click)="step.set(s.key)" [attr.data-novela-step]="s.key">{{ i + 1 }}. {{ s.label }}</button>
        }
      </nav>

      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-novela-error /> }

      @if (novela(); as n) {
        @if (step() !== 'cast') {
          @if (step() === 'videos') { <app-novela-video-key (changed)="keyVersion.update((v) => v + 1)" /> }
          @for (v of [keyVersion()]; track v) {
            <app-novela-script [bookId]="bookId()" [mode]="step() === 'script' ? 'script' : 'videos'" [cast]="n.cast" />
          }
        } @else {
        <section class="block" aria-labelledby="style-title">
          <h2 id="style-title">Estilo</h2>
          <div class="styles" role="radiogroup" aria-label="Estilo da novela">
            @for (s of styles; track s.value) {
              <button type="button" class="glass-card style" role="radio" [attr.aria-checked]="n.style === s.value"
                [class.on]="n.style === s.value" [disabled]="busy() !== null" (click)="chooseStyle(s.value)"
                [attr.data-novela-style]="s.value">
                <strong>{{ s.label }}</strong><small class="muted">{{ s.hint }}</small>
              </button>
            }
          </div>
          @if (n.style && approvedOf(n) > 0) {
            <p class="small muted">Trocar o estilo não apaga as folhas já aprovadas; gere de novo as que quiser no
              estilo novo.</p>
          }
        </section>

        <section class="block" aria-labelledby="cast-title">
          <h2 id="cast-title">Elenco <small class="muted">{{ approvedOf(n) }} de {{ n.cast.length }} aprovados</small></h2>
          @if (n.cast.length === 0) {
            <p class="muted">O universo do livro ainda não tem personagens. Crie os personagens e volte aqui.</p>
          }
          <ul class="cast">
            @for (m of n.cast; track m.characterId) {
              <li class="glass-card member" [attr.data-cast]="m.characterId">
                <div class="member-head">
                  <strong>{{ m.name }}</strong>
                  @if (m.approved) { <span class="tag ok" data-cast-approved>Aprovada</span> }
                  @else if (m.sheetUrl) { <span class="tag">Esperando aprovação</span> }
                </div>
                @if (m.missing.length) {
                  <p class="small">Falta na ficha: {{ m.missing.join(', ') }}.
                    <a [routerLink]="['/books', bookId(), 'characters', m.characterId]">Completar a ficha</a></p>
                }
                @if (m.sheetUrl) {
                  <img class="sheet" [src]="m.sheetUrl" [alt]="'Folha de referência de ' + m.name" loading="lazy"
                    data-cast-sheet />
                }
                <div class="actions">
                  <p-button [label]="m.sheetUrl ? 'Gerar de novo' : 'Gerar folha de referência'" icon="pi pi-sparkles"
                    size="small" [severity]="m.sheetUrl ? 'secondary' : 'primary'" [outlined]="!!m.sheetUrl"
                    [disabled]="!n.style || m.missing.length > 0 || (busy() !== null && busy() !== m.characterId)"
                    [loading]="busy() === m.characterId" (onClick)="askGenerate(m)" data-cast-generate />
                  @if (m.sheetUrl) {
                    <p-button [label]="m.approved ? 'Desaprovar' : 'Aprovar'" size="small"
                      [severity]="m.approved ? 'secondary' : 'success'" [text]="m.approved"
                      [disabled]="busy() !== null" (onClick)="approve(m, !m.approved)" data-cast-approve />
                  }
                </div>
                @if (busy() === m.characterId) {
                  <p class="small muted" aria-live="polite">Desenhando… leva uns 20 segundos.</p>
                }
              </li>
            }
          </ul>
          <p class="small muted">Cada folha gerada conta uma ilustração da sua cota da semana. A novela é só para obras
            originais e não aceita conteúdo sexual nem sexualização de personagens.</p>
          @if (approvedOf(n) > 0) {
            <p-button label="Próximo: roteiro" icon="pi pi-arrow-right" iconPos="right" size="small"
              (onClick)="step.set('script')" data-novela-next />
          }
        </section>
        }
      } @else if (!error()) {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </div>
    <app-change-dialog [open]="!!redoing()" header="Refazer a folha" adjustLabel="Ajustar esta folha"
      label="O que mudar na folha de referência?" placeholder="Ex.: cabelo mais curto; olhos verdes; jaqueta preta"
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
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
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
    { key: 'cast', label: 'Elenco' },
    { key: 'script', label: 'Roteiro' },
    { key: 'videos', label: 'Vídeos' },
  ] as const;
  readonly step = signal<'cast' | 'script' | 'videos'>('cast');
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
      this.error.set(problemMessage(error, 'Não foi possível abrir a novela.'));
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
      this.error.set(problemMessage(error, 'Não foi possível concluir.'));
    } finally {
      this.busy.set(null);
    }
  }
}
