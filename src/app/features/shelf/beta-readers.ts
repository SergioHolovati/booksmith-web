import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { BetaState, ShelfApi } from '../../core/api/shelf.api';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** O endereço do convite que o autor manda (o app abre a tela de aceitar). */
export function betaInviteUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}/estante/convite/${token}`;
}

/**
 * Leitores beta da obra (publicada como leitura beta): o link de convite (criar, copiar, compartilhar, trocar,
 * desligar) e quem entrou, com a opção de tirar.
 */
@Component({
  selector: 'app-beta-readers',
  imports: [TPipe, DatePipe, ButtonModule],
  template: `
    <section class="glass-card beta" aria-labelledby="beta-title" data-beta-readers>
      <h2 id="beta-title">{{ 'shelf.beta.titulo' | t }}</h2>
      <p class="small muted">{{ 'shelf.beta.explica' | t }}</p>

      @if (state(); as s) {
        @if (link(); as url) {
          <input class="link" [value]="url" readonly [attr.aria-label]="'shelf.beta.titulo' | t" data-beta-link />
          <div class="actions">
            <p-button [label]="'shelf.beta.copiar' | t" icon="pi pi-copy" size="small" (onClick)="copy(url)" data-beta-copy />
            @if (canShare) {
              <p-button [label]="'shelf.beta.compartilhar' | t" icon="pi pi-share-alt" size="small" severity="secondary"
                [outlined]="true" (onClick)="share(url)" />
            }
            <p-button [label]="'shelf.beta.trocarLink' | t" size="small" severity="secondary" [text]="true"
              [disabled]="busy()" (onClick)="newLink(true)" data-beta-renew />
            <p-button [label]="'shelf.beta.desligarLink' | t" size="small" severity="danger" [text]="true"
              [disabled]="busy()" (onClick)="disable()" data-beta-disable />
          </div>
        } @else {
          <p-button [label]="'shelf.beta.criarLink' | t" icon="pi pi-link" [loading]="busy()" (onClick)="newLink(false)"
            data-beta-create />
        }

        <h3>{{ 'shelf.beta.convidados' | t: { count: s.readers.length, max: s.max } }}</h3>
        @if (s.readers.length === 0) {
          <p class="small muted">{{ 'shelf.beta.nenhumAinda' | t }}</p>
        } @else {
          <ul class="readers">
            @for (r of s.readers; track r.id) {
              <li [attr.data-beta-reader]="r.name">
                <span>{{ r.name ?? ('shelf.beta.leitor' | t) }}
                  <small class="muted">{{ 'shelf.beta.desde' | t: { date: (r.joinedAt | date: 'dd/MM') ?? '' } }}</small></span>
                <button type="button" class="text-button" [disabled]="busy()" (click)="remove(r.id, r.name)">{{ 'shelf.beta.tirar' | t }}</button>
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    .beta { display: flex; flex-direction: column; gap: .5rem; padding: .9rem; margin-top: 1rem; }
    h2 { font-size: 1.05rem; margin: 0; }
    h3 { font-size: .9rem; margin: .6rem 0 0; font-weight: 600; }
    p { margin: 0; }
    .link { width: 100%; min-height: var(--bs-touch); padding: .5rem .7rem; font: inherit; font-size: .85rem;
      color: var(--bs-text); background: var(--bs-surface); border: 1px solid var(--bs-border); border-radius: var(--bs-radius-sm); }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; }
    .readers { list-style: none; margin: 0; padding: 0; }
    .readers li { display: flex; justify-content: space-between; align-items: center; gap: .5rem; min-height: var(--bs-touch);
      border-bottom: 1px solid var(--bs-border); overflow-wrap: anywhere; }
    .text-button { background: none; border: 0; color: var(--bs-muted); font: inherit; font-size: .85rem;
      min-height: var(--bs-touch); cursor: pointer; }
  `,
})
export class BetaReadersComponent {
  private readonly shelf = inject(ShelfApi);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();
  readonly title = input<string>('');
  readonly state = signal<BetaState | null>(null);
  readonly busy = signal(false);
  readonly link = computed(() => {
    const token = this.state()?.token;
    return token ? betaInviteUrl(location.origin, token) : null;
  });
  readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  constructor() {
    queueMicrotask(() => void this.run(() => this.shelf.betaState(this.bookId())));
  }

  newLink(renew: boolean): void {
    if (renew && !confirm(translate('shelf.beta.trocarConfirma'))) {
      return;
    }
    void this.run(() => this.shelf.newBetaLink(this.bookId()));
  }

  async disable(): Promise<void> {
    if (await this.run(() => this.shelf.disableBetaLink(this.bookId()))) {
      this.toast.add({ severity: 'info', summary: translate('shelf.beta.linkDesligado'), life: 3000 });
    }
  }

  remove(readerId: string, name: string | null): void {
    if (!confirm(translate('shelf.beta.tirarConfirma', { name: name ?? translate('shelf.beta.leitor') }))) {
      return;
    }
    void this.run(() => this.shelf.removeBetaReader(this.bookId(), readerId));
  }

  async copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.toast.add({ severity: 'success', summary: translate('shelf.beta.copiado'), life: 2000 });
    } catch {
      // Sem permissão da área de transferência: o campo continua lá para copiar à mão
    }
  }

  async share(url: string): Promise<void> {
    try {
      await navigator.share({ text: translate('shelf.beta.mensagemConvite', { title: this.title() }), url });
    } catch {
      // A pessoa fechou o compartilhamento
    }
  }

  private async run(call: () => ReturnType<ShelfApi['betaState']>): Promise<boolean> {
    this.busy.set(true);
    try {
      this.state.set(await firstValueFrom(call()));
      return true;
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('shelf.beta.naoFoiPossivel')), life: 4000 });
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
