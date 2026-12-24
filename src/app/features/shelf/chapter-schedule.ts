import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { ScheduledChapter, ShelfApi } from '../../core/api/shelf.api';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** Um capítulo do livro que ainda não está na Estante. */
export interface SchedulableChapter {
  id: string;
  position: number;
  title: string;
}

/** "2026-12-24T19:00" (o valor do campo datetime-local, na hora do aparelho) de uma data. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * O ritmo ("um a cada N dias, às HH:MM, a partir de D") vira uma data por capítulo, na ordem do livro. O primeiro sai
 * no dia de início (ou no seguinte, se a hora já passou).
 */
export function cadence(chapters: SchedulableChapter[], everyDays: number, time: string, start: string,
                        now: Date = new Date()): Record<string, string> {
  const [hours, minutes] = time.split(':').map(Number);
  const first = new Date(`${start}T00:00`);
  first.setHours(hours || 0, minutes || 0, 0, 0);
  while (first.getTime() < now.getTime() + 10 * 60_000) {
    first.setDate(first.getDate() + 1);
  }
  const step = Math.max(1, Math.round(everyDays || 1));
  const out: Record<string, string> = {};
  [...chapters].sort((a, b) => a.position - b.position).forEach((c, i) => {
    const at = new Date(first);
    at.setDate(first.getDate() + i * step);
    out[c.id] = toLocalInput(at);
  });
  return out;
}

/**
 * Agenda da obra na Estante: o autor escolhe a hora de cada capítulo ainda não publicado (ou preenche por um ritmo) e
 * vê o que está agendado, com o motivo quando um capítulo não saiu.
 */
@Component({
  selector: 'app-chapter-schedule',
  imports: [TPipe, DatePipe, FormsModule, ButtonModule],
  template: `
    <section class="glass-card schedule" aria-labelledby="schedule-title" data-chapter-schedule>
      <h2 id="schedule-title">{{ 'shelf.schedule.titulo' | t }}</h2>
      <p class="small muted">{{ 'shelf.schedule.explica' | t }}</p>

      @if (scheduled().length > 0) {
        <h3>{{ 'shelf.schedule.agendados' | t }}</h3>
        <ul class="items">
          @for (s of scheduled(); track s.chapterId) {
            <li [class.failed]="s.failedCode" [attr.data-scheduled]="s.position">
              <span>{{ 'shelf.schedule.capitulo' | t: { n: s.position, title: s.title } }}
                @if (s.failedCode) {
                  <small class="error">{{ 'shelf.schedule.naoSaiu' | t: { reason: s.failedDetail ?? s.failedCode } }}</small>
                } @else {
                  <small class="muted">{{ 'shelf.schedule.sai' | t: { date: (s.releaseAt | date: 'EEE, dd/MM HH:mm') ?? '' } }}</small>
                }
              </span>
              <button type="button" class="text-button" [disabled]="busy()" (click)="cancel(s.chapterId)">{{ 'shelf.schedule.tirar' | t }}</button>
            </li>
          }
        </ul>
      }

      @if (pending().length === 0) {
        <p class="small muted">{{ 'shelf.schedule.nenhumParaAgendar' | t }}</p>
      } @else {
        <div class="cadence">
          <label>{{ 'shelf.schedule.ritmo' | t }}
            <input type="number" class="bs-input days" min="1" max="60" [(ngModel)]="everyDays" /></label>
          <label>{{ 'shelf.schedule.dias' | t }} <input type="time" class="bs-input" [(ngModel)]="time" /></label>
          <label>{{ 'shelf.schedule.aPartirDe' | t }} <input type="date" class="bs-input" [(ngModel)]="start" /></label>
          <p-button [label]="'shelf.schedule.preencher' | t" size="small" severity="secondary" [outlined]="true"
            (onClick)="fill()" data-schedule-fill />
        </div>
        <ul class="items">
          @for (c of pending(); track c.id) {
            <li>
              <label [for]="'when-' + c.id">{{ 'shelf.schedule.capitulo' | t: { n: c.position, title: c.title } }}</label>
              <input type="datetime-local" class="bs-input" [id]="'when-' + c.id" [ngModel]="when()[c.id] ?? ''"
                (ngModelChange)="set(c.id, $event)" [attr.aria-label]="'shelf.schedule.quando' | t: { n: c.position }"
                [attr.data-schedule-when]="c.position" />
            </li>
          }
        </ul>
        <div class="actions">
          <p-button [label]="'shelf.schedule.salvar' | t" icon="pi pi-calendar" [loading]="busy()" (onClick)="save()"
            data-schedule-save />
          <p-button [label]="'shelf.schedule.limpar' | t" severity="secondary" [text]="true" [disabled]="busy()"
            (onClick)="when.set({})" />
        </div>
      }
    </section>
  `,
  styles: `
    .schedule { padding: 1rem; margin-top: 1rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .3rem; }
    h3 { font-size: .9rem; margin: .8rem 0 .3rem; }
    .items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .items li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem; }
    .items li span { display: flex; flex-direction: column; }
    .items li.failed { border-left: 3px solid var(--bs-danger, #e5534b); padding-left: .5rem; }
    .error { color: var(--bs-danger, #e5534b); }
    .cadence { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .6rem 0; font-size: .85rem; }
    .cadence label { display: flex; align-items: center; gap: .3rem; }
    .days { width: 4rem; }
    .bs-input { min-height: 40px; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .8rem; }
    .text-button { background: none; border: 0; color: var(--bs-ember); cursor: pointer; min-height: 40px; font: inherit; }
  `,
})
export class ChapterScheduleComponent {
  private readonly api = inject(ShelfApi);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();
  /** Os capítulos do livro que ainda não estão na Estante. */
  readonly chapters = input.required<SchedulableChapter[]>();

  readonly scheduled = signal<ScheduledChapter[]>([]);
  readonly when = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly pending = computed(() => [...this.chapters()].sort((a, b) => a.position - b.position));

  everyDays = 7;
  time = '19:00';
  start = toLocalInput(new Date()).slice(0, 10);

  constructor() {
    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    try {
      this.show(await firstValueFrom(this.api.schedule(this.bookId())));
    } catch {
      // sem a agenda, o resto da publicação funciona
    }
  }

  private show(items: ScheduledChapter[]): void {
    this.scheduled.set(items);
    const filled: Record<string, string> = {};
    for (const item of items) {
      if (!item.failedCode) {
        filled[item.chapterId] = toLocalInput(new Date(item.releaseAt));
      }
    }
    this.when.set(filled);
  }

  set(chapterId: string, value: string): void {
    this.when.update((all) => ({ ...all, [chapterId]: value }));
  }

  fill(): void {
    this.when.set(cadence(this.pending(), this.everyDays, this.time, this.start));
  }

  async save(): Promise<void> {
    const ids = new Set(this.pending().map((c) => c.id));
    const items = Object.entries(this.when())
      .filter(([id, value]) => ids.has(id) && value)
      .map(([chapterId, value]) => ({ chapterId, releaseAt: new Date(value).toISOString() }));
    await this.run(async () => {
      this.show(await firstValueFrom(this.api.setSchedule(this.bookId(), items)));
      this.toast.add({ severity: 'success', summary: translate('shelf.schedule.salva'), life: 3000 });
    });
  }

  async cancel(chapterId: string): Promise<void> {
    await this.run(async () => this.show(await firstValueFrom(this.api.cancelScheduled(this.bookId(), chapterId))));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('shelf.schedule.naoSalvou')) });
    } finally {
      this.busy.set(false);
    }
  }
}
