import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { firstValueFrom } from 'rxjs';

import { PlanApi, PlanName } from '../../core/api/plan.api';
import { AuthService } from '../../core/auth/auth.service';
import { NEWS_LABELS, RELEASES, Release, splitByPlan, unseen } from './news-content';

const SEEN_PREFIX = 'bs-news-seen:';
/** Espera a tela abrir (e o tour, se houver) antes de mostrar. */
const WAIT_MS = 2_500;

const NEW_ACCOUNT_KEY = 'bs-news-new-account';

/** Quem acabou de criar a conta não recebe as novidades de antes: marca a versão atual como vista. */
export function markNewsSeen(userId: string): void {
  writeSeen(userId, RELEASES[0]?.id ?? null);
}

/** No cadastro (a conta ainda não entrou): a primeira entrada marca as novidades de antes como vistas. */
export function flagNewAccount(): void {
  try {
    localStorage.setItem(NEW_ACCOUNT_KEY, '1');
  } catch {
    // Sem armazenamento: a pessoa só vê as novidades da versão atual uma vez
  }
}

/** Consome a marca do cadastro: true se esta é a primeira entrada da conta nova neste aparelho. */
function takeNewAccountFlag(): boolean {
  try {
    const flagged = localStorage.getItem(NEW_ACCOUNT_KEY) === '1';
    localStorage.removeItem(NEW_ACCOUNT_KEY);
    return flagged;
  } catch {
    return false;
  }
}

function readSeen(userId: string): string | null {
  try {
    return localStorage.getItem(SEEN_PREFIX + userId);
  } catch {
    return null;
  }
}

function writeSeen(userId: string, id: string | null): void {
  if (!id) {
    return;
  }
  try {
    localStorage.setItem(SEEN_PREFIX + userId, id);
  } catch {
    // Sem armazenamento (modo privado): o popup só não lembra
  }
}

/**
 * Novidades de cada versão (popup): depois de entrar, uma vez por versão, separando o que chegou no plano da pessoa
 * e o que é dos outros planos. Não abre nas telas de entrada, com o tour aberto nem em navegador automatizado.
 */
@Component({
  selector: 'app-news',
  imports: [ButtonModule, DialogModule, RouterLink],
  template: `
    @if (release(); as r) {
      <p-dialog [visible]="true" (visibleChange)="!$event && close()" [modal]="true" [header]="labels.title"
        [style]="{ width: 'min(520px, calc(100vw - 24px))' }" [dismissableMask]="true" data-news>
        @if (split().mine.length > 0) {
          <h3 class="news-group">{{ labels.mine }}</h3>
          <ul class="news-list">
            @for (item of split().mine; track item.title) {
              <li>
                <strong>{{ item.title }}</strong>
                <p>{{ item.text }}</p>
                @if (item.help) {
                  <a [routerLink]="['/ajuda', item.help]" (click)="close()">{{ labels.more }}</a>
                }
              </li>
            }
          </ul>
        }
        @if (split().others.length > 0) {
          <h3 class="news-group">{{ labels.others }}</h3>
          <ul class="news-list others" data-news-others>
            @for (item of split().others; track item.title) {
              <li>
                <strong>{{ item.title }}</strong>
                <p>{{ item.text }}</p>
              </li>
            }
          </ul>
          <a routerLink="/plano" (click)="close()" class="news-plans">{{ labels.seePlans }}</a>
        }
        <ng-template #footer>
          <p-button [label]="labels.close" (onClick)="close()" data-news-close />
        </ng-template>
      </p-dialog>
    }
  `,
  styles: `
    .news-group { margin: .5rem 0 .25rem; font-size: 1rem; }
    .news-list { list-style: none; padding: 0; margin: 0 0 .5rem; display: grid; gap: .75rem; }
    .news-list p { margin: .2rem 0; }
    .news-list.others { opacity: .85; }
    .news-plans { display: inline-block; margin-bottom: .25rem; }
  `,
})
export class NewsComponent {
  private readonly auth = inject(AuthService);
  private readonly plans = inject(PlanApi);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  readonly labels = NEWS_LABELS;
  readonly release = signal<Release | null>(null);
  readonly plan = signal<PlanName>('GRATIS');
  readonly split = computed(() => {
    const r = this.release();
    return r ? splitByPlan(r, this.plan()) : { mine: [], others: [] };
  });
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seenFor: string | null = null;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      this.clearTimer();
      if (!user || this.automated()) {
        return;
      }
      // Conta nova do Google (ainda completando o cadastro): as novidades de antes não são para ela
      if (user.profilePending || takeNewAccountFlag()) {
        markNewsSeen(user.id);
        return;
      }
      if (user.termsPending || user.documentPending || user.mfaPending) {
        return;
      }
      const next = unseen(RELEASES, readSeen(user.id));
      if (!next) {
        return;
      }
      this.timer = setTimeout(() => void this.open(user.id, next), WAIT_MS);
    });
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  private async open(userId: string, next: Release): Promise<void> {
    // O tour na tela vem primeiro: tenta de novo depois
    if (this.document.querySelector('[data-tour-layer]') || this.onEntryPage()) {
      this.timer = setTimeout(() => void this.open(userId, next), WAIT_MS);
      return;
    }
    try {
      this.plan.set((await firstValueFrom(this.plans.mine())).plan);
    } catch {
      // Sem o plano, mostra como no Grátis: o que é de todos aparece em "No seu plano"
    }
    this.seenFor = userId;
    this.release.set(next);
  }

  close(): void {
    const r = this.release();
    if (r && this.seenFor) {
      writeSeen(this.seenFor, r.id);
    }
    this.release.set(null);
  }

  private onEntryPage(): boolean {
    const path = this.router.url;
    return ['/login', '/register', '/forgot-password', '/reset-password', '/verificar-email', '/verificacao',
      '/confirmar-cpf', '/completar-cadastro', '/termos', '/privacidade', '/estante', '/auth']
      .some((p) => path.startsWith(p));
  }

  private automated(): boolean {
    const win = this.document.defaultView;
    if (!win?.navigator.webdriver) {
      return false;
    }
    // O teste do próprio popup liga com esta chave
    try {
      return win.localStorage.getItem('bs-news-test') !== '1';
    } catch {
      return true;
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
