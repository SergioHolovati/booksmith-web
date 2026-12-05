import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import {
  CastMember, FrameReference, MAX_FILM_SCENES, MAX_LINES, SceneLine, NovelaApi, NovelaEpisode, NovelaFilm, NovelaMoment, NovelaScene,
  NovelaScript, SceneDraft, VideoProvider, VideoQuality, WorldItem, CAMERA_MOVES, CAMERA_SHOTS, CameraMove, CameraShot,
  MAX_SCREENPLAY, SCENE_SECONDS, SceneSeconds,
} from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { ChapterSummary } from '../../core/models/api.models';
import { toggleWorld } from './novela-world';
import { ChangeDialogComponent } from '../../shared/change-dialog/change-dialog';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { brl } from '../../core/util/money';

/** As cenas que já têm vídeo, na ordem, para tocar o episódio em sequência. */
/** Preço do vídeo no saldo: segundos × preço do segundo; o ajuste de um vídeo pronto conta em dobro. */
/** O preço do rascunho em 480p no gerador (centavos por segundo). */
export function draftCents(script: NovelaScript, provider: VideoProvider): number {
  return (provider === 'higgsfield' ? script.higgsfieldDraftCentsPerSecond : script.videoDraftCentsPerSecond) ?? 0;
}

export function walletCost(centsPerSecond: number, seconds: number, edit: boolean): number {
  return centsPerSecond * seconds * (edit ? 2 : 1);
}

export function playlist(episode: NovelaEpisode): NovelaScene[] {
  return episode.scenes.filter((s) => s.videoState === 'ready' && !!s.videoUrl);
}

/** Algum vídeo ou filme ainda sendo feito: a tela consulta de novo. */
export function anyRunning(script: NovelaScript | null): boolean {
  return !!script?.episodes.some((e) => e.scenes.some((s) => s.videoState === 'queued'))
    || !!script?.films?.some((f) => f.status === 'rendering')
    // Episódio inteiro com tudo pronto: o servidor está para montar o filme
    || !!script?.episodes.some((e) => e.filmWanted && e.scenes.length > 0 && e.scenes.every((s) => s.videoState === 'ready'));
}

/** Liga ou tira a cena do filme; a ordem é a dos cliques (até o máximo de cenas). */
export function togglePick(picked: string[], sceneId: string): string[] {
  if (picked.includes(sceneId)) {
    return picked.filter((id) => id !== sceneId);
  }
  return picked.length >= MAX_FILM_SCENES ? picked : [...picked, sceneId];
}

/** O máximo de momentos num roteiro (um episódio por momento). */
export const MAX_MOMENTS_PICK = 10;

/** Os momentos por capítulo, na ordem do livro. */
export function momentsByChapter(moments: NovelaMoment[]): { title: string; moments: NovelaMoment[] }[] {
  const groups: { key: string; title: string; moments: NovelaMoment[] }[] = [];
  for (const m of moments) {
    const key = m.chapterId ?? '';
    let group = groups.find((g) => g.key === key);
    if (!group) {
      const title = m.chapterPosition ? translate('ai.novelaScript.capitulo', { p0: m.chapterPosition, p1: m.chapterTitle ? ': ' + m.chapterTitle : '' }) : translate('ai.novelaScript.livro');
      group = { key, title, moments: [] };
      groups.push(group);
    }
    group.moments.push(m);
  }
  return groups.map(({ title, moments: list }) => ({ title, moments: list }));
}

/** As falas da cena para editar; a cena antiga (sem lista) vira uma fala, a narração. */
export function linesOf(scene: NovelaScene): SceneLine[] {
  if (scene.lines?.length) {
    return scene.lines.map((l) => ({ ...l }));
  }
  return scene.narration ? [{ speakerId: scene.speakerId, text: scene.narration, voice: scene.voice }] : [];
}

/** Sobe (-1) ou desce (+1) a fala; nas pontas não mexe. */
export function moveLine(lines: SceneLine[], index: number, dir: -1 | 1): SceneLine[] {
  const to = index + dir;
  if (to < 0 || to >= lines.length) {
    return lines;
  }
  const next = [...lines];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** Quem saiu da cena não fala mais: a fala dele volta para o narrador. */
export function keepSpeakers(lines: SceneLine[], who: string[]): SceneLine[] {
  return lines.map((l) => (l.speakerId && !who.includes(l.speakerId) ? { ...l, speakerId: null } : l));
}

/** Para comparar rascunho e cena salva sem ligar para espaços e falas vazias. */
export function sameLines(a: SceneLine[], b: SceneLine[]): boolean {
  const norm = (lines: SceneLine[]) => JSON.stringify(lines.filter((l) => l.text.trim())
    .map((l) => [l.speakerId ?? null, l.text.trim(), (l.voice ?? '').trim()]));
  return norm(a) === norm(b);
}

/** Aberto por padrão: os episódios; fechado: as cenas (a lista fica curta e limpa). */
export function isOpen(state: Record<string, boolean>, id: string, kind: 'episode' | 'scene'): boolean {
  return state[id] ?? kind === 'episode';
}

/** Resumo de uma linha da cena fechada. */
export function sceneStatus(scene: NovelaScene): string {
  if (scene.videoState === 'ready') return translate('ai.novelaScript.videoPronto');
  if (scene.videoState === 'queued') return translate('ai.novelaScript.fazendoOVideo');
  if (scene.videoState === 'failed' || scene.videoState === 'moderated') return translate('ai.novelaScript.videoComProblema');
  if (scene.frameApproved) return translate('ai.novelaScript.quadroAprovado');
  if (scene.frameUrl) return translate('ai.novelaScript.quadroFeito');
  return '';
}

/** A duração da cena: a dela ou, sem duração própria, a padrão do gerador. */
export function secondsOf(scene: Pick<NovelaScene, 'seconds'>, fallback: number): number {
  return scene.seconds ?? fallback;
}

/** Os segundos de vídeo dessas cenas, cada uma com a sua duração. */
export function totalSeconds(scenes: Pick<NovelaScene, 'seconds'>[], fallback: number): number {
  return scenes.reduce((sum, s) => sum + secondsOf(s, fallback), 0);
}

/** O roteiro mudou de verdade (espaços nas pontas não contam). */
export function screenplayChanged(draft: string | undefined, saved: string | null): boolean {
  return draft !== undefined && draft.trim() !== (saved ?? '').trim();
}

/** Segundos de um filme com essas cenas. */
export function filmSeconds(picked: string[], sceneSeconds: number): number {
  return picked.length * sceneSeconds;
}

/** O que falta para o episódio inteiro: quadros a gerar, quadros a aprovar e cenas sem vídeo (nem prontas, nem na fila). */
export interface EpisodePlan {
  noFrame: NovelaScene[];
  unapproved: NovelaScene[];
  toVideo: NovelaScene[];
  allReady: boolean;
}

export function episodePlan(episode: NovelaEpisode): EpisodePlan {
  const toVideo = episode.scenes.filter((s) => s.videoState !== 'ready' && s.videoState !== 'queued');
  return {
    noFrame: toVideo.filter((s) => !s.frameUrl),
    unapproved: toVideo.filter((s) => !!s.frameUrl && !s.frameApproved),
    toVideo,
    allReady: episode.scenes.length > 0 && episode.scenes.every((s) => s.videoState === 'ready'),
  };
}

/** O custo estimado (US$) de {@code scenes} vídeos de {@code seconds} segundos. */
export function episodeCost(scenes: number, seconds: number, usdPerSecond: number): number {
  return Math.round(scenes * seconds * (usdPerSecond || 0) * 100) / 100;
}

/**
 * Roteiro e vídeos da novela. Cada cena: escrever (a IA faz o primeiro rascunho, o autor ajusta), gerar o quadro
 * (imagem barata), aprovar e só então gerar o vídeo (5 s). O episódio toca as cenas prontas em sequência, com a
 * narração na legenda.
 */
/** Uma mudança na direção da cena; o que não vem fica como está. */
export type DirectionChange = {
  cameraShot?: CameraShot | null; cameraMove?: CameraMove | null; lighting?: string | null; seconds?: SceneSeconds | null;
};

/** A direção inteira depois da mudança (a luz em branco vira vazio, e o gerador decide). */
export function directionOf(scene: Pick<NovelaScene, 'cameraShot' | 'cameraMove' | 'lighting' | 'seconds'>,
                            change: DirectionChange):
  { cameraShot: CameraShot | null; cameraMove: CameraMove | null; lighting: string | null; seconds: SceneSeconds | null } {
  return {
    cameraShot: change.cameraShot !== undefined ? change.cameraShot : scene.cameraShot,
    cameraMove: change.cameraMove !== undefined ? change.cameraMove : scene.cameraMove,
    lighting: change.lighting !== undefined ? (change.lighting?.trim() || null) : scene.lighting,
    seconds: change.seconds !== undefined ? change.seconds : (scene.seconds ?? null),
  };
}

@Component({
  selector: 'app-novela-script',
  imports: [TPipe, FormsModule, RouterLink, ButtonModule, ChangeDialogComponent, ConfirmDialogModule, MessageModule, ProgressSpinnerModule],
  providers: [ConfirmationService],
  template: `
    @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-script-error /> }

    @if (mode() === 'script') {
      <section class="block" aria-labelledby="script-title">
        <h2 id="script-title">{{ 'ai.novelaScript.roteiro' | t }}</h2>
        <p class="small muted">{{ 'ai.novelaScript.aIaLeO' | t }}</p>
        <div class="write-row">
          <label for="source" class="small">{{ 'ai.novelaScript.deOnde' | t }}</label>
          <select id="source" class="bs-input source" [(ngModel)]="source" data-script-source>
            <option [ngValue]="null">{{ 'ai.novelaScript.oLivroInteiro' | t }}</option>
            @for (c of chapters(); track c.id) { <option [ngValue]="c.id">{{ 'ai.novelaScript.capitulo2' | t: { p0: c.position, p1: c.title } }}</option> }
          </select>
          <label for="episodes" class="small">{{ 'ai.novelaScript.episodios' | t }}</label>
          <select id="episodes" class="bs-input episodes" [(ngModel)]="episodes" data-script-episodes>
            <option [ngValue]="0">{{ 'ai.novelaScreenplay.iaDecide' | t }}</option>
            @for (n of episodeOptions; track n) { <option [ngValue]="n">{{ n }}</option> }
          </select>
          <p-button [label]="writeLabel()" icon="pi pi-sparkles"
            [loading]="busy() === 'script'" [disabled]="busy() !== null || approvedCast() === 0"
            (onClick)="askWrite()" data-script-write />
        </div>
        <p class="small muted">{{ 'ai.novelaScript.porCapituloOsEpisodios' | t }}</p>
        @if (approvedCast() === 0) {
          <p class="small muted">{{ 'ai.novelaScript.aproveAFolhaDe' | t }}</p>
        }
        @if (busy() === 'script') { <p class="small muted" aria-live="polite">{{ 'ai.novelaScript.lendoOLivroE' | t }}</p> }
        <div class="write-row">
          <label class="visually-hidden" for="new-episode">{{ 'ai.novelaScript.nomeDoEpisodioNovo' | t }}</label>
          <input id="new-episode" class="bs-input source" maxlength="80" [placeholder]="'ai.novelaScript.ouCrieUmEpisodio' | t"
            [(ngModel)]="newEpisode" data-episode-new-title />
          <p-button [label]="'ai.novelaScript.criarEpisodio' | t" icon="pi pi-plus" size="small" severity="secondary" [outlined]="true"
            [disabled]="busy() !== null || !newEpisode.trim()" [loading]="busy() === 'episode'" (onClick)="addEpisode()"
            data-episode-new />
          @if (hasScript()) {
            <p-button [label]="'ai.novelaScript.excluirTudo' | t" icon="pi pi-trash" size="small" severity="danger" [text]="true"
              [disabled]="busy() !== null" (onClick)="askDeleteScript()" data-script-delete />
          }
        </div>
      </section>

      <section class="glass-card block moments" aria-labelledby="moments-title" data-moments>
        <div class="ep-head">
          <button type="button" class="fold" [attr.aria-expanded]="opened('moments', 'episode')" aria-controls="moments-body"
            (click)="toggle('moments', 'episode')" data-moments-toggle>
            <i class="pi" [class.pi-chevron-down]="opened('moments', 'episode')" [class.pi-chevron-right]="!opened('moments', 'episode')"></i>
            <h2 id="moments-title">{{ 'ai.novelaScript.escolherOsMomentos' | t }}</h2>
            @if (script()?.moments?.length) { <span class="small muted count">{{ 'ai.novelaScript.sugeridos' | t: { p0: (script()?.moments?.length) } }}</span> }
          </button>
          @if (script()?.moments?.length) {
            <p-button [label]="'ai.novelaScript.limpar' | t" icon="pi pi-eraser" size="small" severity="secondary" [text]="true"
              [disabled]="busy() !== null" (onClick)="askClearMoments()" data-moments-clear />
          }
        </div>
        @if (opened('moments', 'episode')) {
        <div class="ep-body" id="moments-body">
        <p class="small muted">{{ 'ai.novelaScript.maisPrecisoAIa' | t: { p0: sourceName() } }}</p>
        <p-button [label]="(script()?.moments?.length ? ('ai.novelaScript.separarDeNovo' | t) : ('ai.novelaScript.separarMomentos' | t))" icon="pi pi-list"
          severity="secondary" [outlined]="true" [loading]="busy() === 'moments'" [disabled]="busy() !== null"
          (onClick)="findMoments()" data-moments-find />
        @if (busy() === 'moments') { <p class="small muted" aria-live="polite">{{ 'ai.novelaScript.lendoESeparandoOs' | t }}</p> }
        @for (group of momentGroups(); track group.title) {
          <h3 class="moment-chapter">{{ group.title }}</h3>
          <ul class="moment-list">
            @for (m of group.moments; track m.id) {
              <li>
                <label class="moment" [class.on]="pickedMoments().includes(m.id)">
                  <input type="checkbox" [checked]="pickedMoments().includes(m.id)" (change)="pickMoment(m)"
                    [disabled]="!pickedMoments().includes(m.id) && pickedMoments().length >= maxMoments" data-moment-pick />
                  <span>
                    <strong>{{ m.title }}</strong>
                    @if (m.used) { <span class="badge" data-moment-used>{{ 'ai.novelaScript.jaEEpisodio' | t }}</span> }
                    <span class="small muted block">{{ m.summary }}</span>
                    @if (m.excerpt) { <span class="small excerpt block">“{{ m.excerpt }}”</span> }
                  </span>
                </label>
              </li>
            }
          </ul>
        }
        @if (pickedMoments().length) {
          <p-button [label]="('ai.novelaScript.escrever' | t) + pickedMoments().length + (pickedMoments().length === 1 ? ('ai.novelaScript.episodio' | t) : ('ai.novelaScript.episodios2' | t))"
            icon="pi pi-sparkles" [loading]="busy() === 'script'" [disabled]="busy() !== null || approvedCast() === 0"
            (onClick)="writeFromMoments()" data-moments-write />
          <p class="small muted">{{ 'ai.novelaScript.momentoQueJaE' | t }}</p>
        }
        </div>
        }
      </section>
    }

    @if (script(); as s) {
      @if (mode() === 'videos' && s.videoEnabled && s.videoCredit === 'wallet') {
        <p class="small muted" data-video-wallet>{{ 'ai.novelaScript.saldoDaNovela' | t: { p0: money(s.walletBalanceCents ?? 0) } }}
          <a routerLink="/saldo">{{ 'ai.novelaScript.recarregar' | t }}</a></p>
      }
      @if (mode() === 'videos' && s.videoEnabled && s.videoCredit === 'missing') {
        <p class="small muted" data-video-key-needed>{{ 'ai.novelaScript.paraGerarOsVideos' | t }}</p>
      } @else if (mode() === 'videos' && s.videoEnabled && s.videoPaused) {
        <p-message severity="warn" styleClass="block-message" data-video-paused
          [text]="s.videoCredit === 'own' ? ('ai.novelaScript.suaContaNaFal' | t) : ('ai.novelaScript.aGeracaoDeVideo' | t)" />
      }
      @if (s.episodes.length) {
        <div class="fold-all">
          <p-button [label]="'ai.novelaScript.abrirTudo' | t" icon="pi pi-angle-double-down" size="small" severity="secondary" [text]="true"
            (onClick)="setAll(true)" data-open-all />
          <p-button [label]="'ai.novelaScript.fecharTudo' | t" icon="pi pi-angle-double-up" size="small" severity="secondary" [text]="true"
            (onClick)="setAll(false)" data-close-all />
        </div>
      }
      @for (ep of s.episodes; track ep.id; let ei = $index, elast = $last) {
        <section class="glass-card episode" [attr.data-episode]="ep.number">
          <div class="ep-head">
            <button type="button" class="fold" [attr.aria-expanded]="opened(ep.id, 'episode')"
              [attr.aria-controls]="'ep-' + ep.id" (click)="toggle(ep.id, 'episode')" data-episode-toggle>
              <i class="pi" [class.pi-chevron-down]="opened(ep.id, 'episode')" [class.pi-chevron-right]="!opened(ep.id, 'episode')"></i>
              <h3>{{ 'ai.novelaScript.episodio2' | t: { p0: ep.number, p1: ep.title } }}</h3>
              <span class="small muted count">{{ ep.scenes.length }} {{ ep.scenes.length === 1 ? 'cena' : 'cenas' }}</span>
            </button>
            <div class="tools">
              <p-button icon="pi pi-arrow-up" size="small" severity="secondary" [text]="true" [disabled]="ei === 0 || busy() !== null"
                [ariaLabel]="('ai.novelaScript.subirOEpisodio' | t) + ep.number" (onClick)="moveEpisode(ep, ei)" data-episode-up />
              <p-button icon="pi pi-arrow-down" size="small" severity="secondary" [text]="true" [disabled]="elast || busy() !== null"
                [ariaLabel]="('ai.novelaScript.descerOEpisodio' | t) + ep.number" (onClick)="moveEpisode(ep, ei + 2)" data-episode-down />
              <p-button icon="pi pi-trash" size="small" severity="danger" [text]="true" [disabled]="busy() !== null"
                [ariaLabel]="('ai.novelaScript.apagarOEpisodio' | t) + ep.number" (onClick)="askDeleteEpisode(ep)" data-episode-delete />
            </div>
          </div>
          @if (opened(ep.id, 'episode')) {
          <div class="ep-body" [id]="'ep-' + ep.id">
          @if (mode() === 'videos' && playlistOf(ep).length) {
            <p-button [label]="'ai.novelaScript.assistirOEpisodio' | t" icon="pi pi-play" size="small" (onClick)="play(ep)" data-episode-play />
          }
          @if (mode() === 'videos' && s.videoEnabled && ep.scenes.length) {
            @let plan = planOf(ep);
            <div class="whole" data-episode-whole>
              <strong class="small">{{ 'ai.novelaScript.episodioInteiro' | t }}</strong>
              @if (plan.allReady) {
                <p class="small muted">{{ 'ai.novelaScript.episodioCompleto' | t }}</p>
                <div class="actions">
                  <p-button [label]="'ai.novelaScript.refazerEpisodioComMudanca' | t" icon="pi pi-pencil" size="small"
                    severity="secondary" [outlined]="true" [loading]="busy() === 'videos:' + ep.id"
                    [disabled]="busy() !== null || s.videoPaused || s.videoCredit === 'missing'"
                    (onClick)="openRedoEpisode(ep, mainGenerator(s))" data-episode-redo />
                  @if (s.higgsfield && s.videoCredit !== 'wallet') {
                    <p-button [label]="'ai.novelaScript.noHiggsfield' | t" icon="pi pi-pencil" size="small"
                      severity="secondary" [text]="true" [loading]="busy() === 'videos:' + ep.id"
                      [disabled]="busy() !== null"
                      (onClick)="openRedoEpisode(ep, 'higgsfield')" data-episode-redo-higgsfield />
                  }
                </div>
              } @else if (plan.toVideo.length) {
                <p class="small muted">{{ 'ai.novelaScript.episodioInteiroExplica' | t }}</p>
                <div class="actions">
                  @if (plan.noFrame.length) {
                    <p-button [label]="'ai.novelaScript.gerarQuadrosQueFaltam' | t: { p0: plan.noFrame.length }" icon="pi pi-images"
                      size="small" severity="secondary" [outlined]="true" [loading]="busy() === 'frames:' + ep.id"
                      [disabled]="busy() !== null" (onClick)="framesOf(ep)" data-episode-frames />
                  }
                  @if (plan.unapproved.length) {
                    <p-button [label]="'ai.novelaScript.aprovarTodosOsQuadros' | t: { p0: plan.unapproved.length }" icon="pi pi-check"
                      size="small" severity="success" [outlined]="true" [loading]="busy() === 'approve:' + ep.id"
                      [disabled]="busy() !== null" (onClick)="askApproveAll(ep)" data-episode-approve-all />
                  }
                  <p-button [label]="'ai.novelaScript.gerarVideosDoEpisodio' | t: { p0: plan.toVideo.length, p1: totalOf(plan.toVideo) }"
                    icon="pi pi-video" size="small" [loading]="busy() === 'videos:' + ep.id"
                    [disabled]="busy() !== null || plan.noFrame.length > 0 || plan.unapproved.length > 0 || s.videoPaused || s.videoCredit === 'missing'"
                    (onClick)="askEpisodeVideos(ep, mainGenerator(s))" data-episode-videos />
                  @if (draftOn(s)) {
                    <p-button [label]="'ai.novelaScript.rascunho480' | t" icon="pi pi-video" size="small"
                      severity="secondary" [outlined]="true" [loading]="busy() === 'videos:' + ep.id"
                      [disabled]="busy() !== null || plan.noFrame.length > 0 || plan.unapproved.length > 0 || s.videoPaused"
                      (onClick)="askEpisodeVideos(ep, mainGenerator(s), 'draft')" data-episode-videos-draft />
                  }
                  @if (s.higgsfield && s.videoCredit !== 'wallet') {
                    <p-button [label]="'ai.novelaScript.noHiggsfield' | t" icon="pi pi-video" size="small"
                      severity="secondary" [outlined]="true" [loading]="busy() === 'videos:' + ep.id"
                      [disabled]="busy() !== null || plan.noFrame.length > 0 || plan.unapproved.length > 0"
                      (onClick)="askEpisodeVideos(ep, 'higgsfield')" data-episode-videos-higgsfield />
                  }
                </div>
                @if (progress(); as pr) {
                  @if (pr.episodeId === ep.id) { <p class="small muted" aria-live="polite" data-episode-progress>{{ 'ai.novelaScript.gerandoQuadro' | t: { p0: pr.done + 1, p1: pr.total } }}</p> }
                }
                @if (plan.noFrame.length) {
                  <p class="small muted">{{ 'ai.novelaScript.quadrosContamComo' | t }}</p>
                } @else if (plan.unapproved.length) {
                  <p class="small muted">{{ 'ai.novelaScript.faltamAprovar' | t }}</p>
                }
              }
              @if (ep.filmWanted) {
                <p class="small" data-episode-film-wanted><i class="pi pi-film"></i> {{ 'ai.novelaScript.filmeAutomatico' | t }}</p>
                <p-button [label]="'ai.novelaScript.naoMontarSozinho' | t" size="small" severity="secondary" [text]="true"
                  [disabled]="busy() !== null" (onClick)="cancelEpisodeFilm(ep)" data-episode-film-cancel />
              }
            </div>
          }
          @if (ep.chapterTitle) { <p class="small chapter-tag" data-episode-chapter>{{ 'ai.novelaScript.doCapitulo' | t: { p0: ep.chapterTitle } }}</p> }
          @if (ep.synopsis) { <p class="small muted">{{ ep.synopsis }}</p> }

          @if (playing()?.id === ep.id) {
            <div class="player" data-player>
              <video #player [src]="current()?.videoUrl" autoplay playsinline controls (ended)="next(player)"></video>
              @if (current()?.narration) { <p class="caption">{{ current()?.narration }}</p> }
              <p-button [label]="'ai.novelaScript.fechar' | t" size="small" severity="secondary" [text]="true" (onClick)="playing.set(null)" />
            </div>
          }

          @if (mode() === 'script') {
            <div class="screenplay" data-episode-screenplay>
              <label class="small" [for]="'sp-' + ep.id"><strong>{{ 'ai.novelaScreenplay.titulo' | t }}</strong></label>
              <textarea [id]="'sp-' + ep.id" class="bs-input screenplay-text" rows="12" [maxlength]="maxScreenplay"
                [placeholder]="'ai.novelaScreenplay.exemplo' | t" [ngModel]="screenplayOf(ep)"
                (ngModelChange)="setScreenplay(ep.id, $event)" data-screenplay-text></textarea>
              <div class="actions">
                @if (screenplayDirty(ep)) {
                  <p-button [label]="'ai.novelaScreenplay.salvar' | t" icon="pi pi-check" size="small"
                    [loading]="busy() === 'screenplay:' + ep.id" [disabled]="busy() !== null"
                    (onClick)="saveScreenplay(ep)" data-screenplay-save />
                }
                <p-button [label]="ep.scenes.length ? ('ai.novelaScreenplay.refazerCenas' | t) : ('ai.novelaScreenplay.gerarCenas' | t)"
                  icon="pi pi-sparkles" size="small" [severity]="ep.scenes.length ? 'secondary' : 'primary'" [outlined]="!!ep.scenes.length"
                  [loading]="busy() === 'scenes:' + ep.id"
                  [disabled]="busy() !== null || !screenplayOf(ep).trim() || screenplayDirty(ep) || approvedCast() === 0"
                  (onClick)="askWriteScenes(ep)" data-screenplay-scenes />
              </div>
              @if (screenplayDirty(ep)) {
                <p class="small muted">{{ 'ai.novelaScreenplay.salveAntes' | t }}</p>
              } @else if (!ep.screenplay) {
                <p class="small muted">{{ 'ai.novelaScreenplay.semRoteiro' | t }}</p>
              } @else {
                <p class="small muted">{{ 'ai.novelaScreenplay.explica' | t }}</p>
              }
              @if (busy() === 'scenes:' + ep.id) { <p class="small muted" aria-live="polite">{{ 'ai.novelaScreenplay.montando' | t }}</p> }
            </div>
            <button type="button" class="fold scenes-fold" [attr.aria-expanded]="scenesOpen(ep)" [attr.aria-controls]="'scenes-' + ep.id"
              (click)="toggleScenes(ep)" data-scenes-toggle>
              <i class="pi" [class.pi-chevron-down]="scenesOpen(ep)" [class.pi-chevron-right]="!scenesOpen(ep)"></i>
              <strong>{{ 'ai.novelaScreenplay.cenas' | t: { p0: ep.scenes.length, p1: secondsOfEpisode(ep) } }}</strong>
            </button>
          }
          @if (mode() !== 'script' || scenesOpen(ep)) {
          <ol class="scenes" [id]="'scenes-' + ep.id">
            @for (sc of ep.scenes; track sc.id; let si = $index, slast = $last) {
              <li class="scene" [attr.data-scene]="sc.position">
                <div class="scene-head">
                  <button type="button" class="fold" [attr.aria-expanded]="opened(sc.id, 'scene')"
                    [attr.aria-controls]="'sc-' + sc.id" (click)="toggle(sc.id, 'scene')" data-scene-toggle>
                    <i class="pi" [class.pi-chevron-down]="opened(sc.id, 'scene')" [class.pi-chevron-right]="!opened(sc.id, 'scene')"></i>
                    <span class="scene-n">{{ 'ai.novelaScript.cena' | t: { p0: sc.position } }}</span>
                    @if (!opened(sc.id, 'scene')) {
                      <span class="small peek">{{ sc.description }}</span>
                    }
                    @if (statusOf(sc); as st) { <span class="badge" data-scene-status>{{ st }}</span> }
                  </button>
                  <div class="tools">
                    <p-button icon="pi pi-arrow-up" size="small" severity="secondary" [text]="true" [disabled]="si === 0 || busy() !== null"
                      [ariaLabel]="('ai.novelaScript.subirACena' | t) + sc.position" (onClick)="moveScene(sc, si)" data-scene-up />
                    <p-button icon="pi pi-arrow-down" size="small" severity="secondary" [text]="true" [disabled]="slast || busy() !== null"
                      [ariaLabel]="('ai.novelaScript.descerACena' | t) + sc.position" (onClick)="moveScene(sc, si + 2)" data-scene-down />
                    <p-button icon="pi pi-trash" size="small" severity="danger" [text]="true" [disabled]="busy() !== null"
                      [ariaLabel]="('ai.novelaScript.apagarACena' | t) + sc.position" (onClick)="askDeleteScene(sc)" data-scene-delete />
                  </div>
                </div>
                @if (opened(sc.id, 'scene')) {
                <div class="scene-body" [id]="'sc-' + sc.id">
                @if (mode() === 'script') {
                  <label class="visually-hidden" [for]="'d-' + sc.id">{{ 'ai.novelaScript.oQueACamera' | t }}</label>
                  <textarea [id]="'d-' + sc.id" class="bs-input" rows="3" maxlength="400" [ngModel]="draftOf(sc).description"
                    (ngModelChange)="setDraft(sc, 'description', $event)" data-scene-description></textarea>
                  <div class="lines" role="group" [attr.aria-label]="('ai.novelaScript.falasDaCena' | t) + sc.position">
                    <span class="small muted">{{ 'ai.novelaScript.falasEmOrdemViram' | t }}</span>
                    @for (l of draftOf(sc).lines; track $index; let li = $index, llast = $last) {
                      <div class="line" [attr.data-scene-line]="li">
                        <label class="visually-hidden" [for]="'s-' + sc.id + '-' + li">{{ 'ai.novelaScript.quemFala' | t }}</label>
                        <select [id]="'s-' + sc.id + '-' + li" class="bs-input who-says" [ngModel]="l.speakerId"
                          (ngModelChange)="setLine(sc, li, 'speakerId', $event)" data-scene-speaker>
                          <option [ngValue]="null">{{ 'ai.novelaScript.narrador' | t }}</option>
                          @for (m of cast(); track m.characterId) {
                            @if (draftOf(sc).characterIds.includes(m.characterId)) { <option [ngValue]="m.characterId">{{ m.name }}</option> }
                          }
                        </select>
                        <div class="line-tools">
                          <p-button icon="pi pi-arrow-up" size="small" severity="secondary" [text]="true" [disabled]="li === 0"
                            [ariaLabel]="('ai.novelaScript.subirAFala' | t) + (li + 1)" (onClick)="shiftLine(sc, li, -1)" />
                          <p-button icon="pi pi-arrow-down" size="small" severity="secondary" [text]="true" [disabled]="llast"
                            [ariaLabel]="('ai.novelaScript.descerAFala' | t) + (li + 1)" (onClick)="shiftLine(sc, li, 1)" />
                          <p-button icon="pi pi-times" size="small" severity="danger" [text]="true"
                            [ariaLabel]="('ai.novelaScript.tirarAFala' | t) + (li + 1)" (onClick)="removeLine(sc, li)" data-scene-line-remove />
                        </div>
                        <label class="visually-hidden" [for]="'t-' + sc.id + '-' + li">{{ 'ai.novelaScript.textoDaFala' | t }}</label>
                        <input [id]="'t-' + sc.id + '-' + li" class="bs-input line-text" maxlength="160" [placeholder]="'ai.novelaScript.oQueEDito' | t"
                          [ngModel]="l.text" (ngModelChange)="setLine(sc, li, 'text', $event)" data-scene-line-text />
                        <label class="visually-hidden" [for]="'v-' + sc.id + '-' + li">{{ 'ai.novelaScript.voz' | t }}</label>
                        <input [id]="'v-' + sc.id + '-' + li" class="bs-input line-text" maxlength="80"
                          [placeholder]="'ai.novelaScript.vozExVozDoce' | t" [ngModel]="l.voice ?? ''"
                          (ngModelChange)="setLine(sc, li, 'voice', $event)" data-scene-voice />
                      </div>
                    }
                    @if (draftOf(sc).lines.length < maxLines) {
                      <p-button label="Fala" icon="pi pi-plus" size="small" severity="secondary" [text]="true"
                        (onClick)="addLine(sc)" data-scene-line-add />
                    }
                  </div>
                  <div class="who" role="group" [attr.aria-label]="'ai.novelaScript.quemAparece' | t">
                    @for (m of cast(); track m.characterId) {
                      <button type="button" class="chip" [class.on]="draftOf(sc).characterIds.includes(m.characterId)"
                        [attr.aria-pressed]="draftOf(sc).characterIds.includes(m.characterId)"
                        (click)="toggleWho(sc, m.characterId)">{{ m.name }}</button>
                    }
                  </div>
                  @if (world().length) {
                    <div class="who" role="group" [attr.aria-label]="'ai.novelaWorld.naCena' | t" data-scene-world>
                      <span class="small muted">{{ 'ai.novelaWorld.naCena' | t }}</span>
                      @for (w of world(); track w.id) {
                        <button type="button" class="chip" [class.on]="sc.worldIds.includes(w.id)"
                          [attr.aria-pressed]="sc.worldIds.includes(w.id)" [disabled]="busy() !== null"
                          [title]="w.approved ? '' : ('ai.novelaWorld.semFolha' | t)"
                          (click)="toggleSceneWorld(sc, w.id)" [attr.data-scene-world-item]="w.name">
                          <i [class]="w.kind === 'location' ? 'pi pi-map-marker' : 'pi pi-box'" aria-hidden="true"></i>
                          {{ w.name }}@if (!w.approved) { <span class="muted"> *</span> }
                        </button>
                      }
                      <span class="small muted">{{ 'ai.novelaWorld.naCenaExplica' | t }}</span>
                    </div>
                  }
                  <div class="direction" role="group" [attr.aria-label]="'ai.novelaDirection.titulo' | t" data-scene-direction>
                    <span class="small muted">{{ 'ai.novelaDirection.titulo' | t }}</span>
                    <label class="small" [for]="'shot-' + sc.id">{{ 'ai.novelaDirection.plano' | t }}</label>
                    <select [id]="'shot-' + sc.id" class="bs-input" [ngModel]="sc.cameraShot ?? ''" [disabled]="busy() !== null"
                      (ngModelChange)="direct(sc, { cameraShot: $event || null })" data-scene-shot>
                      <option value="">{{ 'ai.novelaDirection.livre' | t }}</option>
                      @for (s of shots; track s) { <option [value]="s">{{ shotKey(s) | t }}</option> }
                    </select>
                    <label class="small" [for]="'move-' + sc.id">{{ 'ai.novelaDirection.camera' | t }}</label>
                    <select [id]="'move-' + sc.id" class="bs-input" [ngModel]="sc.cameraMove ?? ''" [disabled]="busy() !== null"
                      (ngModelChange)="direct(sc, { cameraMove: $event || null })" data-scene-move>
                      <option value="">{{ 'ai.novelaDirection.livre' | t }}</option>
                      @for (m of moves; track m) { <option [value]="m">{{ moveKey(m) | t }}</option> }
                    </select>
                    <label class="small" [for]="'secs-' + sc.id">{{ 'ai.novelaScreenplay.duracao' | t }}</label>
                    <select [id]="'secs-' + sc.id" class="bs-input secs" [ngModel]="sc.seconds ?? 0" [disabled]="busy() !== null"
                      (ngModelChange)="direct(sc, { seconds: +$event ? $any(+$event) : null })" data-scene-seconds>
                      <option [ngValue]="0">{{ 'ai.novelaScreenplay.padrao' | t: { p0: script()?.sceneSeconds ?? 5 } }}</option>
                      @for (n of secondsOptions; track n) { <option [ngValue]="n">{{ n }} s</option> }
                    </select>
                    <label class="small" [for]="'light-' + sc.id">{{ 'ai.novelaDirection.luz' | t }}</label>
                    <input #light [id]="'light-' + sc.id" class="bs-input" maxlength="120" [value]="sc.lighting ?? ''"
                      [placeholder]="'ai.novelaDirection.luzEx' | t" (input)="true" (keydown.enter)="direct(sc, { lighting: light.value })"
                      data-scene-lighting />
                    @if ((light.value.trim() || null) !== (sc.lighting ?? null)) {
                      <p-button [label]="'ai.novelaDirection.salvarLuz' | t" size="small" severity="secondary"
                        [disabled]="busy() !== null" (onClick)="direct(sc, { lighting: light.value })" data-scene-lighting-save />
                    }
                    <span class="small muted">{{ 'ai.novelaDirection.explica' | t }}</span>
                  </div>
                  @if (dirty(sc)) {
                    <p-button [label]="'ai.novelaScript.salvarCena' | t" size="small" [loading]="busy() === sc.id" [disabled]="busy() !== null"
                      (onClick)="save(sc)" data-scene-save />
                  }
                } @else {
                  <p class="small">{{ sc.description }}</p>
                  @for (l of linesOf(sc); track $index) {
                    <p class="small muted"><strong>{{ speakerName(l.speakerId) }}:</strong> “{{ l.text }}”</p>
                  }
                  @if (sc.videoState === 'ready' && sc.videoUrl) {
                    <div class="compare" data-scene-compare>
                      @if (sc.frameUrl) {
                        <figure>
                          <figcaption class="small muted">{{ 'ai.novelaScript.quadro' | t }}</figcaption>
                          <img class="frame" [src]="sc.frameUrl" [alt]="('ai.novelaScript.quadroDaCena' | t) + sc.position" loading="lazy" data-scene-frame />
                        </figure>
                      }
                      <figure>
                        <figcaption class="small muted">{{ 'ai.novelaScript.video' | t }}</figcaption>
                        <video class="clip" [src]="sc.videoUrl" controls playsinline preload="metadata" data-scene-video></video>
                      </figure>
                    </div>
                    <label class="pick" [class.on]="picked().includes(sc.id)">
                      <input type="checkbox" [checked]="picked().includes(sc.id)" (change)="pick(sc)"
                        [disabled]="!picked().includes(sc.id) && picked().length >= maxFilm" data-scene-pick />
                      @if (picked().includes(sc.id)) { {{ 'ai.novelaScript.noFilme' | t: { p0: picked().indexOf(sc.id) + 1 } }} } @else { {{ 'ai.novelaScript.porNoFilme' | t }} }
                    </label>
                  } @else if (sc.frameUrl) {
                    <img class="frame" [src]="sc.frameUrl" [alt]="('ai.novelaScript.quadroDaCena' | t) + sc.position" loading="lazy" data-scene-frame />
                  }
                  @if (sc.videoState === 'queued') {
                    <p class="small muted" aria-live="polite"><i class="pi pi-spin pi-spinner"></i> {{ 'ai.novelaScript.fazendoOVideoLeva' | t }}</p>
                  }
                  @if (sc.videoError && sc.videoState !== 'queued') { <p class="small error-text">{{ sc.videoError }}</p> }
                  <div class="ref" role="group" [attr.aria-label]="('ai.novelaScript.referenciaDoQuadroDa' | t) + sc.position">
                    <span class="small muted">{{ 'ai.novelaScript.rostos' | t }}</span>
                    @for (r of references; track r.value) {
                      <button type="button" class="chip" [class.on]="referenceOf(sc) === r.value"
                        [attr.aria-pressed]="referenceOf(sc) === r.value" (click)="setReference(sc, r.value)"
                        [attr.data-frame-reference]="r.value">{{ r.label }}</button>
                    }
                  </div>
                  <div class="actions">
                    <p-button [label]="sc.frameUrl ? ('ai.novelaScript.refazerQuadro' | t) : ('ai.novelaScript.gerarQuadro' | t)" icon="pi pi-image" size="small"
                      severity="secondary" [outlined]="true" [loading]="busy() === sc.id + ':frame'"
                      [disabled]="busy() !== null || sc.videoState === 'queued'" (onClick)="askFrame(sc)" data-scene-frame-generate />
                    @if (sc.frameUrl) {
                      <p-button [label]="sc.frameApproved ? ('ai.novelaScript.quadroAprovado2' | t) : ('ai.novelaScript.aprovarQuadro' | t)" size="small"
                        [severity]="sc.frameApproved ? 'secondary' : 'success'" [text]="sc.frameApproved"
                        [disabled]="busy() !== null" (onClick)="approve(sc, !sc.frameApproved)" data-scene-frame-approve />
                    }
                    @if (sc.frameApproved && s.videoEnabled) {
                      <p-button [label]="sc.videoState === 'ready' ? ('ai.novelaScript.refazerVideo' | t) : ('ai.novelaScript.gerarVideo' | t) + sceneSeconds(sc) + ' s)'"
                        icon="pi pi-video" size="small" [loading]="busy() === sc.id + ':video'"
                        [disabled]="busy() !== null || sc.videoState === 'queued' || s.videoPaused || s.videoCredit === 'missing'" (onClick)="askVideo(sc, mainGenerator(s))" data-scene-video-generate />
                      @if (draftOn(s)) {
                        <p-button [label]="'ai.novelaScript.rascunho480' | t" icon="pi pi-video" size="small"
                          severity="secondary" [outlined]="true" [loading]="busy() === sc.id + ':video'"
                          [disabled]="busy() !== null || sc.videoState === 'queued' || s.videoPaused"
                          (onClick)="askVideo(sc, mainGenerator(s), 'draft')" data-scene-video-draft />
                      }
                      @if (s.higgsfield && s.videoCredit !== 'wallet') {
                        <p-button [label]="'ai.novelaScript.noHiggsfield' | t" icon="pi pi-video" size="small"
                          severity="secondary" [outlined]="true" [loading]="busy() === sc.id + ':video'"
                          [disabled]="busy() !== null || sc.videoState === 'queued'"
                          (onClick)="askVideo(sc, 'higgsfield')" data-scene-video-higgsfield />
                      }
                    }
                  </div>
                }
                </div>
                }
              </li>
            }
          </ol>
          @if (mode() === 'script') {
            <div class="new-scene" data-scene-new>
              <label class="visually-hidden" [for]="'ns-' + ep.id">{{ 'ai.novelaScript.novaCenaOQue' | t }}</label>
              <textarea [id]="'ns-' + ep.id" class="bs-input" rows="2" maxlength="400"
                [placeholder]="'ai.novelaScript.novaCenaAMao' | t"
                [ngModel]="newScene()[ep.id] ?? ''" (ngModelChange)="setNewScene(ep.id, $event)" data-scene-new-description></textarea>
              <p-button [label]="'ai.novelaScript.adicionarCena' | t" icon="pi pi-plus" size="small" severity="secondary" [outlined]="true"
                [disabled]="busy() !== null || !(newScene()[ep.id] ?? '').trim()" [loading]="busy() === 'scene:' + ep.id"
                (onClick)="addScene(ep)" data-scene-new-add />
            </div>
          }
          }
          </div>
          }
        </section>
      } @empty {
        @if (mode() === 'videos') {
          <p class="muted">{{ 'ai.novelaScript.escrevaORoteiroPrimeiro' | t }}</p>
        }
      }
      @if (mode() === 'videos') {
        <section class="glass-card films" aria-labelledby="films-title" data-films>
          <h2 id="films-title">{{ 'ai.novelaScript.filmes' | t }}</h2>
          <p class="small muted">{{ 'ai.novelaScript.marquePorNoFilme' | t: { p0: maxFilm } }}</p>
          @if (picked().length) {
            <div class="film-row">
              <label class="visually-hidden" for="film-title">{{ 'ai.novelaScript.nomeDoFilme' | t }}</label>
              <input id="film-title" class="bs-input" maxlength="80" [placeholder]="'ai.novelaScript.nomeDoFilmeOpcional' | t"
                [(ngModel)]="filmTitle" data-film-title />
              <p-button [label]="('ai.novelaScript.montarFilme' | t) + picked().length + ' cenas, ' + seconds(s) + ' s)'" icon="pi pi-film"
                [loading]="busy() === 'film'" [disabled]="busy() !== null || rendering()" (onClick)="createFilm()" data-film-create />
              <p-button [label]="'ai.novelaScript.limpar' | t" severity="secondary" [text]="true" size="small" (onClick)="picked.set([])" />
            </div>
          }
          @for (f of s.films; track f.id) {
            <article class="film" [attr.data-film]="f.status">
              <div class="ep-head">
                <h3>{{ f.title }}</h3>
                <span class="small muted">{{ 'ai.novelaScript.cenas' | t: { p0: f.sceneIds.length } }} @if (f.seconds) { {{ 'ai.novelaScript.s' | t: { p0: f.seconds } }} }</span>
              </div>
              @if (f.status === 'rendering') {
                <p class="small muted" aria-live="polite"><i class="pi pi-spin pi-spinner"></i> {{ 'ai.novelaScript.montandoLevaCercaDe' | t }}</p>
              } @else if (f.status === 'ready' && f.url) {
                <video class="clip" [src]="f.url" controls playsinline preload="metadata" data-film-video></video>
              } @else if (f.error) {
                <p class="small error-text">{{ f.error }}</p>
              }
              <div class="actions">
                @if (f.status === 'ready' && f.url) {
                  <a class="p-button p-button-sm p-button-outlined download" [href]="f.url" [attr.download]="fileName(f)"
                    data-film-download><i class="pi pi-download"></i> {{ 'ai.novelaScript.baixar' | t }}</a>
                }
                @if (f.status !== 'rendering') {
                  <p-button [label]="'ai.novelaScript.apagar' | t" icon="pi pi-trash" size="small" severity="danger" [text]="true"
                    [disabled]="busy() !== null" (onClick)="askDeleteFilm(f)" data-film-delete />
                }
              </div>
            </article>
          } @empty {
            @if (!picked().length) { <p class="small muted">{{ 'ai.novelaScript.nenhumFilmeAinda' | t }}</p> }
          }
        </section>
      }
      @if (mode() === 'videos' && !s.videoEnabled) {
        <p class="small muted">{{ 'ai.novelaScript.oGeradorDeVideo' | t }}</p>
      }
    } @else if (!error()) {
      <div class="center"><p-progress-spinner strokeWidth="4" /></div>
    }
    <p-confirmdialog [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
    <app-change-dialog [open]="!!redoing()" [header]="'ai.novelaScript.refazerOQuadro' | t" adjustLabel="Ajustar este quadro"
      [label]="'ai.novelaScript.oQueMudarNeste' | t" [placeholder]="'ai.novelaScript.exOLampiaoNa' | t"
      hint="O quadro atual vai como referência e só muda o que você escrever; enquadramento, rostos, roupa e luz ficam. Uma mudança por vez sai melhor. Gerar do zero faz outro pela descrição da cena. Os dois contam como 1 ilustração."
      (adjust)="redo($event)" (fresh)="redo(null)" (closed)="redoing.set(null)" />
    @let editing = redoingVideo()?.videoState === 'ready';
    <app-change-dialog [open]="!!redoingVideo()" [header]="('ai.novelaScript.refazerOVideo' | t) + generatorSuffix()"
      [adjustLabel]="editing ? ('ai.novelaScript.ajustarEsteVideo' | t) : 'Refazer com esta mudança'"
      [freshLabel]="editing ? ('ai.novelaScript.refazerDoQuadro' | t) : 'Refazer igual'"
      [label]="(editing ? 'ai.novelaScript.oQueMudarNoVideo' : 'ai.novelaScript.oQueMudarNo') | t"
      [placeholder]="(editing ? 'ai.novelaScript.exMudancaVideo' : 'ai.novelaScript.exCameraParadaEla') | t"
      [hint]="editing ? ('ai.novelaScript.ajusteVideoExplica' | t) : 'O vídeo sai do quadro aprovado; o que você escrever vai junto no pedido ao gerador. É a parte que custa: um vídeo novo de 5 segundos.'"
      (adjust)="redoVideo($event)" (fresh)="redoVideo(null)" (closed)="redoingVideo.set(null)" />
    <app-change-dialog [open]="!!redoingEpisode()" [header]="('ai.novelaScript.refazerEpisodioComMudanca' | t) + generatorSuffix()"
      [adjustLabel]="'ai.novelaScript.continuar' | t" [allowFresh]="false"
      [label]="'ai.novelaScript.oQueMudarNoEpisodio' | t" [placeholder]="'ai.novelaScript.exMudancaVideo' | t"
      [hint]="'ai.novelaScript.ajusteEpisodioExplica' | t"
      (adjust)="askRedoEpisode($event)" (closed)="redoingEpisode.set(null)" />
  `,
  styles: `
    .block { margin-bottom: 1rem; }
    .block h2 { font-size: 1.05rem; margin: 0 0 .4rem; }
    .write-row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .5rem 0; }
    .episodes { width: 5rem; }
    .source { max-width: 100%; flex: 1 1 14rem; }
    .chapter-tag { color: var(--bs-text-soft); }
    .pick { display: inline-flex; align-items: center; gap: .45rem; min-height: 44px; cursor: pointer; font-size: .9rem; }
    .pick input { width: 20px; height: 20px; }
    .pick.on { color: var(--bs-text); font-weight: 600; }
    .films { padding: .9rem; display: flex; flex-direction: column; gap: .6rem; }
    .films h2 { font-size: 1.05rem; margin: 0; }
    .films p { margin: 0; }
    .film-row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .film-row input { flex: 1 1 12rem; font: inherit; }
    .film { display: flex; flex-direction: column; gap: .4rem; padding: .6rem; border: 1px solid var(--bs-border);
      border-radius: 10px; }
    .film h3 { font-size: .95rem; margin: 0; }
    .download { display: inline-flex; align-items: center; gap: .4rem; min-height: 36px; text-decoration: none; }
    .episode { padding: .9rem; margin-bottom: .8rem; display: flex; flex-direction: column; gap: .5rem; }
    .ep-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
    .ep-head h3 { font-size: 1rem; margin: 0; }
    .episode p { margin: 0; }
    .scenes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .6rem; }
    .scene { display: flex; flex-direction: column; gap: .4rem; padding: .3rem .6rem; border: 1px solid var(--bs-border);
      border-radius: 10px; overflow-wrap: anywhere; }
    .scene-n { flex: none; white-space: nowrap; font-size: .78rem; color: var(--bs-text-soft); }
    .scene textarea, .scene input { width: 100%; font: inherit; }
    .who { display: flex; flex-wrap: wrap; gap: .35rem; }
    .direction { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .5rem; }
    .direction select, .direction input { flex: 1 1 10rem; min-width: 0; }
    .direction select.secs { flex: 0 1 8rem; }
    .screenplay { display: flex; flex-direction: column; gap: .4rem; margin: .6rem 0; }
    .screenplay-text { width: 100%; font-family: var(--bs-font-mono, ui-monospace, monospace); font-size: .85rem;
      line-height: 1.45; white-space: pre-wrap; }
    .scenes-fold { margin: .4rem 0; }
    .speech { display: grid; grid-template-columns: auto 1fr; gap: .35rem .5rem; align-items: center; }
    .speech select, .speech input { width: 100%; font: inherit; min-width: 0; }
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
    .moments { padding: .9rem; display: flex; flex-direction: column; gap: .5rem; }
    .moments h2 { font-size: 1.05rem; margin: 0; }
    .moments p { margin: 0; }
    .moment-chapter { font-size: .9rem; margin: .4rem 0 0; color: var(--bs-text-soft); }
    .moment-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .4rem; }
    .moment { display: flex; gap: .6rem; align-items: flex-start; padding: .55rem; border: 1px solid var(--bs-border);
      border-radius: 10px; cursor: pointer; overflow-wrap: anywhere; }
    .moment input { width: 20px; height: 20px; margin-top: .15rem; flex: none; }
    .moment.on { border-color: var(--bs-ember); }
    .block { display: block; }
    .excerpt { font-style: italic; color: var(--bs-text-soft); }
    .badge { margin-left: .4rem; font-size: .72rem; padding: .05rem .45rem; border-radius: 999px;
      border: 1px solid var(--bs-border); color: var(--bs-text-soft); }
    .ref { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; }
    .fold-all { display: flex; justify-content: flex-end; gap: .25rem; margin-bottom: .4rem; }
    .ep-head, .scene-head { display: flex; align-items: center; gap: .25rem; flex-wrap: nowrap; }
    .fold { flex: 1 1 auto; min-width: 0; min-height: 44px; display: flex; align-items: center; gap: .5rem;
      padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .fold h3 { min-width: 0; }
    .fold .pi { flex: none; font-size: .85rem; color: var(--bs-text-soft); }
    .count { flex: none; }
    .peek { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      color: var(--bs-text-soft); }
    .scene-head .badge { flex: none; margin-left: 0; }
    .tools { display: flex; flex: none; }
    .ep-body, .scene-body { display: flex; flex-direction: column; gap: .5rem; }
    .lines { display: flex; flex-direction: column; gap: .4rem; }
    .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .3rem; padding: .4rem;
      border: 1px dashed var(--bs-border); border-radius: 8px; }
    .line .line-text { grid-column: 1 / -1; }
    .line select, .line input { width: 100%; font: inherit; min-width: 0; }
    .line-tools { display: flex; }
    .new-scene { display: flex; flex-direction: column; gap: .4rem; padding-top: .3rem; }
    .new-scene textarea { width: 100%; font: inherit; }
    .compare { display: grid; grid-template-columns: 1fr; gap: .6rem; }
    .compare figure { margin: 0; display: flex; flex-direction: column; gap: .25rem; min-width: 0; }
    .compare .frame, .compare .clip { max-width: 100%; }
    @media (min-width: 600px) {
      .compare { grid-template-columns: 1fr 1fr; max-width: 660px; }
    }
    .change { width: 100%; font: inherit; margin: .3rem 0 .5rem; }
    .whole { display: flex; flex-direction: column; gap: .4rem; padding: .6rem; border: 1px dashed var(--bs-ember);
      border-radius: 10px; }
  `,
})
export class NovelaScriptComponent {
  private readonly api = inject(NovelaApi);
  private readonly manuscripts = inject(ManuscriptApi);
  private readonly confirm = inject(ConfirmationService);

  readonly bookId = input.required<string>();
  /** 'script' edita o roteiro; 'videos' faz quadros e vídeos. */
  readonly mode = input.required<'script' | 'videos'>();
  readonly cast = input.required<CastMember[]>();

  readonly script = signal<NovelaScript | null>(null);
  /** Os cenários e objetos da novela, para marcar em cada cena (no roteiro). */
  readonly world = signal<WorldItem[]>([]);
  readonly error = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
  readonly drafts = signal<Record<string, SceneDraft>>({});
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
  readonly chapters = signal<ChapterSummary[]>([]);
  /** As cenas escolhidas para o filme, na ordem. */
  readonly picked = signal<string[]>([]);
  readonly rendering = computed(() => !!this.script()?.films?.some((f) => f.status === 'rendering'));
  readonly maxFilm = MAX_FILM_SCENES;
  readonly maxMoments = MAX_MOMENTS_PICK;
  readonly pickedMoments = signal<string[]>([]);
  readonly momentGroups = computed(() => momentsByChapter(this.script()?.moments ?? []));
  readonly references: { value: FrameReference; label: string }[] = [
    { value: 'sheets', label: translate('ai.novelaScript.folha') }, { value: 'portraits', label: translate('ai.novelaScript.retrato') },
  ];
  /** A escolha de referência de cada cena antes de gerar (sem escolha, vale a guardada). */
  readonly referenceChoice = signal<Record<string, FrameReference>>({});
  /** O que está aberto ou fechado (lembrado neste aparelho). */
  readonly folds = signal<Record<string, boolean>>({});
  readonly statusOf = sceneStatus;
  readonly linesOf = linesOf;
  readonly maxLines = MAX_LINES;
  /** O texto da cena nova de cada episódio, antes de adicionar. */
  readonly newScene = signal<Record<string, string>>({});
  newEpisode = '';
  readonly redoing = signal<NovelaScene | null>(null);
  readonly redoingVideo = signal<NovelaScene | null>(null);
  /** O episódio sendo refeito com uma mudança (o popup "o que mudar" aberto). */
  readonly redoingEpisode = signal<NovelaEpisode | null>(null);
  /** O gerador do botão tocado (fal.ai ou Higgsfield): vale para o popup e a confirmação que ele abre. */
  readonly generator = signal<VideoProvider>('fal');
  /** A qualidade do botão tocado: final ou rascunho em 480p (só para quem paga pelo saldo). */
  readonly quality = signal<VideoQuality>('final');
  /**
   * O gerador principal: quem paga pelo saldo usa o Higgsfield quando ele está à venda (mesmo Seedance, metade do
   * custo); os outros, o fal.ai (o Higgsfield aparece como segundo botão para as contas da casa).
   */
  readonly mainGenerator = (s: NovelaScript): VideoProvider =>
    s.videoCredit === 'wallet' && s.higgsfield && (s.higgsfieldCentsPerSecond ?? 0) > 0 ? 'higgsfield' : 'fal';
  /** O rascunho em 480p aparece para quem paga pelo saldo, quando o gerador principal tem preço de rascunho. */
  readonly draftOn = (s: NovelaScript): boolean =>
    s.videoCredit === 'wallet' && draftCents(s, this.mainGenerator(s)) > 0;
  readonly planOf = episodePlan;
  /** Os quadros do episódio inteiro sendo feitos, um por vez. */
  readonly progress = signal<{ episodeId: string; done: number; total: number } | null>(null);
  episodes = 0;
  /** null = o livro inteiro; senão, o id do capítulo. */
  source: string | null = null;
  filmTitle = '';
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    queueMicrotask(() => this.folds.set(this.readFolds()));
    queueMicrotask(() => void this.load());
    queueMicrotask(() => void this.loadChapters());
    queueMicrotask(() => void this.loadWorld());
    inject(DestroyRef).onDestroy(() => this.stopPolling());
  }

  async load(): Promise<void> {
    try {
      const script = await firstValueFrom(this.api.script(this.bookId()));
      this.script.set(script);
      this.schedulePoll();
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaScript.naoFoiPossivelAbrir')));
    }
  }

  private async loadWorld(): Promise<void> {
    if (this.mode() !== 'script') {
      return;
    }
    try {
      this.world.set(await firstValueFrom(this.api.world(this.bookId())));
    } catch {
      // sem a lista, a cena só não mostra os cenários para marcar
    }
  }

  readonly maxScreenplay = MAX_SCREENPLAY;
  readonly secondsOptions = SCENE_SECONDS;
  /** O que o autor está escrevendo no roteiro de cada episódio, antes de salvar. */
  readonly screenplayDrafts = signal<Record<string, string>>({});

  screenplayOf(episode: NovelaEpisode): string {
    return this.screenplayDrafts()[episode.id] ?? episode.screenplay ?? '';
  }

  screenplayDirty(episode: NovelaEpisode): boolean {
    return screenplayChanged(this.screenplayDrafts()[episode.id], episode.screenplay);
  }

  setScreenplay(episodeId: string, text: string): void {
    this.screenplayDrafts.update((d) => ({ ...d, [episodeId]: text }));
  }

  private dropScreenplayDraft(episodeId: string): void {
    this.screenplayDrafts.update((d) => {
      const { [episodeId]: _, ...rest } = d;
      return rest;
    });
  }

  async saveScreenplay(episode: NovelaEpisode): Promise<void> {
    const text = this.screenplayOf(episode);
    await this.run('screenplay:' + episode.id, async () => {
      this.script.set(await firstValueFrom(this.api.editScreenplay(this.bookId(), episode.id, text)));
      this.dropScreenplayDraft(episode.id);
    });
  }

  /** Gera as cenas a partir do roteiro; se já há cenas, confirma antes (elas são trocadas). */
  askWriteScenes(episode: NovelaEpisode): void {
    if (!episode.scenes.length) {
      void this.writeScenes(episode);
      return;
    }
    this.confirm.confirm({
      header: translate('ai.novelaScreenplay.refazerTitulo'),
      message: translate('ai.novelaScreenplay.refazerMensagem'),
      acceptLabel: translate('ai.novelaScreenplay.refazer'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.writeScenes(episode),
    });
  }

  async writeScenes(episode: NovelaEpisode): Promise<void> {
    await this.run('scenes:' + episode.id, async () => {
      this.script.set(await firstValueFrom(this.api.writeScenes(this.bookId(), episode.id)));
      this.saveFolds({ ...this.folds(), ['scenes:' + episode.id]: true });
    });
  }

  /** A lista de cenas do episódio: fechada quando há roteiro (ele vem primeiro), aberta no episódio feito à mão. */
  scenesOpen(episode: NovelaEpisode): boolean {
    return this.folds()['scenes:' + episode.id] ?? !episode.screenplay;
  }

  toggleScenes(episode: NovelaEpisode): void {
    this.saveFolds({ ...this.folds(), ['scenes:' + episode.id]: !this.scenesOpen(episode) });
  }

  secondsOfEpisode(episode: NovelaEpisode): number {
    return totalSeconds(episode.scenes, this.script()?.sceneSeconds ?? 5);
  }

  sceneSeconds(scene: NovelaScene): number {
    return secondsOf(scene, this.script()?.sceneSeconds ?? 5);
  }

  readonly shots = CAMERA_SHOTS;
  readonly moves = CAMERA_MOVES;

  shotKey(shot: CameraShot) {
    return `ai.novelaDirection.shot.${shot}` as const;
  }

  moveKey(move: CameraMove) {
    return `ai.novelaDirection.move.${move}` as const;
  }

  /** Muda a direção da cena (plano, câmera ou luz); o resto fica como está. */
  async direct(scene: NovelaScene,
               change: DirectionChange): Promise<void> {
    const d = directionOf(scene, change);
    await this.run(scene.id + ':direction', async () =>
      this.replace(await firstValueFrom(this.api.sceneDirection(this.bookId(), scene.id, d.cameraShot, d.cameraMove,
        d.lighting, d.seconds))));
  }

  /** Liga ou desliga um cenário ou objeto na cena (um cenário e até dois objetos). */
  async toggleSceneWorld(scene: NovelaScene, id: string): Promise<void> {
    const ids = toggleWorld(scene.worldIds, id, this.world());
    await this.run(scene.id + ':world', async () =>
      this.replace(await firstValueFrom(this.api.sceneWorld(this.bookId(), scene.id, ids))));
  }

  private async loadChapters(): Promise<void> {
    try {
      const book = await firstValueFrom(this.manuscripts.getBook(this.bookId()));
      this.chapters.set([...book.chapters].sort((a, b) => a.position - b.position));
    } catch {
      this.chapters.set([]); // sem a lista, fica só o livro inteiro
    }
  }

  opened(id: string, kind: 'episode' | 'scene'): boolean {
    return isOpen(this.folds(), id, kind);
  }

  toggle(id: string, kind: 'episode' | 'scene'): void {
    this.saveFolds({ ...this.folds(), [id]: !this.opened(id, kind) });
  }

  setAll(open: boolean): void {
    const next: Record<string, boolean> = {};
    for (const ep of this.script()?.episodes ?? []) {
      next[ep.id] = open;
      for (const sc of ep.scenes) next[sc.id] = open;
    }
    this.saveFolds(next);
  }

  private foldsKey(): string {
    return 'novela-folds:' + this.bookId();
  }

  private readFolds(): Record<string, boolean> {
    try {
      return JSON.parse(localStorage.getItem(this.foldsKey()) ?? '{}') as Record<string, boolean>;
    } catch {
      return {};
    }
  }

  private saveFolds(folds: Record<string, boolean>): void {
    this.folds.set(folds);
    try {
      localStorage.setItem(this.foldsKey(), JSON.stringify(folds));
    } catch {
      // sem armazenamento, vale só nesta visita
    }
  }

  async moveEpisode(episode: NovelaEpisode, position: number): Promise<void> {
    await this.run('move:' + episode.id, async () =>
      this.script.set(await firstValueFrom(this.api.moveEpisode(this.bookId(), episode.id, position))));
  }

  async moveScene(scene: NovelaScene, position: number): Promise<void> {
    await this.run('move:' + scene.id, async () =>
      this.script.set(await firstValueFrom(this.api.moveScene(this.bookId(), scene.id, position))));
  }

  askDeleteEpisode(episode: NovelaEpisode): void {
    const videos = episode.scenes.filter((s) => s.videoUrl).length;
    this.confirm.confirm({
      header: translate('ai.novelaScript.apagarOEpisodio2', { p0: episode.number }),
      message: translate('ai.novelaScript.asCenasDeleSaem', { p0: episode.scenes.length }) + (videos ? translate('ai.novelaScript.eOsVideosSao', { p0: videos }) : '')
        + translate('ai.novelaScript.osQuadrosFicamNa'),
      acceptLabel: translate('ai.novelaScript.apagar'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run('delete:' + episode.id, async () =>
        this.script.set(await firstValueFrom(this.api.deleteEpisode(this.bookId(), episode.id)))),
    });
  }

  askDeleteScene(scene: NovelaScene): void {
    this.confirm.confirm({
      header: translate('ai.novelaScript.apagarACena2', { p0: scene.position }),
      message: translate('ai.novelaScript.aCenaSaiDo') + (scene.videoUrl ? translate('ai.novelaScript.eOVideoDela') : '')
        + translate('ai.novelaScript.oQuadroFicaNa'),
      acceptLabel: translate('ai.novelaScript.apagar'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run('delete:' + scene.id, async () =>
        this.script.set(await firstValueFrom(this.api.deleteScene(this.bookId(), scene.id)))),
    });
  }

  sourceName(): string {
    const chapter = this.chapters().find((c) => c.id === this.source);
    return chapter ? translate('ai.novelaScript.capitulo2', { p0: chapter.position, p1: chapter.title }) : translate('ai.novelaScript.oLivroInteiro2');
  }

  async findMoments(): Promise<void> {
    await this.run('moments', async () => {
      this.script.set(await firstValueFrom(this.api.findMoments(this.bookId(), this.source)));
      this.pickedMoments.set([]);
    });
  }

  pickMoment(moment: NovelaMoment): void {
    this.pickedMoments.update((p) => p.includes(moment.id) ? p.filter((id) => id !== moment.id)
      : p.length >= MAX_MOMENTS_PICK ? p : [...p, moment.id]);
  }

  async writeFromMoments(): Promise<void> {
    // Na ordem do livro, não na dos cliques
    const order = (this.script()?.moments ?? []).map((m) => m.id);
    const ids = [...this.pickedMoments()].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    await this.run('script', async () => {
      this.script.set(await firstValueFrom(this.api.writeFromMoments(this.bookId(), ids)));
      this.pickedMoments.set([]);
      this.drafts.set({});
    });
  }

  referenceOf(scene: NovelaScene): FrameReference {
    return this.referenceChoice()[scene.id] ?? scene.frameReference ?? 'sheets';
  }

  setReference(scene: NovelaScene, reference: FrameReference): void {
    this.referenceChoice.update((c) => ({ ...c, [scene.id]: reference }));
  }

  /** Sem quadro, gera; com quadro, pergunta o que mudar. */
  askFrame(scene: NovelaScene): void {
    if (!scene.frameUrl) {
      void this.frame(scene, null);
      return;
    }
    this.redoing.set(scene);
  }

  redo(change: string | null): void {
    const scene = this.redoing();
    this.redoing.set(null);
    if (scene) {
      void this.frame(scene, change);
    }
  }

  redoVideo(change: string | null): void {
    const scene = this.redoingVideo();
    this.redoingVideo.set(null);
    if (scene) {
      // Vídeo pronto + o que mudar: ajusta o vídeo atual (vai como referência), como na imagem
      void this.video(scene, change, !!change && scene.videoState === 'ready');
    }
  }

  writeLabel(): string {
    if (this.source) {
      return this.script()?.episodes.some((e) => e.chapterId === this.source)
        ? translate('ai.novelaScript.reescreverEsteCapitulo') : translate('ai.novelaScript.escreverEsteCapituloCom');
    }
    return this.hasScript() ? translate('ai.novelaScript.reescreverRoteiro') : translate('ai.novelaScript.escreverRoteiroComIa');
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
    const chapter = this.source;
    const replaces = chapter ? !!this.script()?.episodes.some((e) => e.chapterId === chapter) : this.hasScript();
    if (!replaces) {
      void this.write();
      return;
    }
    this.confirm.confirm({
      header: chapter ? translate('ai.novelaScript.reescreverEsteCapitulo2') : translate('ai.novelaScript.reescreverORoteiro'),
      message: chapter
        ? translate('ai.novelaScript.osEpisodiosDesteCapitulo')
        : translate('ai.novelaScript.oRoteiroAtualE'),
      acceptLabel: translate('ai.novelaScript.reescrever'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.write(),
    });
  }

  private async write(): Promise<void> {
    await this.run('script', async () => {
      this.script.set(await firstValueFrom(this.api.writeScript(this.bookId(), this.episodes, this.source)));
      this.drafts.set({});
    });
  }

  draftOf(scene: NovelaScene): SceneDraft {
    return this.drafts()[scene.id]
      ?? { description: scene.description, characterIds: scene.characterIds, lines: linesOf(scene) };
  }

  private putDraft(scene: NovelaScene, draft: SceneDraft): void {
    this.drafts.update((d) => ({ ...d, [scene.id]: draft }));
  }

  setDraft(scene: NovelaScene, key: 'description', value: string): void {
    this.putDraft(scene, { ...this.draftOf(scene), [key]: value });
  }

  setLine(scene: NovelaScene, index: number, key: keyof SceneLine, value: string | null): void {
    const current = this.draftOf(scene);
    const lines = current.lines.map((l, i) => (i === index ? { ...l, [key]: value } : l));
    this.putDraft(scene, { ...current, lines });
  }

  addLine(scene: NovelaScene): void {
    const current = this.draftOf(scene);
    if (current.lines.length < MAX_LINES) {
      this.putDraft(scene, { ...current, lines: [...current.lines, { speakerId: null, text: '', voice: null }] });
    }
  }

  removeLine(scene: NovelaScene, index: number): void {
    const current = this.draftOf(scene);
    this.putDraft(scene, { ...current, lines: current.lines.filter((_, i) => i !== index) });
  }

  shiftLine(scene: NovelaScene, index: number, dir: -1 | 1): void {
    const current = this.draftOf(scene);
    this.putDraft(scene, { ...current, lines: moveLine(current.lines, index, dir) });
  }

  speakerName(speakerId: string | null): string {
    return speakerId ? (this.cast().find((m) => m.characterId === speakerId)?.name ?? translate('ai.novelaScript.personagem')) : translate('ai.novelaScript.narrador');
  }

  toggleWho(scene: NovelaScene, characterId: string): void {
    const current = this.draftOf(scene);
    const ids = current.characterIds.includes(characterId)
      ? current.characterIds.filter((id) => id !== characterId)
      : [...current.characterIds, characterId].slice(0, 4);
    // Quem fala precisa estar na cena: se saiu, as falas dele voltam para o narrador
    this.putDraft(scene, { ...current, characterIds: ids, lines: keepSpeakers(current.lines, ids) });
  }

  dirty(scene: NovelaScene): boolean {
    const draft = this.drafts()[scene.id];
    return !!draft && (draft.description !== scene.description
      || draft.characterIds.join() !== scene.characterIds.join() || !sameLines(draft.lines, linesOf(scene)));
  }

  setNewScene(episodeId: string, text: string): void {
    this.newScene.update((n) => ({ ...n, [episodeId]: text }));
  }

  async addScene(episode: NovelaEpisode): Promise<void> {
    const description = (this.newScene()[episode.id] ?? '').trim();
    await this.run('scene:' + episode.id, async () => {
      const script = await firstValueFrom(this.api.addScene(this.bookId(), episode.id,
        { description, characterIds: [], lines: [] }));
      this.script.set(script);
      this.setNewScene(episode.id, '');
      // A cena nova abre para escrever as falas
      const created = script.episodes.find((e) => e.id === episode.id)?.scenes.at(-1);
      if (created) {
        this.saveFolds({ ...this.folds(), [created.id]: true });
      }
    });
  }

  async addEpisode(): Promise<void> {
    await this.run('episode', async () => {
      this.script.set(await firstValueFrom(this.api.addEpisode(this.bookId(), this.newEpisode.trim())));
      this.newEpisode = '';
    });
  }

  askDeleteScript(): void {
    this.confirm.confirm({
      header: translate('ai.novelaScript.excluirORoteiroInteiro'),
      message: translate('ai.novelaScript.todosOsEpisodiosE'),
      acceptLabel: translate('ai.novelaScript.excluirTudo'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run('script:delete', async () => {
        this.script.set(await firstValueFrom(this.api.deleteScript(this.bookId())));
        this.drafts.set({});
      }),
    });
  }

  askClearMoments(): void {
    this.confirm.confirm({
      header: translate('ai.novelaScript.limparOsMomentosSugeridos'),
      message: translate('ai.novelaScript.aListaDeMomentos'),
      acceptLabel: translate('ai.novelaScript.limpar'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run('moments:clear', async () => {
        this.script.set(await firstValueFrom(this.api.clearMoments(this.bookId())));
        this.pickedMoments.set([]);
      }),
    });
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

  async frame(scene: NovelaScene, change: string | null): Promise<void> {
    await this.run(scene.id + ':frame', async () => this.replace(
      await firstValueFrom(this.api.frame(this.bookId(), scene.id, this.referenceOf(scene), change || null))));
  }

  async approve(scene: NovelaScene, approved: boolean): Promise<void> {
    await this.run(scene.id + ':approve',
      async () => this.replace(await firstValueFrom(this.api.approveFrame(this.bookId(), scene.id, approved))));
  }

  /** O primeiro vídeo confirma o custo; refazer pergunta o que mudar. */
  askVideo(scene: NovelaScene, provider: VideoProvider = 'fal', quality: VideoQuality = 'final'): void {
    this.generator.set(provider);
    this.quality.set(quality);
    if (scene.videoState === 'ready' || scene.videoState === 'failed' || scene.videoState === 'moderated') {
      this.redoingVideo.set(scene);
      return;
    }
    this.confirm.confirm({
      header: translate('ai.novelaScript.gerarOVideoDesta') + this.generatorSuffix(),
      message: translate('ai.novelaScript.oQuadroAprovadoVira') + this.sceneWalletNote(scene),
      acceptLabel: translate('ai.novelaScript.gerarVideo2'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.video(scene, null),
    });
  }

  private async video(scene: NovelaScene, change: string | null, edit = false): Promise<void> {
    await this.run(scene.id + ':video', async () => {
      this.replace(await firstValueFrom(this.api.video(this.bookId(), scene.id, change, edit, this.generator(), this.quality())));
      this.schedulePoll();
    });
  }

  /** Os quadros que faltam no episódio, um por vez (cada um conta como 1 ilustração); para no primeiro erro. */
  async framesOf(episode: NovelaEpisode): Promise<void> {
    const todo = episodePlan(episode).noFrame;
    await this.run('frames:' + episode.id, async () => {
      try {
        for (const [i, scene] of todo.entries()) {
          this.progress.set({ episodeId: episode.id, done: i, total: todo.length });
          this.replace(await firstValueFrom(this.api.frame(this.bookId(), scene.id, this.referenceOf(scene), null)));
        }
      } finally {
        this.progress.set(null);
      }
    });
  }

  askApproveAll(episode: NovelaEpisode): void {
    const todo = episodePlan(episode).unapproved;
    this.confirm.confirm({
      header: translate('ai.novelaScript.aprovarTodosConfira', { p0: todo.length }),
      message: translate('ai.novelaScript.aprovarTodosMensagem'),
      acceptLabel: translate('ai.novelaScript.aprovarTodos'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run('approve:' + episode.id, async () => {
        for (const scene of todo) {
          this.replace(await firstValueFrom(this.api.approveFrame(this.bookId(), scene.id, true)));
        }
      }),
    });
  }

  /** Confirma o custo do episódio inteiro (cenas, segundos e US$) antes de pedir. */
  askEpisodeVideos(episode: NovelaEpisode, provider: VideoProvider = 'fal', quality: VideoQuality = 'final'): void {
    const script = this.script();
    const scenes = episodePlan(episode).toVideo.length;
    if (!script || !scenes) {
      return;
    }
    this.generator.set(provider);
    this.quality.set(quality);
    const total = totalSeconds(episodePlan(episode).toVideo, script.sceneSeconds);
    const cost = episodeCost(1, total, this.usdPerSecond(script));
    this.confirm.confirm({
      header: translate('ai.novelaScript.gerarOsVideosDoEpisodio', { p0: episode.number }) + this.generatorSuffix(),
      message: translate('ai.novelaScript.custoEpisodio', {
        p0: scenes, p1: script.sceneSeconds, p2: total,
        p3: this.priceText(script, total, cost, false),
        p4: this.ownAccountNote(script),
      }),
      acceptLabel: translate('ai.novelaScript.gerarVideos', { p0: scenes }),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.episodeVideos(episode, scenes),
    });
  }

  /** Refazer o episódio com uma mudança: confirma o custo de todas as cenas e ajusta o vídeo de cada uma. */
  /** Abre o "o que mudar" do episódio inteiro no gerador do botão tocado. */
  openRedoEpisode(episode: NovelaEpisode, provider: VideoProvider): void {
    this.generator.set(provider);
    this.quality.set('final');
    this.redoingEpisode.set(episode);
  }

  /** O preço por segundo do gerador escolhido. */
  private usdPerSecond(script: NovelaScript): number {
    return this.generator() === 'higgsfield' ? script.higgsfieldUsdPerSecond : script.videoUsdPerSecond;
  }

  /** "Cobrados na sua conta da fal.ai" só vale para a chave do autor no fal.ai; com o saldo, mostra o saldo. */
  private ownAccountNote(script: NovelaScript): string {
    if (script.videoCredit === 'wallet') {
      return translate('ai.novelaScript.doSeuSaldo', { p0: brl(script.walletBalanceCents ?? 0) });
    }
    return this.generator() === 'fal' && script.videoCredit === 'own' ? translate('ai.novelaScript.custoNaSuaConta') : '';
  }

  readonly money = brl;

  /** O preço do segundo no saldo, do gerador escolhido (centavos). */
  private centsPerSecond(script: NovelaScript): number {
    if (this.quality() === 'draft') {
      return draftCents(script, this.generator());
    }
    return (this.generator() === 'higgsfield' ? script.higgsfieldCentsPerSecond : script.videoCentsPerSecond) ?? 0;
  }

  /** O custo para mostrar: em reais, do saldo (o ajuste conta em dobro), ou o custo do gerador em dólar. */
  private priceText(script: NovelaScript, seconds: number, usd: number, edit: boolean): string {
    if (script.videoCredit === 'wallet') {
      return brl(walletCost(this.centsPerSecond(script), seconds, edit));
    }
    return 'US$ ' + usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /** Na confirmação do vídeo de uma cena com o saldo: quanto custa e quanto há. */
  private sceneWalletNote(scene: NovelaScene): string {
    const script = this.script();
    if (!script || script.videoCredit !== 'wallet') {
      return '';
    }
    const seconds = scene.seconds ?? script.sceneSeconds;
    return translate('ai.novelaScript.custoCenaSaldo', {
      p0: brl(walletCost(this.centsPerSecond(script), seconds, false)), p1: brl(script.walletBalanceCents ?? 0),
    });
  }

  generatorSuffix(): string {
    const draft = this.quality() === 'draft' ? ' · ' + translate('ai.novelaScript.rascunho480') : '';
    return (this.generator() === 'higgsfield' && this.script()?.videoCredit !== 'wallet' ? ' · Higgsfield' : '') + draft;
  }

  askRedoEpisode(change: string): void {
    const episode = this.redoingEpisode();
    this.redoingEpisode.set(null);
    const script = this.script();
    const scenes = episode?.scenes.length ?? 0;
    if (!episode || !script || !scenes) {
      return;
    }
    const total = totalSeconds(episode.scenes, script.sceneSeconds);
    const cost = episodeCost(1, total, this.usdPerSecond(script));
    this.confirm.confirm({
      header: translate('ai.novelaScript.refazerOEpisodio', { p0: episode.number }) + this.generatorSuffix(),
      message: translate('ai.novelaScript.custoRefazerEpisodio', {
        p0: scenes, p1: script.sceneSeconds, p2: total,
        p3: this.priceText(script, total, cost, true),
        p4: this.ownAccountNote(script),
      }),
      acceptLabel: translate('ai.novelaScript.refazerVideos', { p0: scenes }),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.episodeVideos(episode, scenes, change),
    });
  }

  private async episodeVideos(episode: NovelaEpisode, scenes: number, change: string | null = null): Promise<void> {
    await this.run('videos:' + episode.id, async () => {
      try {
        this.script.set(await firstValueFrom(
          this.api.episodeVideo(this.bookId(), episode.id, scenes, change, this.generator(), this.quality())));
      } finally {
        // Mesmo se parou no meio, as cenas já pedidas aparecem na fila
        await this.refresh();
      }
    });
  }

  async cancelEpisodeFilm(episode: NovelaEpisode): Promise<void> {
    await this.run('film-cancel:' + episode.id, async () =>
      this.script.set(await firstValueFrom(this.api.cancelEpisodeFilm(this.bookId(), episode.id))));
  }

  /** Lê o roteiro de novo sem apagar o erro da tela; volta a consultar se tiver vídeo na fila. */
  private async refresh(): Promise<void> {
    try {
      this.script.set(await firstValueFrom(this.api.script(this.bookId())));
    } catch {
      // fica o que já está na tela
    }
    this.schedulePoll();
  }

  pick(scene: NovelaScene): void {
    this.picked.update((p) => togglePick(p, scene.id));
  }

  seconds(script: NovelaScript): number {
    const byId = new Map(script.episodes.flatMap((e) => e.scenes).map((s) => [s.id, s] as const));
    const picked = this.picked().map((id) => byId.get(id)).filter((s): s is NovelaScene => !!s);
    return picked.length === this.picked().length ? totalSeconds(picked, script.sceneSeconds)
      : filmSeconds(this.picked(), script.sceneSeconds);
  }

  totalOf(scenes: NovelaScene[]): number {
    return totalSeconds(scenes, this.script()?.sceneSeconds ?? 5);
  }

  async createFilm(): Promise<void> {
    await this.run('film', async () => {
      const film = await firstValueFrom(this.api.createFilm(this.bookId(), this.filmTitle.trim(), this.picked()));
      this.script.update((s) => s ? { ...s, films: [film, ...(s.films ?? [])] } : s);
      this.picked.set([]);
      this.filmTitle = '';
      this.schedulePoll();
    });
  }

  fileName(film: NovelaFilm): string {
    const base = film.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-')
      .replace(/^-+|-+$/g, '').toLowerCase();
    return (base || 'filme') + '.mp4';
  }

  askDeleteFilm(film: NovelaFilm): void {
    this.confirm.confirm({
      header: translate('ai.novelaScript.apagarOFilme'),
      message: translate('ai.novelaScript.oArquivoDoFilme'),
      acceptLabel: translate('ai.novelaScript.apagar'),
      rejectLabel: translate('ai.novelaScript.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run('film:' + film.id, async () => {
        await firstValueFrom(this.api.deleteFilm(this.bookId(), film.id));
        this.script.update((s) => s ? { ...s, films: s.films.filter((f) => f.id !== film.id) } : s);
      }),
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
      this.error.set(problemMessage(error, translate('ai.novelaScript.naoFoiPossivelConcluir')));
    } finally {
      this.busy.set(null);
    }
  }
}
