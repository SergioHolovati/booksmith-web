import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { MessageService } from 'primeng/api';
import { filter } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { translate } from '../i18n/i18n';

/** Até quanto tempo depois de abrir o app a versão nova entra na hora (a pessoa ainda não começou nada). */
export const APPLY_AT_START_MS = 15_000;

/**
 * Decide se a versão nova entra agora: logo ao abrir o app, ou com ele em segundo plano (ninguém está olhando, e o
 * texto já fica salvo no aparelho). Fora disso, espera a pessoa sair do app.
 */
export function applyNow(startedAt: number, now: number, hidden: boolean): boolean {
  return hidden || now - startedAt <= APPLY_AT_START_MS;
}

/**
 * Atualização do app instalado (PWA). Sem isto, o celular continuava na versão guardada até o app ser fechado por
 * completo, e uma versão com defeito (ícones sumidos, por exemplo) ficava presa no aparelho. Agora: procura versão
 * nova ao abrir e ao voltar para o app; aplica na hora se for seguro, senão na próxima vez que o app for para o
 * segundo plano; e recarrega se a versão guardada estiver corrompida.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdates {
  private readonly updates = inject(SwUpdate);
  private readonly toast = inject(MessageService);
  private readonly auth = inject(AuthService);
  private readonly startedAt = Date.now();
  private pending = false;

  constructor() {
    if (!this.updates.isEnabled) {
      return;
    }
    this.updates.versionUpdates
      .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'), takeUntilDestroyed())
      .subscribe(() => {
        if (applyNow(this.startedAt, Date.now(), document.hidden)) {
          void this.apply();
        } else {
          this.pending = true;
          // Só quem está logado vê o aviso; na tela de entrada a versão nova entra calada ao sair do app
          if (!this.auth.isAuthenticated()) {
            return;
          }
          this.toast.add({
            severity: 'info',
            summary: translate('account.appUpdates.novaVersaoDoBooksmith'),
            detail: translate('account.appUpdates.elaEntraQuandoVoce'),
            life: 6000,
          });
        }
      });
    this.updates.unrecoverable.pipe(takeUntilDestroyed()).subscribe(() => document.location.reload());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.pending) {
        void this.apply();
      } else if (!document.hidden) {
        void this.updates.checkForUpdate().catch(() => undefined);
      }
    });
  }

  private async apply(): Promise<void> {
    this.pending = false;
    try {
      await this.updates.activateUpdate();
    } finally {
      document.location.reload();
    }
  }
}
