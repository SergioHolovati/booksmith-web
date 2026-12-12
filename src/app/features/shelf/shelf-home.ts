import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { BrowseFilter, Rating, ShelfApi, ShelfFandom, WorkCard, WorkStatus } from '../../core/api/shelf.api';
import { LITERARY_GENRES, genreLabel } from '../../shared/literary-genres';
import { AuthService } from '../../core/auth/auth.service';
import { ShelfHeaderComponent } from './shelf-header';
import { RATINGS, RATING_LABEL, STATUS_LABEL } from './shelf-labels';
import { WorkCardsComponent } from './work-cards';
import { translate } from '../../core/i18n/i18n';
import { TranslationKey } from '../../core/i18n/types';
import { TPipe } from '../../core/i18n/t.pipe';

type Kind = 'all' | 'original' | 'fanfic';
type Sort = 'recent' | 'popular' | 'read' | 'liked' | 'new';

/** Rankings: a lista sai numerada (1º, 2º…). */
export const RANKED_SORTS: readonly Sort[] = ['popular', 'read', 'liked'];

const SORT_TITLE: Record<Sort, TranslationKey> = {
  recent: 'shelf.shelfHome.atualizadasRecentemente',
  popular: 'shelf.shelfHome.emAltaNestaSemana',
  read: 'shelf.shelfHome.maisLidosDoMes',
  liked: 'shelf.shelfHome.maisCurtidosDoMes',
  new: 'shelf.shelfHome.estreiasNaEstante',
};

const HIDDEN_TAGS_KEY = 'booksmith.shelf.hiddenTags';

export interface BrowseChoices {
  query: string;
  kind: Kind;
  maxRating: Rating | null;
  status: WorkStatus | null;
  tag?: string | null;
  hiddenTags?: string[];
  sort?: Sort;
  fandom?: string | null;
  literaryGenre?: string | null;
}

/** Os filtros escolhidos viram os parâmetros da busca. */
export function toFilter(c: BrowseChoices): BrowseFilter {
  return {
    q: c.query.trim() || undefined,
    fanfic: c.kind === 'all' ? undefined : c.kind === 'fanfic',
    maxRating: c.maxRating ?? undefined,
    status: c.status ?? undefined,
    tag: c.tag || undefined,
    excludeTags: c.hiddenTags?.length ? c.hiddenTags : undefined,
    sort: c.sort && c.sort !== 'recent' ? c.sort : undefined,
    fandom: c.fandom?.trim() || undefined,
    literaryGenre: c.literaryGenre || undefined,
  };
}

/** "Spoiler, morte  ,#incesto" → ["spoiler", "morte", "incesto"]. */
export function parseHiddenTags(text: string): string[] {
  return [...new Set(text.split(',').map((t) => t.trim().replace(/^#/, '').trim().toLowerCase()).filter(Boolean))].slice(0, 20);
}

/**
 * Vitrine da Estante (`/estante`): obras publicadas, recentes ou em alta, com busca, filtros, tag (`?tag=`) e tags
 * escondidas (lembradas no aparelho). Abre sem login. Com login, mostra antes as novidades de quem a pessoa segue.
 */
@Component({
  selector: 'app-shelf-home',
  imports: [TPipe, FormsModule, InputTextModule, ProgressSpinnerModule, ShelfHeaderComponent, WorkCardsComponent],
  template: `
    <app-shelf-header />
    <main class="shelf">
      <h1 class="title">{{ 'shelf.shelfHome.estante' | t }}</h1>
      <p class="muted lead">{{ 'shelf.shelfHome.historiasDeQuemEscreve' | t }}</p>

      <form class="search" role="search" (ngSubmit)="load()">
        <input pInputText type="search" name="q" [(ngModel)]="query" [placeholder]="'shelf.shelfHome.tituloSinopseOuFandom' | t"
          [attr.aria-label]="'shelf.shelfHome.buscarNaEstante' | t" data-shelf-search />
      </form>

      <div class="filters">
        <div class="chips scroll" role="group" [attr.aria-label]="'shelf.shelfHome.ordem' | t">
          @for (s of sorts; track s.value) {
            <button type="button" class="chip" [class.on]="sort() === s.value" [attr.aria-pressed]="sort() === s.value"
              (click)="setSort(s.value)" [attr.data-sort]="s.value">
              @if (s.icon) { <i class="pi" [class]="s.icon" aria-hidden="true"></i> }
              {{ s.label | t }}</button>
          }
        </div>
        @if (activeTag(); as t) {
          <div class="chips">
            <button type="button" class="chip on" (click)="clearTag()" [attr.aria-label]="('shelf.shelfHome.tirarOFiltroDa' | t) + t"
              data-active-tag>#{{ t }} <i class="pi pi-times" aria-hidden="true"></i></button>
          </div>
        }
        @if (activeFandom(); as f) {
          <div class="chips">
            <button type="button" class="chip on" (click)="setFandom(null)"
              [attr.aria-label]="'books.literaryGenres.tirarFiltro' | t: { p0: f }" data-active-fandom>
              {{ f }} <i class="pi pi-times" aria-hidden="true"></i></button>
          </div>
        }
        <div class="chips scroll" role="group" [attr.aria-label]="'books.literaryGenres.genero' | t" data-genre-filter>
          @for (g of literaryGenres; track g) {
            <button type="button" class="chip" [class.on]="literaryGenre() === g" [attr.aria-pressed]="literaryGenre() === g"
              (click)="setGenre(g)" [attr.data-genre]="g">{{ genreLabel(g) }}</button>
          }
        </div>
        @if (kind() === 'fanfic' && fandoms().length > 0 && !activeFandom()) {
          <div class="chips scroll" role="group" [attr.aria-label]="'books.literaryGenres.fandomsNaEstante' | t" data-fandom-filter>
            @for (f of fandoms(); track f.name) {
              <button type="button" class="chip" (click)="setFandom(f.name)" [attr.data-fandom]="f.name">{{ f.name }}
                <span class="muted">· {{ f.works }}</span></button>
            }
          </div>
        }
        <div class="chips" role="group" [attr.aria-label]="'shelf.shelfHome.tipo' | t">
          @for (k of kinds; track k.value) {
            <button type="button" class="chip" [class.on]="kind() === k.value" [attr.aria-pressed]="kind() === k.value"
              (click)="setKind(k.value)" [attr.data-kind]="k.value">{{ k.label }}</button>
          }
        </div>
        <div class="chips" role="group" [attr.aria-label]="'shelf.shelfHome.classificacao' | t">
          @for (r of ratings; track r) {
            <button type="button" class="chip" [class.on]="maxRating() === r" [attr.aria-pressed]="maxRating() === r"
              (click)="setRating(r)" [attr.data-max-rating]="r">{{ 'shelf.shelfHome.ate' | t: { p0: ratingLabel[r] } }}</button>
          }
        </div>
        <div class="chips" role="group" [attr.aria-label]="'shelf.shelfHome.situacao' | t">
          @for (s of statuses; track s) {
            <button type="button" class="chip" [class.on]="status() === s" [attr.aria-pressed]="status() === s"
              (click)="setStatus(s)" [attr.data-status]="s">{{ statusLabel[s] }}</button>
          }
        </div>
        <details class="hide-tags" [open]="hiddenTags().length > 0">
          <summary class="small">{{ 'shelf.shelfHome.esconderObrasComEstas' | t }}
            @if (hiddenTags().length > 0) { ({{ hiddenTags().length }}) }</summary>
          <form (ngSubmit)="saveHidden()" class="hide-form">
            <input pInputText name="hidden" [(ngModel)]="hiddenText" [placeholder]="'shelf.shelfHome.exSpoilerMorteDe' | t"
              [attr.aria-label]="'shelf.shelfHome.tagsParaEsconderSeparadas' | t" data-hidden-tags />
            <button type="submit" class="chip">{{ 'shelf.shelfHome.aplicar' | t }}</button>
          </form>
        </details>
      </div>

      @if (following().length > 0 && !activeTag() && !activeFandom() && !literaryGenre()) {
        <section class="block" data-shelf-following>
          <h2>{{ 'shelf.shelfHome.deQuemVoceSegue' | t }}</h2>
          <app-work-cards [works]="following()" />
        </section>
      }

      <section class="block">
        <h2>{{ sortTitle() | t }}</h2>
        @if (error(); as text) {
          <p class="muted">{{ text }}</p>
        } @else if (loading() && works().length === 0) {
          <div class="center"><p-progress-spinner strokeWidth="4" /></div>
        } @else if (works().length === 0) {
          <p class="muted empty" data-shelf-empty>{{ (ranked() ? 'shelf.shelfHome.rankingVazio' : 'shelf.shelfHome.nenhumaObraEncontradaCom') | t }}</p>
        } @else {
          <app-work-cards [works]="works()" [ranked]="ranked()" data-shelf-works />
        }
      </section>
    </main>
  `,
  styleUrl: './shelf.scss',
  styles: `
    .title { margin: 1rem 0 .2rem; font-size: 1.6rem; }
    .lead { margin: 0 0 .8rem; }
    .search input { width: 100%; }
    .filters { display: flex; flex-direction: column; gap: .5rem; margin: .7rem 0 1rem; }
    .block { margin-bottom: 1.4rem; }
    h2 { font-size: 1rem; color: var(--bs-text-soft); margin: 0 0 .6rem; }
    .hide-tags summary { min-height: var(--bs-touch); display: flex; align-items: center; cursor: pointer;
      color: var(--bs-text-soft); }
    .hide-form { display: flex; gap: .4rem; }
    .hide-form input { flex: 1; min-width: 0; }
  `,
})
export class ShelfHomeComponent {
  private readonly api = inject(ShelfApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** ?tag= (vem da tag tocada na ficha de uma obra). */
  readonly tag = input<string>('');
  /** ?fandom= e ?genero= (vêm do fandom ou do gênero tocado na ficha de uma obra). */
  readonly fandom = input<string>('');
  readonly genero = input<string>('');
  readonly literaryGenres = LITERARY_GENRES;
  readonly genreLabel = genreLabel;

  readonly kinds: { value: Kind; label: string }[] = [
    { value: 'all', label: translate('shelf.shelfHome.tudo') },
    { value: 'original', label: translate('shelf.shelfHome.originais') },
    { value: 'fanfic', label: translate('shelf.shelfHome.fanfics') },
  ];
  readonly sorts: { value: Sort; label: TranslationKey; icon?: string }[] = [
    { value: 'recent', label: 'shelf.shelfHome.recentes' },
    { value: 'popular', label: 'shelf.shelfHome.emAlta', icon: 'pi-bolt' },
    { value: 'read', label: 'shelf.shelfHome.maisLidos', icon: 'pi-eye' },
    { value: 'liked', label: 'shelf.shelfHome.maisCurtidos', icon: 'pi-heart' },
    { value: 'new', label: 'shelf.shelfHome.estreias', icon: 'pi-sparkles' },
  ];
  readonly ratings = RATINGS.filter((r) => r !== '18');
  readonly statuses: WorkStatus[] = ['complete', 'ongoing'];
  readonly ratingLabel = RATING_LABEL;
  readonly statusLabel = STATUS_LABEL;

  query = '';
  hiddenText = '';
  readonly kind = signal<Kind>('all');
  readonly maxRating = signal<Rating | null>(null);
  readonly status = signal<WorkStatus | null>(null);
  readonly sort = signal<Sort>('recent');
  readonly ranked = computed(() => RANKED_SORTS.includes(this.sort()));
  readonly sortTitle = computed(() => SORT_TITLE[this.sort()]);
  readonly activeTag = signal<string | null>(null);
  readonly activeFandom = signal<string | null>(null);
  readonly literaryGenre = signal<string | null>(null);
  readonly fandoms = signal<ShelfFandom[]>([]);
  readonly hiddenTags = signal<string[]>([]);
  readonly works = signal<WorkCard[]>([]);
  readonly following = signal<WorkCard[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    inject(Title).setTitle(translate('shelf.shelfHome.estanteBooksmith'));
    try {
      this.hiddenTags.set(parseHiddenTags(localStorage.getItem(HIDDEN_TAGS_KEY) ?? ''));
      this.hiddenText = this.hiddenTags().join(', ');
    } catch {
      // Sem armazenamento: nada escondido
    }
    effect(() => {
      this.activeTag.set(this.tag() || null);
      this.activeFandom.set(this.fandom().trim() || null);
      this.literaryGenre.set(this.genero() || null);
      // Veio de um fandom: mostra só fanfics
      if (this.fandom().trim()) {
        this.kind.set('fanfic');
      }
      queueMicrotask(() => void this.load());
    });
    queueMicrotask(() => {
      if (this.auth.isAuthenticated()) {
        void firstValueFrom(this.api.following()).then((w) => this.following.set(w.slice(0, 4))).catch(() => undefined);
      }
    });
  }

  setSort(sort: Sort): void {
    this.sort.set(sort);
    void this.load();
  }

  setKind(kind: Kind): void {
    this.kind.set(kind);
    if (kind === 'fanfic' && this.fandoms().length === 0) {
      void firstValueFrom(this.api.fandoms()).then((f) => this.fandoms.set(f)).catch(() => undefined);
    }
    if (kind !== 'fanfic') {
      this.activeFandom.set(null);
    }
    void this.load();
  }

  setGenre(genre: string): void {
    this.literaryGenre.set(this.literaryGenre() === genre ? null : genre);
    void this.load();
  }

  setFandom(fandom: string | null): void {
    this.activeFandom.set(fandom);
    if (fandom) {
      this.kind.set('fanfic');
    }
    void this.load();
  }

  setRating(rating: Rating): void {
    this.maxRating.set(this.maxRating() === rating ? null : rating);
    void this.load();
  }

  setStatus(status: WorkStatus): void {
    this.status.set(this.status() === status ? null : status);
    void this.load();
  }

  clearTag(): void {
    void this.router.navigate(['/estante']);
  }

  saveHidden(): void {
    const tags = parseHiddenTags(this.hiddenText);
    this.hiddenTags.set(tags);
    this.hiddenText = tags.join(', ');
    try {
      localStorage.setItem(HIDDEN_TAGS_KEY, tags.join(','));
    } catch {
      // Vale só nesta visita
    }
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.works.set(await firstValueFrom(this.api.browse(toFilter({
        query: this.query, kind: this.kind(), maxRating: this.maxRating(), status: this.status(),
        tag: this.activeTag(), hiddenTags: this.hiddenTags(), sort: this.sort(),
        fandom: this.activeFandom(), literaryGenre: this.literaryGenre(),
      }))));
    } catch (error) {
      this.error.set(problemMessage(error, translate('shelf.shelfHome.naoFoiPossivelAbrir')));
    } finally {
      this.loading.set(false);
    }
  }
}
