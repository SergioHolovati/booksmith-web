import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { TipsApi, TipsChoices } from '../../../core/api/tips.api';
import { TPipe } from '../../../core/i18n/t.pipe';

/** Cartão "Dicas e newsletter" no Perfil: as dicas ao abrir o app e a newsletter quinzenal por e-mail. */
@Component({
  selector: 'app-tips-settings',
  imports: [FormsModule, TPipe],
  template: `
    <section class="glass-card tips-settings" data-tips-settings>
      <div class="head">
        <i class="pi pi-lightbulb" aria-hidden="true"></i>
        <h3>{{ 'account.tips.dicasENewsletter' | t }}</h3>
      </div>
      @if (loaded()) {
        <label class="choice">
          <input type="checkbox" [ngModel]="enabled()" (ngModelChange)="save({ enabled: $event })"
            [disabled]="saving()" data-tips-enabled />
          <span>
            <strong>{{ 'account.tips.dicasAoAbrir' | t }}</strong>
            <small class="muted">{{ 'account.tips.dicasAoAbrirTexto' | t }}</small>
          </span>
        </label>
        <label class="choice">
          <input type="checkbox" [ngModel]="newsletter()" (ngModelChange)="save({ newsletter: $event, source: 'profile' })"
            [disabled]="saving()" data-tips-newsletter />
          <span>
            <strong>{{ 'account.tips.newsletter' | t }}</strong>
            <small class="muted">{{ 'account.tips.newsletterTexto' | t }}</small>
          </span>
        </label>
      } @else if (failed()) {
        <p class="muted small">{{ 'account.tips.naoFoiPossivelCarregar' | t }}</p>
      }
    </section>
  `,
  styles: `
    .tips-settings { display: grid; gap: .75rem; padding: 1rem; margin-bottom: 1rem; }
    .head { display: flex; align-items: center; gap: .6rem; }
    .head h3 { margin: 0; }
    .head .pi { font-size: 1.3rem; color: var(--bs-ember); }
    .choice { display: flex; gap: .6rem; align-items: flex-start; cursor: pointer; }
    .choice input { margin-top: .25rem; width: 1.1rem; height: 1.1rem; flex: none; }
    .choice span { display: grid; gap: .15rem; }
  `,
})
export class TipsSettingsComponent {
  private readonly api = inject(TipsApi);

  readonly loaded = signal(false);
  readonly failed = signal(false);
  readonly saving = signal(false);
  readonly enabled = signal(true);
  readonly newsletter = signal(false);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const state = await firstValueFrom(this.api.get());
      this.enabled.set(state.enabled);
      this.newsletter.set(state.newsletter);
      this.loaded.set(true);
    } catch {
      this.failed.set(true);
    }
  }

  async save(choices: TipsChoices): Promise<void> {
    this.saving.set(true);
    try {
      const state = await firstValueFrom(this.api.save(choices));
      this.enabled.set(state.enabled);
      this.newsletter.set(state.newsletter);
    } catch {
      // Volta ao que está salvo
      await this.load();
    } finally {
      this.saving.set(false);
    }
  }
}
