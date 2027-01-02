import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { firstValueFrom } from 'rxjs';

import { Tip, TipsApi } from '../../core/api/tips.api';
import { AuthService } from '../../core/auth/auth.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { RELEASES, unseen } from '../news/news-content';
import { readSeen } from '../news/news-seen';
import {
  NEWSLETTER_EVERY, TipsMemory, markShownThisSession, nextTip, readMemory, remember, shownThisSession, writeMemory,
} from './tips-rotation';

/** Espera a tela abrir (e o tour, se houver) antes de mostrar. */
const WAIT_MS = 3_000;

/**
 * "Você sabia?" (pedido de 01/01/2027, inspirado nas dicas das telas de carregamento dos jogos): uma dica do que dá
 * para fazer no Booksmith, uma vez por sessão, ao abrir o app. Mostra as do plano da pessoa e, de vez em quando, uma
 * de outro plano (marcada). "Não mostrar mais" desliga; religa no Perfil. Não abre quando há novidades para ver, nas
 * telas de entrada, com o tour aberto nem em navegador automatizado.
 */
@Component({
  selector: 'app-tips',
  imports: [ButtonModule, DialogModule, RouterLink, TPipe],
  template: `
    @if (tip(); as t) {
      <p-dialog [visible]="true" (visibleChange)="!$event && close()" [modal]="true"
        [header]="'account.tips.voceSabia' | t" [style]="{ width: 'min(460px, calc(100vw - 24px))' }"
        [dismissableMask]="true" data-tips>
        <p class="tip-text" data-tip-text>{{ t.text }}</p>
        @if (!t.mine) {
          <p class="tip-plan" data-tip-other>
            {{ 'account.tips.noPlano' | t: { p0: t.planLabel } }}
            <a routerLink="/plano" (click)="close()">{{ 'account.tips.verPlanos' | t }}</a>
          </p>
        }
        @if (t.help) {
          <a class="tip-help" [routerLink]="['/ajuda', t.help]" (click)="close()" data-tip-help>
            {{ 'account.tips.verComo' | t }}
          </a>
        }
        @if (askNewsletter()) {
          <p class="tip-news" data-tip-newsletter>
            {{ 'account.tips.querReceberPorEmail' | t }}
            <p-button [label]="'account.tips.quero' | t" [text]="true" size="small" (onClick)="subscribe()"
              data-tip-subscribe />
          </p>
        } @else if (subscribed()) {
          <p class="tip-news" data-tip-subscribed>{{ 'account.tips.pronto' | t }}</p>
        }
        <button type="button" class="tip-off" (click)="disable()" data-tip-disable>
          {{ 'account.tips.naoMostrarMais' | t }}
        </button>
        <ng-template #footer>
          <p-button [label]="'account.tips.proxima' | t" [outlined]="true" (onClick)="next()" data-tip-next />
          <p-button [label]="'account.tips.fechar' | t" (onClick)="close()" data-tip-close />
        </ng-template>
      </p-dialog>
    }
  `,
  styles: `
    .tip-text { margin: 0 0 .5rem; line-height: 1.55; }
    .tip-plan { margin: .25rem 0; font-size: .9rem; opacity: .85; }
    .tip-plan a { margin-left: .25rem; }
    .tip-help { display: inline-block; margin: .25rem 0; }
    .tip-news { margin: .75rem 0 0; font-size: .9rem; display: flex; align-items: center; gap: .25rem; flex-wrap: wrap; }
    .tip-off { display: block; margin: 1rem 0 0; padding: .25rem 0; background: none; border: 0; color: inherit;
      opacity: .7; font: inherit; font-size: .9rem; text-decoration: underline; cursor: pointer; }
  `,
})
export class TipsComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(TipsApi);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  readonly tip = signal<Tip | null>(null);
  readonly askNewsletter = signal(false);
  readonly subscribed = signal(false);
  private tips: Tip[] = [];
  private memory: TipsMemory = { seen: [], shows: 0 };
  private userId: string | null = null;
  private shownNow: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      this.clearTimer();
      if (!user || this.automated() || shownThisSession()) {
        return;
      }
      if (user.profilePending || user.termsPending || user.documentPending || user.mfaPending) {
        return;
      }
      // As novidades da versão vêm primeiro: nesta sessão, fica só com elas
      if (unseen(RELEASES, readSeen(user.id))) {
        return;
      }
      this.timer = setTimeout(() => void this.open(user.id), WAIT_MS);
    });
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  private async open(userId: string): Promise<void> {
    if (this.document.querySelector('[data-tour-layer], [data-news]') || this.onEntryPage()) {
      this.timer = setTimeout(() => void this.open(userId), WAIT_MS);
      return;
    }
    let state;
    try {
      state = await firstValueFrom(this.api.get());
    } catch {
      return;
    }
    markShownThisSession();
    if (!state.enabled) {
      return;
    }
    this.userId = userId;
    this.tips = state.tips;
    this.memory = readMemory(userId);
    const first = nextTip(this.tips, this.memory);
    if (!first) {
      return;
    }
    this.askNewsletter.set(!state.newsletter && this.memory.shows % NEWSLETTER_EVERY === 0);
    this.memory = { ...this.memory, shows: this.memory.shows + 1 };
    this.show(first);
  }

  next(): void {
    const following = nextTip(this.tips, this.memory, this.shownNow);
    if (following) {
      this.show(following);
    } else {
      // Já viu todas nesta abertura: recomeça a rodada
      this.shownNow = [];
      const again = nextTip(this.tips, this.memory);
      if (again) {
        this.show(again);
      }
    }
  }

  close(): void {
    this.tip.set(null);
  }

  async disable(): Promise<void> {
    this.close();
    try {
      await firstValueFrom(this.api.save({ enabled: false }));
    } catch {
      // Tenta de novo da próxima vez que abrir; o Perfil também desliga
    }
  }

  async subscribe(): Promise<void> {
    try {
      await firstValueFrom(this.api.save({ newsletter: true, source: 'popup' }));
      this.askNewsletter.set(false);
      this.subscribed.set(true);
    } catch {
      this.askNewsletter.set(false);
    }
  }

  private show(tip: Tip): void {
    this.shownNow = [...this.shownNow, tip.id];
    this.memory = remember(this.memory, tip.id);
    if (this.userId) {
      writeMemory(this.userId, this.memory);
    }
    this.tip.set(tip);
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private onEntryPage(): boolean {
    const path = this.router.url;
    return ['/login', '/register', '/forgot-password', '/reset-password', '/verificar-email', '/verificacao',
      '/confirmar-cpf', '/completar-cadastro', '/termos', '/privacidade', '/estante', '/auth', '/l/']
      .some((p) => path.startsWith(p));
  }

  private automated(): boolean {
    const win = this.document.defaultView;
    if (!win?.navigator.webdriver) {
      return false;
    }
    // O teste do próprio popup liga com esta chave
    try {
      return win.localStorage.getItem('bs-tips-test') !== '1';
    } catch {
      return true;
    }
  }
}

