import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { NovelaApi, VideoKeyStatus } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';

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
  imports: [FormsModule, ButtonModule, MessageModule],
  template: `
    <section class="glass-card key" aria-labelledby="key-title" data-video-key>
      <h2 id="key-title">Crédito de vídeo</h2>
      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-video-key-error /> }
      @if (status(); as s) {
        @if (s.source === 'own') {
          <p class="small" data-video-key-own>Os vídeos saem da <strong>sua conta na fal.ai</strong> (chave terminada em
            <code>{{ s.hint }}</code>).
            @if (s.balance !== null) { Saldo: <strong data-video-key-balance>{{ money(s.balance) }}</strong>. }
            @else { O saldo você acompanha no painel da fal.ai. }
            Cada cena de 5 s custa cerca de US$ 2,40 em 720p.</p>
          <div class="row">
            <p-button label="Trocar a chave" size="small" severity="secondary" [outlined]="true" (onClick)="editing.set(true)" />
            <p-button label="Remover a chave" size="small" severity="danger" [text]="true" [loading]="busy()"
              (onClick)="remove()" data-video-key-remove />
          </div>
        } @else if (s.source === 'house') {
          <p class="small muted" data-video-key-house>Sua conta usa o crédito do Booksmith. Se quiser, cadastre a sua
            chave da fal.ai e os vídeos passam a sair da sua conta.</p>
          @if (!editing()) {
            <p-button label="Usar a minha chave" size="small" severity="secondary" [outlined]="true" (onClick)="editing.set(true)" />
          }
        } @else {
          <p class="small" data-video-key-missing>Os vídeos são gerados na <strong>fal.ai</strong>, na sua própria
            conta: você coloca crédito lá e controla quanto gasta. Cada cena de 5 s custa cerca de US$ 2,40 em 720p.</p>
        }
        @if (editing() || s.source === 'missing') {
          <ol class="small how">
            <li>Crie a conta em <a href="https://fal.ai" target="_blank" rel="noopener noreferrer">fal.ai</a> e coloque
              crédito em <strong>Billing</strong> (cartão internacional, em dólar).</li>
            <li>Em <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noopener noreferrer">API Keys</a>, crie
              uma chave. Escolha o tipo <strong>Full</strong> se quiser ver o saldo aqui no Booksmith.</li>
            <li>Copie a chave inteira (tem dois-pontos no meio) e cole abaixo.</li>
          </ol>
          <div class="row">
            <label class="visually-hidden" for="fal-key">Chave da fal.ai</label>
            <input id="fal-key" class="bs-input" type="password" autocomplete="off" spellcheck="false"
              placeholder="Cole aqui a chave da fal.ai" [(ngModel)]="key" data-video-key-input />
            <p-button label="Salvar chave" size="small" [loading]="busy()" [disabled]="!key.trim()" (onClick)="save()"
              data-video-key-save />
            @if (editing()) {
              <p-button label="Cancelar" size="small" severity="secondary" [text]="true" (onClick)="cancel()" />
            }
          </div>
          <p class="small muted">A chave fica guardada criptografada e só é usada para os vídeos da sua novela. Você
            pode remover quando quiser, aqui ou apagando a chave no painel da fal.ai.</p>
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
      this.error.set(problemMessage(error, 'Não foi possível ver o crédito de vídeo.'));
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
      this.error.set(problemMessage(error, 'Não foi possível salvar a chave.'));
    } finally {
      this.busy.set(false);
    }
  }
}
