import { Component, computed, inject, input, signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../../core/api/assist.api';
import { DriveApi } from '../../../core/api/drive.api';
import { PaidFeatureComponent } from '../../../shared/paid-feature/paid-feature';
import { problemMessage } from '../../../core/api/problem';
import { DriveStatus } from '../../../core/models/api.models';
import { appLocale, translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

/** O que a volta do Google ({@code /profile?drive=}) quer dizer. */
export const DRIVE_RESULTS: Record<string, { severity: 'success' | 'warn' | 'error'; text: string }> = {
  connected: { severity: 'success', text: translate('account.driveBackup.googleDriveLigadoToque') },
  denied: { severity: 'warn', text: translate('account.driveBackup.voceNaoAutorizouO') },
  expired: { severity: 'warn', text: translate('account.driveBackup.oPedidoVenceuAntes') },
  error: { severity: 'error', text: translate('account.driveBackup.naoFoiPossivelLigar') },
};

/** "12/11/2026 às 20:30". */
export function whenText(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString(appLocale());
  const time = date.toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' });
  return translate('account.driveBackup.as', { p0: day, p1: time });
}

/**
 * Cartão "Backup no Google Drive" no perfil: liga o Drive (o Booksmith só vê os arquivos que ele mesmo cria),
 * faz o backup na hora e mostra o último. Toda madrugada sai um backup sozinho.
 */
@Component({
  selector: 'app-drive-backup',
  imports: [TPipe, ButtonModule, ConfirmDialogModule, MessageModule, PaidFeatureComponent],
  providers: [ConfirmationService],
  template: `
    <section class="glass-card drive" data-drive>
      <div class="head">
        <i class="pi pi-cloud-upload" aria-hidden="true"></i>
        <div>
          <h3>{{ 'account.driveBackup.backupNoGoogleDrive' | t }}</h3>
          @if (status(); as s) {
            @if (s.connected) {
              <p class="muted small" data-drive-status>
                {{ 'account.driveBackup.ligado' | t: { p0: (s.googleEmail ? ' a ' + s.googleEmail : '') } }}
                @if (s.lastBackupAt) {
                  {{ 'account.driveBackup.ultimoBackupEm' | t: { p0: when(s.lastBackupAt), p1: (s.books === 1 ? ('account.driveBackup.n1Livro' | t) : s.books + ' livros') } }}
                } @else {
                  {{ 'account.driveBackup.aindaSemBackup' | t }}
                }
              </p>
            } @else {
              <p class="muted small" data-drive-status>
                {{ 'account.driveBackup.umaCopiaDeCada' | t }}
              </p>
            }
          }
        </div>
      </div>

      @if (result(); as r) {
        <p-message [severity]="r.severity" [text]="r.text" styleClass="block-message" data-drive-result />
      }
      @if (status()?.lastError; as text) {
        <p-message severity="warn" [text]="text" styleClass="block-message" />
      }
      @if (error(); as text) {
        <p-message severity="error" [text]="text" styleClass="block-message" />
      }

      @if (status(); as s) {
        @if (s.connected) {
          @if (!allowed()) {
            <app-paid-feature />
          }
          <div class="actions">
            @if (allowed()) {
              <p-button [label]="'account.driveBackup.fazerBackupAgora' | t" icon="pi pi-cloud-upload" [loading]="busy()" (onClick)="backup()" />
            }
            <p-button [label]="'account.driveBackup.desligar' | t" severity="secondary" [text]="true" (onClick)="confirmDisconnect()" />
          </div>
        } @else {
          <p class="muted small">{{ 'account.driveBackup.oBooksmithSoVe' | t }}</p>
          @if (allowed()) {
            <p-button [label]="'account.driveBackup.ligarOGoogleDrive' | t" icon="pi pi-google" [loading]="busy()" (onClick)="connect()" />
          } @else {
            <app-paid-feature />
          }
        }
      }
    </section>
    <p-confirmdialog [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
  `,
  styles: `
    .drive { display: flex; flex-direction: column; gap: .75rem; padding: 1rem; margin-bottom: 1rem; }
    .head { display: flex; gap: .75rem; align-items: flex-start; }
    .head .pi { font-size: 1.3rem; margin-top: .2rem; color: var(--bs-ember); }
    h3 { margin: 0; }
    p { margin: .2rem 0 0; overflow-wrap: anywhere; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
    p-button { align-self: flex-start; }
  `,
})
export class DriveBackupComponent {
  private readonly api = inject(DriveApi);
  private readonly confirm = inject(ConfirmationService);
  private readonly toast = inject(MessageService);
  private readonly assist = inject(AssistApi);
  /** O backup automático é dos planos pagos; no Grátis dá para ver e desligar (sem o status ainda, mostra igual). */
  readonly allowed = computed(() => this.assist.status()?.writerTools !== false);
  private readonly statusLoaded = this.assist.ensureStatus();

  /** ?drive= da volta do Google */
  readonly outcome = input<string | undefined>();

  readonly status = signal<DriveStatus | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly when = whenText;
  readonly result = computed(() => {
    const code = this.outcome();
    return code ? (DRIVE_RESULTS[code] ?? DRIVE_RESULTS['error']) : null;
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    try {
      this.status.set(await firstValueFrom(this.api.status()));
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.driveBackup.naoFoiPossivelCarregar')));
    }
  }

  async connect(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const { url } = await firstValueFrom(this.api.connect());
      window.location.href = url;
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.driveBackup.naoFoiPossivelLigar2')));
      this.busy.set(false);
    }
  }

  async backup(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const done = await firstValueFrom(this.api.backup());
      this.toast.add({
        severity: 'success',
        summary: translate('account.driveBackup.backupFeito'),
        detail: done.books === 1 ? translate('account.driveBackup.n1LivroSalvoNo') : translate('account.driveBackup.livrosSalvosNoSeu', { p0: done.books }),
      });
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.driveBackup.oBackupNaoSaiu')));
    } finally {
      await this.load();
      this.busy.set(false);
    }
  }

  confirmDisconnect(): void {
    this.confirm.confirm({
      header: translate('account.driveBackup.desligarOBackup'),
      message: translate('account.driveBackup.oBooksmithParaDe'),
      acceptLabel: translate('account.driveBackup.desligar'),
      rejectLabel: translate('account.driveBackup.cancelar'),
      accept: () => void this.disconnect(),
    });
  }

  private async disconnect(): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.disconnect());
      await this.load();
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.driveBackup.naoFoiPossivelDesligar')));
    } finally {
      this.busy.set(false);
    }
  }
}
