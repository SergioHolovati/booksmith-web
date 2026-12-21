import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { catchError, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';

import { PlanApi } from '../../core/api/plan.api';
import { TourService } from '../tour/tour';
import { FeatureAccess, MANUAL, PlanTag, includedIn, searchManual } from './manual-content';

/** Manual do usuário (`/manual`): os planos e cada funcionalidade, com o plano em que entra. */
@Component({
  selector: 'app-manual',
  imports: [FormsModule, RouterLink, ButtonModule, IconFieldModule, InputIconModule, InputTextModule],
  templateUrl: './manual.html',
  styleUrl: './manual.scss',
})
export class ManualComponent {
  private readonly tours = inject(TourService);
  readonly m = MANUAL;
  readonly query = signal('');
  readonly onlyMine = signal(false);
  readonly toursBack = signal(false);

  /** O plano da conta (sem internet ou sem resposta, o manual abre igual, sem destacar). */
  readonly myPlan = toSignal(inject(PlanApi).mine().pipe(catchError(() => of(null))), { initialValue: null });
  readonly plan = computed<PlanTag | null>(() => this.myPlan()?.plan ?? null);

  readonly sections = computed(() => {
    const plan = this.plan();
    const found = searchManual(this.m.sections, this.query());
    if (!this.onlyMine() || !plan) {
      return found;
    }
    return found
      .map((s) => ({ ...s, features: s.features.filter((f) => includedIn(f.access, plan)) }))
      .filter((s) => s.features.length);
  });

  badge(access: FeatureAccess): string {
    return this.m.fromPlan[access];
  }

  /** A funcionalidade fica fora do plano da conta (aparece com o selo de qual plano libera). */
  locked(access: FeatureAccess): boolean {
    const plan = this.plan();
    return !!plan && !includedIn(access, plan);
  }

  /** Vai para a seção sem mudar o endereço (o app usa o caminho, não o #). */
  jump(id: string): void {
    document.getElementById('manual-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  showToursAgain(): void {
    this.tours.resetAll();
    this.toursBack.set(true);
  }
}
