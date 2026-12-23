import { Component, computed, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ChapterStat, ShelfApi, WorkStats } from '../../core/api/shelf.api';
import { appLocale } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { formatCount } from '../../core/util/word-count';

/** Dias no gráfico. */
export const STATS_DAYS = 30;

/** "2026-12-23" no fuso de quem usa. */
function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Os últimos {@code count} dias, do mais antigo para hoje, com zero nos dias sem leitura. */
export function fillDays(days: { day: string; readers: number }[], today: Date, count = STATS_DAYS): { day: string; readers: number }[] {
  const byDay = new Map(days.map((d) => [d.day, d.readers]));
  const out: { day: string; readers: number }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const day = isoDay(date);
    out.push({ day, readers: byDay.get(day) ?? 0 });
  }
  return out;
}

/**
 * A maior queda entre um capítulo e o seguinte, para o aviso ao autor. Usa "chegaram até aqui" quando há leitores
 * com conta suficientes; senão, as aberturas. Só aponta queda de 30% ou mais, partindo de pelo menos 5 pessoas.
 */
export function biggestDrop(chapters: ChapterStat[]): { from: number; to: number } | null {
  const byAccount = (chapters[0]?.reached ?? 0) >= 5;
  const value = (c: ChapterStat) => (byAccount ? c.reached : c.readers);
  let best: { from: number; to: number; ratio: number } | null = null;
  for (let i = 0; i + 1 < chapters.length; i++) {
    const before = value(chapters[i]);
    const after = value(chapters[i + 1]);
    if (before < 5) {
      continue;
    }
    const ratio = (before - after) / before;
    if (ratio >= 0.3 && (!best || ratio > best.ratio)) {
      best = { from: chapters[i].number, to: chapters[i + 1].number, ratio };
    }
  }
  return best ? { from: best.from, to: best.to } : null;
}

const DAY_LABEL = new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * Leituras da obra na Estante, para o autor: os totais, os últimos 30 dias e, por capítulo, quantos abriram, quantos
 * chegaram até ali, onde pararam, curtidas e comentários. Some se o livro não está publicado ou se a API falha.
 */
@Component({
  selector: 'app-work-stats',
  imports: [TPipe],
  template: `
    @if (stats(); as s) {
      <section class="stats" aria-labelledby="stats-title" data-work-stats>
        <h2 id="stats-title">{{ 'shelf.stats.titulo' | t }}</h2>
        <p class="small muted">{{ 'shelf.stats.explica' | t }}</p>

        <div class="tiles">
          <div class="glass-card tile"><strong data-stats-readers>{{ format(s.readers) }}</strong><span>{{ 'shelf.stats.leituras' | t }}</span></div>
          <div class="glass-card tile"><strong>{{ format(s.readers7d) }}</strong><span>{{ 'shelf.stats.nos7Dias' | t }}</span></div>
          <div class="glass-card tile"><strong>{{ format(s.library) }}</strong><span>{{ 'shelf.stats.naBiblioteca' | t }}</span></div>
          <div class="glass-card tile"><strong>{{ format(s.followers) }}</strong><span>{{ 'shelf.stats.seguidores' | t }}</span></div>
        </div>

        @if (s.readers === 0) {
          <p class="small muted" data-stats-empty>{{ 'shelf.stats.nenhumaLeitura' | t }}</p>
        } @else {
          <h3>{{ 'shelf.stats.ultimos30' | t }}</h3>
          <div class="chart" role="group" [attr.aria-label]="'shelf.stats.ultimos30' | t">
            @for (d of days(); track d.day; let i = $index) {
              <button type="button" class="bar-slot" [class.on]="selected() === i" (click)="selected.set(i)"
                [attr.aria-label]="'shelf.stats.diaLeituras' | t: { day: dayLabel(d.day), count: format(d.readers) }">
                <span class="bar" [style.height.%]="height(d.readers)"></span>
              </button>
            }
          </div>
          <p class="small caption" aria-live="polite">
            @if (selectedDay(); as d) { {{ 'shelf.stats.diaLeituras' | t: { day: dayLabel(d.day), count: format(d.readers) } }} }
          </p>

          @if (drop(); as d) {
            <p class="small drop" data-stats-drop>{{ 'shelf.stats.maiorQueda' | t: { from: d.from, to: d.to } }}</p>
          }

          <ol class="chapters">
            @for (c of s.chapters; track c.sourceChapterId) {
              <li class="glass-card chapter" [attr.data-stats-chapter]="c.number">
                <div class="chapter-head">
                  <span class="chapter-title">{{ 'shelf.stats.capitulo' | t }} {{ c.number }} · {{ c.title }}</span>
                  <strong>{{ format(c.readers) }}</strong>
                </div>
                <span class="meter" aria-hidden="true"><span [style.width.%]="share(c)"></span></span>
                <span class="small muted numbers">
                  {{ 'shelf.stats.abriram' | t }} {{ format(c.readers) }}
                  · {{ 'shelf.stats.chegaram' | t }} {{ format(c.reached) }}
                  @if (c.stopped) { · <span class="stopped">{{ 'shelf.stats.pararam' | t }} {{ format(c.stopped) }}</span> }
                  · {{ 'shelf.stats.curtidas' | t }} {{ format(c.likes) }}
                  · {{ 'shelf.stats.comentarios' | t }} {{ format(c.comments) }}
                </span>
              </li>
            }
          </ol>
          <p class="small muted">{{ 'shelf.stats.chegaramExplica' | t }}</p>
        }
      </section>
    }
  `,
  styles: `
    .stats { margin-top: 1.5rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .3rem; }
    h3 { font-size: .9rem; margin: 1rem 0 .3rem; font-weight: 600; }
    .tiles { display: grid; grid-template-columns: repeat(2, 1fr); gap: .5rem; margin-top: .6rem; }
    @media (min-width: 640px) { .tiles { grid-template-columns: repeat(4, 1fr); } }
    .tile { display: flex; flex-direction: column; gap: .1rem; padding: .7rem .8rem; }
    .tile strong { font-size: 1.35rem; font-variant-numeric: tabular-nums; }
    .tile span { font-size: .8rem; color: var(--bs-text-soft); }
    .chart { display: flex; align-items: flex-end; gap: 2px; height: 72px; border-bottom: 1px solid var(--bs-border); }
    .bar-slot { flex: 1; height: 100%; min-width: 0; padding: 0; border: 0; background: none; display: flex;
      align-items: flex-end; cursor: pointer; }
    .bar { display: block; width: 100%; min-height: 2px; border-radius: 4px 4px 0 0; background: var(--bs-ember); }
    .bar-slot.on .bar, .bar-slot:hover .bar, .bar-slot:focus-visible .bar { outline: 2px solid var(--bs-text-soft); outline-offset: 1px; }
    .caption { margin: .2rem 0 0; min-height: 1.2em; color: var(--bs-text-soft); }
    .drop { margin: .6rem 0 0; padding: .5rem .7rem; border-left: 3px solid var(--bs-ember); color: var(--bs-text-soft); }
    .chapters { list-style: none; margin: .8rem 0 .6rem; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .chapter { display: flex; flex-direction: column; gap: .35rem; padding: .7rem .8rem; }
    .chapter-head { display: flex; justify-content: space-between; gap: .5rem; }
    .chapter-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .chapter-head strong { font-variant-numeric: tabular-nums; }
    .meter { display: block; height: 6px; border-radius: 4px; background: var(--bs-border); overflow: hidden; }
    .meter span { display: block; height: 100%; border-radius: 4px; background: var(--bs-ember); }
    .numbers { line-height: 1.5; }
    .stopped { color: var(--bs-ember); }
  `,
})
export class WorkStatsComponent {
  private readonly shelf = inject(ShelfApi);

  readonly bookId = input.required<string>();
  readonly stats = signal<WorkStats | null>(null);
  readonly selected = signal<number | null>(null);

  readonly days = computed(() => fillDays(this.stats()?.days ?? [], new Date()));
  private readonly maxDay = computed(() => Math.max(1, ...this.days().map((d) => d.readers)));
  private readonly maxChapter = computed(() => Math.max(1, ...(this.stats()?.chapters ?? []).map((c) => c.readers)));
  readonly drop = computed(() => biggestDrop(this.stats()?.chapters ?? []));
  readonly selectedDay = computed(() => {
    const index = this.selected();
    return index === null ? null : (this.days()[index] ?? null);
  });
  readonly format = formatCount;

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      this.stats.set(await firstValueFrom(this.shelf.workStats(this.bookId())));
    } catch {
      this.stats.set(null); // a página da publicação funciona sem as estatísticas
    }
  }

  height(readers: number): number {
    return (readers / this.maxDay()) * 100;
  }

  share(c: ChapterStat): number {
    return (c.readers / this.maxChapter()) * 100;
  }

  dayLabel(day: string): string {
    return DAY_LABEL.format(new Date(`${day}T00:00:00Z`));
  }
}
