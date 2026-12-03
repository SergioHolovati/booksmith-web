import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { ExportApi, ExportedFile } from '../../core/api/export.api';
import { problemMessage } from '../../core/api/problem';
import { formatSize, saveFile } from '../../core/util/save-file';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/**
 * "Baixar tudo" (`/meus-dados`): um .zip com tudo o que a pessoa tem no Booksmith. Serve de cópia de segurança e
 * atende o pedido de cópia dos dados (LGPD). Gera primeiro e salva num segundo toque (exigência do iPhone).
 */
@Component({
  selector: 'app-account-export',
  imports: [TPipe, RouterLink, ButtonModule],
  template: `
    <div class="page narrow">
      <a routerLink="/profile" class="back-link"><i class="pi pi-arrow-left"></i> {{ 'account.accountExport.perfil' | t }}</a>
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'account.accountExport.baixarTudo' | t }}</h1>
          <p class="page-subtitle">{{ 'account.accountExport.umaCopiaDeTudo' | t }}</p>
        </div>
      </div>

      <section class="glass-card contents" [attr.aria-label]="'account.accountExport.oQueVaiNo' | t">
        <ul>
          <li><i class="pi pi-book" aria-hidden="true"></i><span><strong>{{ 'account.accountExport.livros' | t }}</strong> {{ 'account.accountExport.cadaUmEmWord' | t }}</span></li>
          <li><i class="pi pi-globe" aria-hidden="true"></i><span><strong>{{ 'account.accountExport.universos' | t }}</strong> {{ 'account.accountExport.personagensLugaresReligioesGovernos' | t }}</span></li>
          <li><i class="pi pi-user" aria-hidden="true"></i><span><strong>{{ 'account.accountExport.conta' | t }}</strong> {{ 'account.accountExport.seuCadastroEO' | t }}</span></li>
          <li><i class="pi pi-comments" aria-hidden="true"></i><span><strong>{{ 'account.accountExport.suporte' | t }}</strong> {{ 'account.accountExport.osPedidosQueVoce' | t }}</span></li>
        </ul>
        <p class="muted small">{{ 'account.accountExport.naoEntramOQue' | t }}</p>
      </section>

      @if (file(); as ready) {
        <div class="glass-card ready" aria-live="polite">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <span><strong>{{ ready.filename }}</strong><small class="muted">{{ size(ready) }}</small></span>
          <p-button [label]="'account.accountExport.salvarArquivo' | t" icon="pi pi-download" (onClick)="save(ready)" />
        </div>
      } @else {
        <p-button [label]="'account.accountExport.gerarMeuArquivo' | t" icon="pi pi-box" [loading]="generating()" (onClick)="generate()" />
        @if (generating()) {
          <p class="muted small">{{ 'account.accountExport.juntandoTudoComMuitas' | t }}</p>
        }
        @if (error(); as message) {
          <p class="error small" role="alert">{{ message }}</p>
        }
      }
    </div>
  `,
  styles: `
    .contents { padding: 1rem; margin-bottom: 1.25rem; }
    .contents ul { list-style: none; margin: 0 0 .75rem; padding: 0; display: flex; flex-direction: column; gap: .75rem; }
    .contents li { display: flex; gap: .75rem; align-items: flex-start; }
    .contents li i { color: var(--bs-ember); margin-top: .2rem; }
    .contents p { margin: 0; }
    .ready { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; padding: .85rem 1rem; }
    .ready > i { color: var(--bs-success); font-size: 1.4rem; }
    .ready span { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
    .error { color: var(--bs-danger); }
  `,
})
export class AccountExportComponent {
  private readonly api = inject(ExportApi);

  readonly generating = signal(false);
  readonly file = signal<ExportedFile | null>(null);
  readonly error = signal<string | null>(null);

  async generate(): Promise<void> {
    this.generating.set(true);
    this.error.set(null);
    try {
      this.file.set(await firstValueFrom(this.api.downloadEverything()));
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.accountExport.naoFoiPossivelGerar')));
    } finally {
      this.generating.set(false);
    }
  }

  save(file: ExportedFile): void {
    saveFile(file);
  }

  size(file: ExportedFile): string {
    return formatSize(file.blob.size);
  }
}
