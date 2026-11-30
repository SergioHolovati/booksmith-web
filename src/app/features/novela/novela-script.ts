import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { CastMember, NovelaApi, NovelaEpisode, NovelaScene, NovelaScript } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';

/** As cenas que já têm vídeo, na ordem, para tocar o episódio em sequência. */
export function playlist(episode: NovelaEpisode): NovelaScene[] {
  return episode.scenes.filter((s) => s.videoState === 'ready' && !!s.videoUrl);
}

/** Algum vídeo ainda sendo feito: a tela consulta de novo. */
export function anyRunning(script: NovelaScript | null): boolean {
  return !!script?.episodes.some((e) => e.scenes.some((s) => s.videoState === 'queued'));
}

/**
 * Roteiro e vídeos da novela. Cada cena: escrever (a IA faz o primeiro rascunho, o autor ajusta), gerar o quadro
 * (imagem barata), aprovar e só então gerar o vídeo (5 s). O episódio toca as cenas prontas em sequência, com a
 * narração na legenda.
 */
@Component({
  selector: 'app-novela-script',
  imports: [FormsModule, ButtonModule, ConfirmDialogModule, MessageModule, ProgressSpinnerModule],
  providers: [ConfirmationService],
  template: `
    @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-script-error /> }

    @if (mode() === 'script') {
      <section class="block" aria-labelledby="script-title">
        <h2 id="script-title">Roteiro</h2>
        <p class="small muted">A IA lê o livro e divide a história em episódios de ~30 segundos (6 cenas de 5 s),
          só com o elenco aprovado. Depois você ajusta cada cena. Gasta 1 uso de IA.</p>
        <div class="write-row">
          <label for="episodes" class="small">Episódios</label>
          <select id="episodes" class="bs-input episodes" [(ngModel)]="episodes" data-script-episodes>
            @for (n of episodeOptions; track n) { <option [ngValue]="n">{{ n }}</option> }
          </select>
          <p-button [label]="hasScript() ? 'Reescrever roteiro' : 'Escrever roteiro com IA'" icon="pi pi-sparkles"
            [loading]="busy() === 'script'" [disabled]="busy() !== null || approvedCast() === 0"
            (onClick)="askWrite()" data-script-write />
        </div>
        @if (approvedCast() === 0) {
          <p class="small muted">Aprove a folha de pelo menos um personagem no Elenco antes do roteiro.</p>
        }
        @if (busy() === 'script') { <p class="small muted" aria-live="polite">Lendo o livro e escrevendo… leva até um minuto.</p> }
      </section>
    }

    @if (script(); as s) {
      @for (ep of s.episodes; track ep.id) {
        <section class="glass-card episode" [attr.data-episode]="ep.number">
          <div class="ep-head">
            <h3>Episódio {{ ep.number }}: {{ ep.title }}</h3>
            @if (mode() === 'videos' && playlistOf(ep).length) {
              <p-button label="Assistir" icon="pi pi-play" size="small" (onClick)="play(ep)" data-episode-play />
            }
          </div>
          @if (ep.synopsis) { <p class="small muted">{{ ep.synopsis }}</p> }

          @if (playing()?.id === ep.id) {
            <div class="player" data-player>
              <video #player [src]="current()?.videoUrl" autoplay playsinline controls (ended)="next(player)"></video>
              @if (current()?.narration) { <p class="caption">{{ current()?.narration }}</p> }
              <p-button label="Fechar" size="small" severity="secondary" [text]="true" (onClick)="playing.set(null)" />
            </div>
          }

          <ol class="scenes">
            @for (sc of ep.scenes; track sc.id) {
              <li class="scene" [attr.data-scene]="sc.position">
                <span class="scene-n">Cena {{ sc.position }}</span>
                @if (mode() === 'script') {
                  <label class="visually-hidden" [for]="'d-' + sc.id">O que a câmera mostra</label>
                  <textarea [id]="'d-' + sc.id" class="bs-input" rows="3" maxlength="400" [ngModel]="draftOf(sc).description"
                    (ngModelChange)="setDraft(sc, 'description', $event)" data-scene-description></textarea>
                  <label class="visually-hidden" [for]="'n-' + sc.id">Narração</label>
                  <input [id]="'n-' + sc.id" class="bs-input" maxlength="160" placeholder="Fala ou narração (vira legenda)"
                    [ngModel]="draftOf(sc).narration ?? ''" (ngModelChange)="setDraft(sc, 'narration', $event)" />
                  <div class="who" role="group" aria-label="Quem aparece">
                    @for (m of cast(); track m.characterId) {
                      <button type="button" class="chip" [class.on]="draftOf(sc).characterIds.includes(m.characterId)"
                        [attr.aria-pressed]="draftOf(sc).characterIds.includes(m.characterId)"
                        (click)="toggleWho(sc, m.characterId)">{{ m.name }}</button>
                    }
                  </div>
                  @if (dirty(sc)) {
                    <p-button label="Salvar cena" size="small" [loading]="busy() === sc.id" [disabled]="busy() !== null"
                      (onClick)="save(sc)" data-scene-save />
                  }
                } @else {
                  <p class="small">{{ sc.description }}</p>
                  @if (sc.narration) { <p class="small muted">“{{ sc.narration }}”</p> }
                  @if (sc.videoState === 'ready' && sc.videoUrl) {
                    <video class="clip" [src]="sc.videoUrl" controls playsinline preload="metadata" data-scene-video></video>
                  } @else if (sc.frameUrl) {
                    <img class="frame" [src]="sc.frameUrl" [alt]="'Quadro da cena ' + sc.position" loading="lazy" data-scene-frame />
                  }
                  @if (sc.videoState === 'queued') {
                    <p class="small muted" aria-live="polite"><i class="pi pi-spin pi-spinner"></i> Fazendo o vídeo… leva de 1 a 5 minutos.</p>
                  }
                  @if (sc.videoError && sc.videoState !== 'queued') { <p class="small error-text">{{ sc.videoError }}</p> }
                  <div class="actions">
                    <p-button [label]="sc.frameUrl ? 'Novo quadro' : 'Gerar quadro'" icon="pi pi-image" size="small"
                      severity="secondary" [outlined]="true" [loading]="busy() === sc.id + ':frame'"
                      [disabled]="busy() !== null || sc.videoState === 'queued'" (onClick)="frame(sc)" data-scene-frame-generate />
                    @if (sc.frameUrl) {
                      <p-button [label]="sc.frameApproved ? 'Quadro aprovado' : 'Aprovar quadro'" size="small"
                        [severity]="sc.frameApproved ? 'secondary' : 'success'" [text]="sc.frameApproved"
                        [disabled]="busy() !== null" (onClick)="approve(sc, !sc.frameApproved)" data-scene-frame-approve />
                    }
                    @if (sc.frameApproved && s.videoEnabled) {
                      <p-button [label]="sc.videoState === 'ready' ? 'Refazer vídeo' : 'Gerar vídeo (' + s.sceneSeconds + ' s)'"
                        icon="pi pi-video" size="small" [loading]="busy() === sc.id + ':video'"
                        [disabled]="busy() !== null || sc.videoState === 'queued'" (onClick)="askVideo(sc)" data-scene-video-generate />
                    }
                  </div>
                }
              </li>
            }
          </ol>
        </section>
      } @empty {
        @if (mode() === 'videos') {
          <p class="muted">Escreva o roteiro primeiro (aba Roteiro).</p>
        }
      }
      @if (mode() === 'videos' && !s.videoEnabled) {
        <p class="small muted">O gerador de vídeo está desligado neste servidor; os quadros funcionam.</p>
      }
    } @else if (!error()) {
      <div class="center"><p-progress-spinner strokeWidth="4" /></div>
    }
    <p-confirmdialog [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
  `,
  styles: `
    .block { margin-bottom: 1rem; }
    .block h2 { font-size: 1.05rem; margin: 0 0 .4rem; }
    .write-row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .5rem 0; }
    .episodes { width: 5rem; }
    .episode { padding: .9rem; margin-bottom: .8rem; display: flex; flex-direction: column; gap: .5rem; }
    .ep-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
    .ep-head h3 { font-size: 1rem; margin: 0; }
    .episode p { margin: 0; }
    .scenes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .6rem; }
    .scene { display: flex; flex-direction: column; gap: .4rem; padding: .6rem; border: 1px solid var(--bs-border);
      border-radius: 10px; overflow-wrap: anywhere; }
    .scene-n { font-size: .78rem; color: var(--bs-text-soft); }
    .scene textarea, .scene input { width: 100%; font: inherit; }
    .who { display: flex; flex-wrap: wrap; gap: .35rem; }
    .chip { min-height: 36px; padding: 0 .75rem; border: 1px solid var(--bs-border); border-radius: 999px;
      background: var(--bs-surface); color: var(--bs-text-soft); font: inherit; font-size: .85rem; cursor: pointer; }
    .chip.on { border-color: var(--bs-ember); color: var(--bs-text); }
    .frame, .clip { width: 100%; max-width: 320px; aspect-ratio: 9 / 16; object-fit: cover; border-radius: 10px;
      background: #000; }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; }
    .player { position: relative; max-width: 360px; display: flex; flex-direction: column; gap: .3rem; }
    .player video { width: 100%; aspect-ratio: 9 / 16; background: #000; border-radius: 12px; }
    .caption { position: absolute; left: 8px; right: 8px; bottom: 72px; text-align: center; color: #fff;
      text-shadow: 0 1px 3px #000, 0 0 8px #000; font-weight: 600; pointer-events: none; }
    .center { display: flex; justify-content: center; }
  `,
})
export class NovelaScriptComponent {
  private readonly api = inject(NovelaApi);
  private readonly confirm = inject(ConfirmationService);

  readonly bookId = input.required<string>();
  /** 'script' edita o roteiro; 'videos' faz quadros e vídeos. */
  readonly mode = input.required<'script' | 'videos'>();
  readonly cast = input.required<CastMember[]>();

  readonly script = signal<NovelaScript | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
  readonly drafts = signal<Record<string, Pick<NovelaScene, 'description' | 'narration' | 'characterIds'>>>({});
  readonly playing = signal<NovelaEpisode | null>(null);
  readonly playIndex = signal(0);
  readonly current = computed(() => {
    const ep = this.playing();
    return ep ? (playlist(ep)[this.playIndex()] ?? null) : null;
  });
  readonly hasScript = computed(() => (this.script()?.episodes.length ?? 0) > 0);
  readonly approvedCast = computed(() => this.cast().filter((m) => m.approved).length);
  readonly episodeOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  readonly playlistOf = playlist;
  episodes = 3;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    queueMicrotask(() => void this.load());
    inject(DestroyRef).onDestroy(() => this.stopPolling());
  }

  async load(): Promise<void> {
    try {
      const script = await firstValueFrom(this.api.script(this.bookId()));
      this.script.set(script);
      this.schedulePoll();
    } catch (error) {
      this.error.set(problemMessage(error, 'Não foi possível abrir o roteiro.'));
    }
  }

  /** Enquanto houver vídeo sendo feito, consulta a cada 10 segundos. */
  private schedulePoll(): void {
    this.stopPolling();
    if (anyRunning(this.script())) {
      this.timer = setTimeout(() => void this.load(), 10_000);
    }
  }

  private stopPolling(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  askWrite(): void {
    if (!this.hasScript()) {
      void this.write();
      return;
    }
    this.confirm.confirm({
      header: 'Reescrever o roteiro?',
      message: 'O roteiro atual e as cenas editadas são trocados por um novo. Os quadros e vídeos já feitos ficam na galeria.',
      acceptLabel: 'Reescrever',
      rejectLabel: 'Cancelar',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.write(),
    });
  }

  private async write(): Promise<void> {
    await this.run('script', async () => {
      this.script.set(await firstValueFrom(this.api.writeScript(this.bookId(), this.episodes)));
      this.drafts.set({});
    });
  }

  draftOf(scene: NovelaScene): Pick<NovelaScene, 'description' | 'narration' | 'characterIds'> {
    return this.drafts()[scene.id] ?? scene;
  }

  setDraft(scene: NovelaScene, key: 'description' | 'narration', value: string): void {
    const current = this.draftOf(scene);
    this.drafts.update((d) => ({ ...d, [scene.id]: { ...current, [key]: value } }));
  }

  toggleWho(scene: NovelaScene, characterId: string): void {
    const current = this.draftOf(scene);
    const ids = current.characterIds.includes(characterId)
      ? current.characterIds.filter((id) => id !== characterId)
      : [...current.characterIds, characterId].slice(0, 4);
    this.drafts.update((d) => ({ ...d, [scene.id]: { ...current, characterIds: ids } }));
  }

  dirty(scene: NovelaScene): boolean {
    const draft = this.drafts()[scene.id];
    return !!draft && (draft.description !== scene.description || (draft.narration ?? '') !== (scene.narration ?? '')
      || draft.characterIds.join() !== scene.characterIds.join());
  }

  async save(scene: NovelaScene): Promise<void> {
    await this.run(scene.id, async () => {
      const saved = await firstValueFrom(this.api.editScene(this.bookId(), scene.id, this.draftOf(scene)));
      this.replace(saved);
      this.drafts.update((d) => {
        const next = { ...d };
        delete next[scene.id];
        return next;
      });
    });
  }

  async frame(scene: NovelaScene): Promise<void> {
    await this.run(scene.id + ':frame', async () => this.replace(await firstValueFrom(this.api.frame(this.bookId(), scene.id))));
  }

  async approve(scene: NovelaScene, approved: boolean): Promise<void> {
    await this.run(scene.id + ':approve',
      async () => this.replace(await firstValueFrom(this.api.approveFrame(this.bookId(), scene.id, approved))));
  }

  askVideo(scene: NovelaScene): void {
    this.confirm.confirm({
      header: 'Gerar o vídeo desta cena?',
      message: 'O quadro aprovado vira um vídeo de 5 segundos. É a parte que custa: confira o quadro antes.',
      acceptLabel: 'Gerar vídeo',
      rejectLabel: 'Cancelar',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.video(scene),
    });
  }

  private async video(scene: NovelaScene): Promise<void> {
    await this.run(scene.id + ':video', async () => {
      this.replace(await firstValueFrom(this.api.video(this.bookId(), scene.id)));
      this.schedulePoll();
    });
  }

  play(episode: NovelaEpisode): void {
    this.playIndex.set(0);
    this.playing.set(episode);
  }

  next(player: HTMLVideoElement): void {
    const ep = this.playing();
    if (!ep) {
      return;
    }
    if (this.playIndex() + 1 < playlist(ep).length) {
      this.playIndex.update((i) => i + 1);
      queueMicrotask(() => void player.play().catch(() => undefined));
    }
  }

  private replace(scene: NovelaScene): void {
    this.script.update((s) => s ? {
      ...s,
      episodes: s.episodes.map((e) => ({ ...e, scenes: e.scenes.map((x) => (x.id === scene.id ? scene : x)) })),
    } : s);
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
