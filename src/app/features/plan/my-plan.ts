import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { MyPlan, PlanApi, PlanLimits, PlanOffer } from '../../core/api/plan.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** O preço mensal de cada plano, para o cabeçalho da comparação. */
export const PRICES: Record<string, string> = {
  GRATIS: 'R$ 0',
  ESCRITOR: translate('account.myPlan.r2490Mes'),
  AUTOR: translate('account.myPlan.r4990Mes'),
};

/** Só as ofertas com link de pagamento; fundador primeiro. */
export function buyable(offers: PlanOffer[] | undefined): PlanOffer[] {
  return (offers ?? []).filter((o) => !!o.url).sort((a, b) => Number(b.founder) - Number(a.founder));
}

/** As linhas da comparação: o nome e como mostrar o valor de cada plano. */
export const ROWS: { label: string; value: (l: PlanLimits) => string }[] = [
  { label: translate('account.myPlan.livros'), value: (l) => count(l.books) },
  { label: translate('account.myPlan.universos'), value: (l) => count(l.universes) },
  { label: translate('account.myPlan.personagensPorUniverso'), value: (l) => count(l.charactersPerUniverse) },
  { label: translate('account.myPlan.usosDeIaRevisao'), value: (l) => `${l.aiUses} ${l.aiWindowHours >= 168 ? 'por semana' : 'por dia'}` },
  { label: translate('account.myPlan.ilustracoesComIa'), value: (l) => (l.illustrationsPerWeek === 0 ? '—' : translate('account.myPlan.porSemana', { p0: l.illustrationsPerWeek })) },
  { label: 'ePub', value: (l) => (l.epub ? translate('account.myPlan.sim') : '—') },
  { label: translate('account.myPlan.pdfECapaPara'), value: (l) => (l.print ? translate('account.myPlan.sim') : '—') },
];

export function count(value: number): string {
  return value < 0 ? translate('account.myPlan.ilimitados') : String(value);
}

/** "Fundador", "Cortesia" ou nada (o plano padrão). */
export function sourceLabel(plan: MyPlan): string | null {
  if (plan.founder) {
    return translate('account.myPlan.fundador');
  }
  return plan.source === 'courtesy' ? translate('account.myPlan.cortesia') : null;
}

/**
 * Meu plano (`/plano`): o plano da conta, até quando vale e a comparação dos três. Cancelar nunca apaga nada: quem
 * volta ao Grátis continua lendo e exportando tudo o que já fez.
 */
@Component({
  selector: 'app-my-plan',
  imports: [TPipe, DatePipe, RouterLink, ButtonModule, ProgressSpinnerModule],
  template: `
    <div class="page narrow">
      <a routerLink="/profile" class="back-link"><i class="pi pi-arrow-left"></i> {{ 'account.myPlan.perfil' | t }}</a>
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'account.myPlan.meuPlano' | t }}</h1>
          <p class="page-subtitle">{{ 'account.myPlan.oQueASua' | t }}</p>
        </div>
      </div>

      @if (plan(); as p) {
        <section class="glass-card current" data-my-plan [attr.data-plan]="p.plan">
          <span class="muted small">{{ 'account.myPlan.seuPlano' | t }}</span>
          <strong class="plan-name">{{ p.label }}
            @if (source(); as s) { <span class="badge" data-plan-source>{{ s }}</span> }
          </strong>
          @if (p.expiresAt) {
            <span class="small">{{ 'account.myPlan.valeAte' | t: { p0: (p.expiresAt | date: 'dd/MM/yyyy') } }}</span>
          }
        </section>

        <div class="compare" role="table" [attr.aria-label]="'account.myPlan.comparacaoDosPlanos' | t">
          <div class="row head" role="row">
            <span role="columnheader"></span>
            @for (option of p.plans; track option.plan) {
              <span role="columnheader" [class.mine]="option.plan === p.plan">
                <strong>{{ option.label }}</strong>
                <small class="muted">{{ prices[option.plan] }}</small>
              </span>
            }
          </div>
          @for (row of rows; track row.label) {
            <div class="row" role="row">
              <span role="rowheader" class="small">{{ row.label }}</span>
              @for (option of p.plans; track option.plan) {
                <span role="cell" class="small" [class.mine]="option.plan === p.plan">{{ row.value(option.limits) }}</span>
              }
            </div>
          }
        </div>

        @if (offers().length > 0) {
          <h2 class="offers-title">{{ 'account.myPlan.assinar' | t }}</h2>
          <ul class="offers">
            @for (o of offers(); track o.key) {
              <li class="offer glass-card" [class.founder]="o.founder" [attr.data-offer]="o.key">
                <span class="offer-head">
                  <strong>{{ planName(o.plan) }}</strong>
                  @if (o.founder) { <span class="badge">{{ 'account.myPlan.fundador' | t }}</span> }
                </span>
                <span class="offer-price"><strong>{{ o.price }}</strong> {{ o.period }}</span>
                @if (o.founder) {
                  <small class="muted">{{ 'account.myPlan.precoDeFundadorGarantido' | t }}</small>
                }
                <a class="subscribe" [href]="o.url" target="_blank" rel="noopener">
                  <p-button [label]="o.founder ? ('account.myPlan.queroSerFundador' | t) : ('account.myPlan.assinar' | t)" icon="pi pi-star" size="small"
                    [outlined]="!o.founder" styleClass="full-width" />
                </a>
              </li>
            }
          </ul>
          <p class="muted small">{{ 'account.myPlan.oPagamentoEFeito' | t }}</p>
        } @else {
          <p class="muted small">{{ 'account.myPlan.aAssinaturaAbreEm' | t }} <a routerLink="/ajuda/contato">{{ 'account.myPlan.faleComOSuporte' | t }}</a>.</p>
        }
      } @else if (error(); as message) {
        <p class="muted">{{ message }}</p>
      } @else {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </div>
  `,
  styles: `
    .current { display: flex; flex-direction: column; gap: .2rem; padding: 1rem; margin-bottom: 1rem; }
    .plan-name { font-size: 1.4rem; display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
    .badge { font-size: .75rem; padding: .1rem .55rem; border: 1px solid var(--bs-accent); border-radius: 999px; }
    .compare { display: flex; flex-direction: column; margin-bottom: 1rem; overflow-x: auto; }
    .row { display: grid; grid-template-columns: minmax(7rem, 1.4fr) repeat(3, minmax(4.5rem, 1fr)); gap: .4rem;
      padding: .5rem 0; border-bottom: 1px solid var(--bs-border); align-items: center; }
    .row.head span { display: flex; flex-direction: column; gap: .1rem; }
    .offers-title { margin: .5rem 0; font-size: 1rem; }
    .offers { list-style: none; margin: 0 0 .8rem; padding: 0; display: grid; gap: .6rem; }
    @media (min-width: 640px) { .offers { grid-template-columns: 1fr 1fr; } }
    .offer { display: flex; flex-direction: column; gap: .35rem; padding: .9rem; }
    .offer.founder { border-color: var(--bs-accent); }
    .offer-head { display: flex; align-items: center; gap: .5rem; }
    .offer-price strong { font-size: 1.3rem; }
    .mine { color: var(--bs-text); font-weight: 600; }
    .row span:not(.mine) { color: var(--bs-text-soft); }
    .subscribe { display: block; text-decoration: none; }
    .center { display: flex; justify-content: center; }
  `,
})
export class MyPlanComponent {
  private readonly api = inject(PlanApi);

  readonly plan = signal<MyPlan | null>(null);
  readonly error = signal<string | null>(null);
  readonly rows = ROWS;
  readonly prices = PRICES;
  readonly offers = computed(() => buyable(this.plan()?.offers));
  readonly source = computed(() => {
    const p = this.plan();
    return p ? sourceLabel(p) : null;
  });

  constructor() {
    queueMicrotask(() => void this.load());
  }

  planName(plan: string): string {
    return this.plan()?.plans.find((p) => p.plan === plan)?.label ?? plan;
  }

  async load(): Promise<void> {
    try {
      this.plan.set(await firstValueFrom(this.api.mine()));
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.myPlan.naoFoiPossivelCarregar')));
    }
  }
}
