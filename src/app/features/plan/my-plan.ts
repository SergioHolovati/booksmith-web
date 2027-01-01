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
  AUTOR_PLUS: translate('account.myPlan.r9990Mes'),
};

/**
 * As ofertas exibidas: com a assinatura pelo app, todas; senão, só as com link; com a venda fechada, todas (para
 * mostrar como indisponíveis). Na ordem da API: mensais e depois anuais.
 */
export function buyable(offers: PlanOffer[] | undefined, checkout = false, salesOpen = true): PlanOffer[] {
  return (offers ?? []).filter((o) => !salesOpen || checkout || !!o.url);
}

/** Com uma assinatura ativa (ou esperando o 1º pagamento), as ofertas somem: para trocar, cancela primeiro. */
export function canSubscribe(plan: MyPlan | null): boolean {
  const status = plan?.recurring?.status;
  return status !== 'active' && status !== 'pending';
}

/** As linhas da comparação: o nome e como mostrar o valor de cada plano. */
export const ROWS: { label: string; value: (l: PlanLimits) => string }[] = [
  { label: translate('account.myPlan.livros'), value: (l) => count(l.books) },
  { label: translate('account.myPlan.universos'), value: (l) => count(l.universes) },
  { label: translate('account.myPlan.personagensPorUniverso'), value: (l) => count(l.charactersPerUniverse) },
  { label: translate('account.myPlan.usosDeIaRevisao'), value: (l) => `${l.aiUses} ${l.aiWindowHours >= 168 ? 'por semana' : 'por dia'}` },
  { label: translate('account.myPlan.ilustracoesComIa'), value: (l) => (l.illustrationsPerWeek === 0 ? '—' : translate('account.myPlan.porSemana', { p0: l.illustrationsPerWeek })) },
  { label: 'ePub', value: (l) => (l.epub ? translate('account.myPlan.sim') : '—') },
  { label: translate('account.myPlan.ferramentasPagas'), value: (l) => (l.writerTools ? translate('account.myPlan.sim') : '—') },
  { label: translate('account.myPlan.pdfECapaPara'), value: (l) => (l.print ? translate('account.myPlan.sim') : '—') },
  { label: translate('account.myPlan.capaComIa'), value: (l) => (l.aiCover ? translate('account.myPlan.sim') : '—') },
  { label: translate('account.myPlan.marketing'), value: (l) => (l.marketing ? translate('account.myPlan.sim') : '—') },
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

        <div class="compare" role="table" [attr.aria-label]="'account.myPlan.comparacaoDosPlanos' | t"
          [style.--plans]="p.plans.length">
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

        @if (p.recurring; as r) {
          <section class="glass-card subscription" data-subscription [attr.data-status]="r.status">
            @switch (r.status) {
              @case ('pending') {
                <strong>{{ 'account.myPlan.esperandoPagamento' | t }}</strong>
                <span class="small">{{ 'account.myPlan.esperandoPagamentoExplica' | t }}</span>
                <div class="actions">
                  @if (r.checkoutUrl) {
                    <a [href]="r.checkoutUrl" class="subscribe" data-subscription-pay>
                      <p-button [label]="'account.myPlan.irParaOPagamento' | t" icon="pi pi-external-link" size="small" />
                    </a>
                  }
                  <p-button [label]="'account.myPlan.jaPaguei' | t" icon="pi pi-refresh" size="small" [text]="true"
                    (onClick)="load()" data-subscription-refresh />
                </div>
              }
              @case ('active') {
                <strong>{{ 'account.myPlan.assinaturaAtiva' | t: { p0: planName(r.plan), p1: r.price ?? '', p2: period(r.cycle) } }}</strong>
                @if (r.paidUntil) {
                  <span class="small">{{ 'account.myPlan.renovaEm' | t: { p0: (r.paidUntil | date: 'dd/MM/yyyy') } }}</span>
                }
                @if (confirmingCancel()) {
                  <p class="small" data-subscription-cancel-explain>{{ 'account.myPlan.cancelarExplica' | t: { p0: (r.paidUntil | date: 'dd/MM/yyyy') } }}</p>
                  <div class="actions">
                    <p-button [label]="'account.myPlan.simCancelar' | t" severity="danger" size="small" [loading]="busy() === 'cancel'"
                      (onClick)="cancel()" data-subscription-cancel-confirm />
                    <p-button [label]="'account.myPlan.voltar' | t" size="small" [text]="true" (onClick)="confirmingCancel.set(false)" />
                  </div>
                } @else {
                  <p-button [label]="'account.myPlan.cancelarAssinatura' | t" size="small" [text]="true" severity="secondary"
                    (onClick)="confirmingCancel.set(true)" data-subscription-cancel />
                }
              }
              @case ('canceled') {
                <strong>{{ 'account.myPlan.assinaturaCancelada' | t }}</strong>
                @if (r.cancelReason === 'regret') {
                  <span class="small" data-subscription-refunded>{{ 'account.myPlan.reembolsoFeito' | t }}</span>
                } @else if (p.expiresAt && p.source === 'asaas') {
                  <span class="small">{{ 'account.myPlan.planoValeAte' | t: { p0: (p.expiresAt | date: 'dd/MM/yyyy') } }}</span>
                }
              }
            }
            @if (r.refundableUntil) {
              <div class="refund" data-subscription-refund-box>
                @if (confirmingRefund()) {
                  <p class="small" data-subscription-refund-explain>{{ 'account.myPlan.reembolsoExplica' | t }}</p>
                  <div class="actions">
                    <p-button [label]="'account.myPlan.simReembolsar' | t" severity="danger" size="small" [loading]="busy() === 'refund'"
                      (onClick)="refund()" data-subscription-refund-confirm />
                    <p-button [label]="'account.myPlan.voltar' | t" size="small" [text]="true" (onClick)="confirmingRefund.set(false)" />
                  </div>
                } @else {
                  <span class="small">{{ 'account.myPlan.reembolsoPrazo' | t: { p0: (r.refundableUntil | date: 'dd/MM/yyyy HH:mm') } }}</span>
                  <p-button [label]="'account.myPlan.cancelarEReembolsar' | t" size="small" [text]="true" severity="secondary"
                    (onClick)="confirmingRefund.set(true)" data-subscription-refund />
                }
              </div>
            }
          </section>
        }

        @if (actionError(); as message) {
          <p class="error small" role="alert" data-plan-error>{{ message }}</p>
        }

        @if (offers().length > 0 && subscribable()) {
          <h2 class="offers-title">{{ (p.salesOpen === false ? 'account.myPlan.planosPagos' : 'account.myPlan.assinar') | t }}</h2>
          <ul class="offers">
            @for (o of offers(); track o.key) {
              <li class="offer glass-card" [attr.data-offer]="o.key">
                <span class="offer-head">
                  <strong>{{ planName(o.plan) }}</strong>
                </span>
                <span class="offer-price"><strong>{{ o.price }}</strong> {{ o.period }}</span>
                @if (p.salesOpen === false) {
                  <p-button [label]="'account.myPlan.indisponivel' | t" icon="pi pi-lock" size="small" [outlined]="true"
                    styleClass="full-width" [disabled]="true" data-offer-unavailable />
                } @else if (p.checkout) {
                  <p-button [label]="'account.myPlan.assinar' | t" icon="pi pi-star" size="small"
                    styleClass="full-width" [loading]="busy() === o.key" [disabled]="!!busy()"
                    (onClick)="subscribe(o.key)" data-offer-subscribe />
                } @else {
                  <a class="subscribe" [href]="o.url" target="_blank" rel="noopener">
                    <p-button [label]="'account.myPlan.assinar' | t" icon="pi pi-star" size="small"
                      styleClass="full-width" />
                  </a>
                }
              </li>
            }
          </ul>
          <p class="small muted renewal" data-renewal-notice>{{ 'account.myPlan.renovacaoAutomatica' | t }}</p>
          @if (p.salesOpen === false) {
            <p class="muted small" data-sales-closed>{{ 'account.myPlan.vendaFechada' | t }}</p>
          } @else {
            <p class="muted small">{{ (p.checkout ? 'account.myPlan.pagamentoAutomatico' : 'account.myPlan.oPagamentoEFeito') | t }}</p>
          }
        } @else if (subscribable()) {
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
    .row { display: grid; grid-template-columns: minmax(5.5rem, 1.3fr) repeat(var(--plans, 4), minmax(3.4rem, 1fr));
      gap: .3rem;
      padding: .5rem 0; border-bottom: 1px solid var(--bs-border); align-items: center; }
    .row.head span { display: flex; flex-direction: column; gap: .1rem; }
    .offers-title { margin: .5rem 0; font-size: 1rem; }
    .offers { list-style: none; margin: 0 0 .8rem; padding: 0; display: grid; gap: .6rem; }
    @media (min-width: 640px) { .offers { grid-template-columns: 1fr 1fr; } }
    .offer { display: flex; flex-direction: column; gap: .35rem; padding: .9rem; }
    .offer-head { display: flex; align-items: center; gap: .5rem; }
    .offer-price strong { font-size: 1.3rem; }
    .mine { color: var(--bs-text); font-weight: 600; }
    .row span:not(.mine) { color: var(--bs-text-soft); }
    .subscribe { display: block; text-decoration: none; }
    .center { display: flex; justify-content: center; }
    .subscription { display: flex; flex-direction: column; gap: .35rem; padding: 1rem; margin-bottom: 1rem; }
    .subscription .actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .subscription .refund { display: flex; flex-direction: column; gap: .35rem; margin-top: .5rem; padding-top: .5rem; border-top: 1px solid rgba(127, 127, 127, .25); }
    .error { color: var(--bs-danger); }
  `,
})
export class MyPlanComponent {
  private readonly api = inject(PlanApi);

  readonly plan = signal<MyPlan | null>(null);
  readonly error = signal<string | null>(null);
  readonly rows = ROWS;
  readonly prices = PRICES;
  readonly offers = computed(() => buyable(this.plan()?.offers, this.plan()?.checkout ?? false, this.plan()?.salesOpen ?? true));
  readonly subscribable = computed(() => canSubscribe(this.plan()));
  /** A oferta sendo assinada, 'cancel' ou 'refund'; null = nada em andamento. */
  readonly busy = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly confirmingCancel = signal(false);
  readonly confirmingRefund = signal(false);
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

  period(cycle: string): string {
    return translate(cycle === 'YEARLY' ? 'account.myPlan.porAno' : 'account.myPlan.porMes');
  }

  /** Abre a fatura do Asaas nesta aba (o plano entra quando o pagamento é confirmado). */
  async subscribe(offer: string): Promise<void> {
    this.busy.set(offer);
    this.actionError.set(null);
    try {
      const { url } = await firstValueFrom(this.api.startSubscription(offer));
      window.location.assign(url);
    } catch (error) {
      this.actionError.set(problemMessage(error, translate('account.myPlan.naoDeuParaAssinar')));
      this.busy.set(null);
    }
  }

  async cancel(): Promise<void> {
    this.busy.set('cancel');
    this.actionError.set(null);
    try {
      this.plan.set(await firstValueFrom(this.api.cancel()));
      this.confirmingCancel.set(false);
    } catch (error) {
      this.actionError.set(problemMessage(error, translate('account.myPlan.naoDeuParaCancelar')));
    } finally {
      this.busy.set(null);
    }
  }

  /** Arrependimento: devolve o pagamento e cancela; a conta volta ao Grátis sem perder nada. */
  async refund(): Promise<void> {
    this.busy.set('refund');
    this.actionError.set(null);
    try {
      this.plan.set(await firstValueFrom(this.api.refund()));
      this.confirmingRefund.set(false);
      this.confirmingCancel.set(false);
    } catch (error) {
      this.actionError.set(problemMessage(error, translate('account.myPlan.naoDeuParaReembolsar')));
    } finally {
      this.busy.set(null);
    }
  }

  async load(): Promise<void> {
    try {
      this.plan.set(await firstValueFrom(this.api.mine()));
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.myPlan.naoFoiPossivelCarregar')));
    }
  }
}
