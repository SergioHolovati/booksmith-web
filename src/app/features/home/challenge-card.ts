import { Component, computed, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { WritingApi, WritingChallenge } from '../../core/api/writing.api';
import { appLocale, translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { formatCount } from '../../core/util/word-count';

/** "2027-01" → "janeiro" (ou "January"), no idioma do app. */
export function monthName(month: string, locale: string = appLocale()): string {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, (number || 1) - 1, 15)));
}

/** Porcentagem da meta (0 a 100). */
export function challengeProgress(c: Pick<WritingChallenge, 'words' | 'goal'>): number {
  return c.goal ? Math.min(100, Math.round((c.words / c.goal) * 100)) : 0;
}

/**
 * Desafio de escrita do mês no Início: entrar com uma meta, acompanhar o progresso e os dias que faltam. Na última
 * semana do mês, já dá para entrar no do mês seguinte.
 */
@Component({
  selector: 'app-challenge-card',
  imports: [TPipe, ButtonModule],
  template: `
    @if (challenge(); as c) {
      <section class="glass-card challenge" aria-labelledby="challenge-title" data-challenge-card>
        <div class="head">
          <h2 id="challenge-title"><i class="pi pi-flag" aria-hidden="true"></i>
            {{ 'home.challenge.titulo' | t: { month: monthName(c.month) } }}</h2>
          <small class="muted">{{ 'home.challenge.participantes' | t: { count: c.participants } }}</small>
        </div>

        @if (!c.joined || choosing()) {
          <p class="small muted">{{ 'home.challenge.explica' | t }}</p>
          <div class="goals">
            @for (g of c.goals; track g) {
              <p-button [label]="'home.challenge.entrar' | t: { goal: formatCount(g) }" size="small"
                [severity]="c.goal === g ? 'primary' : 'secondary'" [outlined]="c.goal !== g" [disabled]="busy()"
                (onClick)="join(g)" [attr.data-challenge-goal]="g" />
            }
          </div>
        } @else {
          <div class="bar" role="progressbar" [attr.aria-valuenow]="percent()" aria-valuemin="0" aria-valuemax="100">
            <span [style.width.%]="percent()"></span>
          </div>
          <p class="small" data-challenge-progress>
            {{ 'home.challenge.progresso' | t: { words: formatCount(c.words), goal: formatCount(c.goal ?? 0) } }} ·
            {{ c.daysLeft <= 1 ? ('home.challenge.ultimoDia' | t) : ('home.challenge.faltam' | t: { days: c.daysLeft }) }}
          </p>
          @if (c.completed) {
            <p class="done small" data-challenge-done><i class="pi pi-verified" aria-hidden="true"></i>
              {{ 'home.challenge.completo' | t: { month: monthName(c.month) } }}</p>
          } @else {
            <div class="actions">
              <button type="button" class="text-button" (click)="choosing.set(true)">{{ 'home.challenge.trocarMeta' | t }}</button>
              <button type="button" class="text-button" [disabled]="busy()" (click)="leave(c.month)">{{ 'home.challenge.sair' | t }}</button>
            </div>
          }
        }

        @if (c.next; as next) {
          <p class="small next">
            @if (c.joinedNext) {
              {{ 'home.challenge.noProximo' | t: { month: monthName(next) } }}
            } @else {
              {{ 'home.challenge.proximo' | t: { month: monthName(next) } }}
              <button type="button" class="text-button" [disabled]="busy()" (click)="join(c.goal ?? c.goals[1], next)"
                data-challenge-next>{{ 'home.challenge.entrarNoProximo' | t: { month: monthName(next) } }}</button>
            }
          </p>
        }
      </section>
    }
  `,
  styles: `
    .challenge { padding: 1rem; margin-top: 1rem; }
    .head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .3rem; }
    h2 { font-size: 1rem; margin: 0; display: flex; align-items: center; gap: .4rem; text-transform: none; }
    .goals { display: flex; flex-wrap: wrap; gap: .4rem; }
    .bar { height: 10px; border-radius: 999px; background: var(--bs-border); overflow: hidden; margin: .7rem 0 .4rem; }
    .bar span { display: block; height: 100%; background: var(--bs-ember); border-radius: 999px; }
    .done { color: var(--bs-ember); display: flex; align-items: center; gap: .4rem; }
    .actions { display: flex; gap: 1rem; }
    .next { margin: .7rem 0 0; }
    .text-button { background: none; border: 0; color: var(--bs-ember); cursor: pointer; min-height: 40px; padding: 0; font: inherit; }
  `,
})
export class ChallengeCardComponent {
  private readonly api = inject(WritingApi);
  private readonly toast = inject(MessageService);

  readonly challenge = signal<WritingChallenge | null>(null);
  readonly choosing = signal(false);
  readonly busy = signal(false);
  readonly percent = computed(() => {
    const c = this.challenge();
    return c ? challengeProgress(c) : 0;
  });
  readonly monthName = (month: string) => monthName(month);
  readonly formatCount = formatCount;

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.challenge.set(await firstValueFrom(this.api.challenge()));
    } catch {
      this.challenge.set(null); // o Início funciona sem o desafio
    }
  }

  async join(goal: number, month: string | null = null): Promise<void> {
    await this.run(() => firstValueFrom(this.api.joinChallenge(goal, month)));
    this.choosing.set(false);
  }

  async leave(month: string): Promise<void> {
    await this.run(() => firstValueFrom(this.api.leaveChallenge(month)));
  }

  private async run(action: () => Promise<WritingChallenge>): Promise<void> {
    this.busy.set(true);
    try {
      this.challenge.set(await action());
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('home.challenge.naoFoiPossivel')) });
    } finally {
      this.busy.set(false);
    }
  }
}
