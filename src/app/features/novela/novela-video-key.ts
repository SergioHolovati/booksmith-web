import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { NovelaApi, VideoKeyStatus } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** O saldo como o painel da fal.ai mostra (US$ 8,56). */
export function money(balance: number | null): string {
  return balance === null ? '' : 'US$ ' + balance.toFixed(2).replace('.', ',');
}

/**
 * De onde sai o crédito do vídeo: a chave da fal.ai do próprio autor (ele paga e controla o saldo lá) ou, para as
 * contas da casa, o crédito do Booksmith. A chave vai criptografada para o servidor e nunca volta inteira.
 */
@Component({
  selector: 'app-novela-video-key',
  imports: [TPipe, FormsModule, ButtonModule, MessageModule],
  template: `
    <section class="glass-card key" aria-labelledby="key-title" data-video-key>
      <h2 id="key-title">{{ 'ai.novelaVideoKey.creditoDeVideo' | t }}</h2>
      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-video-key-error /> }
      @if (status(); as s) {
        @if (s.source === 'own') {
          <p class="small" data-video-key-own>{{ 'ai.novelaVideoKey.osVideosSaemDa' | t }} <strong>{{ 'ai.novelaVideoKey.suaContaNaFal' | t }}</strong> {{ 'ai.novelaVideoKey.chaveTerminadaEm' | t }}
            <code>{{ s.hint }}</code>).
            @if (s.balance !== null) { {{ 'ai.novelaVideoKey.saldo' | t }} <strong data-video-key-balance>{{ money(s.balance) }}</strong>. }
            @else { {{ 'ai.novelaVideoKey.oSaldoVoceAcompanha' | t }} }
            {{ 'ai.novelaVideoKey.cadaCenaDe5' | t }}</p>
          <div class="row">
            <p-button [label]="'ai.novelaVideoKey.trocarAChave' | t" size="small" severity="secondary" [outlined]="true" (onClick)="editing.set(true)" />
            <p-button [label]="'ai.novelaVideoKey.removerAChave' | t" size="small" severity="danger" [text]="true" [loading]="busy()"
              (onClick)="remove()" data-video-key-remove />
          </div>
        } @else if (s.source === 'house') {
          <p class="small muted" data-video-key-house>{{ 'ai.novelaVideoKey.suaContaUsaO' | t }}</p>
          @if (!editing()) {
            <p-button [label]="'ai.novelaVideoKey.usarAMinhaChave' | t" size="small" severity="secondary" [outlined]="true" (onClick)="editing.set(true)" />
          }
        } @else {
          <p class="small" data-video-key-missing>{{ 'ai.novelaVideoKey.osVideosSaoGerados' | t }} <strong>{{ 'ai.novelaVideoKey.falAi' | t }}</strong>{{ 'ai.novelaVideoKey.naSuaPropriaConta' | t }}</p>
        }
        @if (editing() || s.source === 'missing') {
          <ol class="small how">
            <li>{{ 'ai.novelaVideoKey.crieAContaEm' | t }} <a href="https://fal.ai" target="_blank" rel="noopener noreferrer">{{ 'ai.novelaVideoKey.falAi' | t }}</a> {{ 'ai.novelaVideoKey.eColoqueCreditoEm' | t }} <strong>{{ 'ai.novelaVideoKey.billing' | t }}</strong> {{ 'ai.novelaVideoKey.cartaoInternacionalEmDolar' | t }}</li>
            <li>{{ 'ai.novelaVideoKey.em' | t }} <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noopener noreferrer">{{ 'ai.novelaVideoKey.apiKeys' | t }}</a>{{ 'ai.novelaVideoKey.crieUmaChaveEscolha' | t }} <strong>{{ 'ai.novelaVideoKey.full' | t }}</strong> {{ 'ai.novelaVideoKey.seQuiserVerO' | t }}</li>
            <li>{{ 'ai.novelaVideoKey.copieAChaveInteira' | t }}</li>
          </ol>
          <div class="row">
            <label class="visually-hidden" for="fal-key">{{ 'ai.novelaVideoKey.chaveDaFalAi' | t }}</label>
            <input id="fal-key" class="bs-input" type="password" autocomplete="off" spellcheck="false"
              [placeholder]="'ai.novelaVideoKey.coleAquiAChave' | t" [(ngModel)]="key" data-video-key-input />
            <p-button [label]="'ai.novelaVideoKey.salvarChave' | t" size="small" [loading]="busy()" [disabled]="!key.trim()" (onClick)="save()"
              data-video-key-save />
            @if (editing()) {
              <p-button [label]="'ai.novelaVideoKey.cancelar' | t" size="small" severity="secondary" [text]="true" (onClick)="cancel()" />
            }
          </div>
          <p class="small muted">{{ 'ai.novelaVideoKey.aChaveFicaGuardada' | t }}</p>
        }
      }
    </section>
  `,
  styles: `
    .key { padding: .9rem; display: flex; flex-direction: column; gap: .5rem; margin-bottom: 1rem; }
    .key h2 { font-size: 1.05rem; margin: 0; }
    .key p { margin: 0; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .row input { flex: 1 1 14rem; min-width: 0; font: inherit; }
    .how { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: .25rem; }
    code { font-size: .85em; }
  `,
})
export class NovelaVideoKeyComponent {
  private readonly api = inject(NovelaApi);

  /** A chave mudou: o roteiro recarrega (os botões de vídeo dependem dela). */
  readonly changed = output<void>();

  readonly status = signal<VideoKeyStatus | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly editing = signal(false);
  readonly money = money;
  key = '';

  constructor() {
    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    try {
      this.status.set(await firstValueFrom(this.api.videoKey()));
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaVideoKey.naoFoiPossivelVer')));
    }
  }

  async save(): Promise<void> {
    await this.run(async () => {
      this.status.set(await firstValueFrom(this.api.saveVideoKey(this.key.trim())));
      this.cancel();
    });
  }

  async remove(): Promise<void> {
    await this.run(async () => this.status.set(await firstValueFrom(this.api.removeVideoKey())));
  }

  cancel(): void {
    this.key = '';
    this.editing.set(false);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      this.changed.emit();
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaVideoKey.naoFoiPossivelSalvar')));
    } finally {
      this.busy.set(false);
    }
  }
}
