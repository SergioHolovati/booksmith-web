import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { AuthorSalesReport, SaleSetup, ShelfSalesApi } from '../../core/api/shelf-sales.api';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { brl } from '../../core/util/money';

/** "12,50" / "12.5" / "R$ 12" → 1250 centavos; vazio → null; texto inválido → NaN. */
export function parseCents(text: string): number | null {
  const clean = text.replace(/R\$|\s/g, '');
  if (!clean) {
    return null;
  }
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Math.round(Number(normalized) * 100) : Number.NaN;
}

/** 1250 → "12,50" (para o campo do formulário). */
export function centsToText(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',');
}

/** O preço do autor + a comissão do plano + a taxa: o que o leitor paga. */
export function readerPays(authorCents: number, commissionPercent: number, feeCents: number): number {
  return authorCents + Math.round((authorCents * commissionPercent) / 100) + feeCents;
}

/**
 * Venda da obra no painel do autor: a carteira do Asaas (para onde vai o dinheiro), o preço do livro e/ou do
 * capítulo avulso, quantos capítulos ficam grátis e o acesso antecipado (pago agora, grátis depois). Mostra a conta
 * "seu preço + comissão + taxa = o leitor paga" e o resumo das vendas do ano.
 */
@Component({
  selector: 'app-sale-setup',
  imports: [TPipe, FormsModule, ButtonModule, MessageModule],
  template: `
    @if (setup(); as s) {
      @if (s.enabled) {
        <section class="sale" aria-labelledby="sale-title" data-sale-setup>
          <h2 id="sale-title">{{ 'shelf.sales.vender' | t }}</h2>
          @if (!s.canSell) {
            <p-message severity="info" [text]="'shelf.sales.so18' | t" data-sale-underage />
          } @else {
            <p class="small muted">{{ 'shelf.sales.explica' | t: { p0: s.commissionPercent, p1: money(s.feeCents) } }}</p>
            <form class="glass-card sale-form" (ngSubmit)="save()">
              <label class="field">
                <span>{{ 'shelf.sales.carteira' | t }}</span>
                <input class="p-inputtext" name="wallet" [(ngModel)]="wallet" autocomplete="off" spellcheck="false"
                  [placeholder]="s.hasWallet ? ('shelf.sales.carteiraSalva' | t) : '00000000-0000-0000-0000-000000000000'"
                  data-sale-wallet />
                <small class="muted">{{ 'shelf.sales.carteiraAjuda' | t }}</small>
              </label>
              <div class="row">
                <label class="field">
                  <span>{{ 'shelf.sales.precoLivro' | t }}</span>
                  <input class="p-inputtext" name="book" inputmode="decimal" [ngModel]="bookText()" (ngModelChange)="bookText.set($event)" placeholder="—" data-sale-book />
                </label>
                <label class="field">
                  <span>{{ 'shelf.sales.precoCapitulo' | t }}</span>
                  <input class="p-inputtext" name="chapter" inputmode="decimal" [ngModel]="chapterText()" (ngModelChange)="chapterText.set($event)" placeholder="—" data-sale-chapter />
                </label>
              </div>
              <div class="row">
                <label class="field">
                  <span>{{ 'shelf.sales.gratis' | t }}</span>
                  <input class="p-inputtext" name="free" type="number" min="0" max="1000" [(ngModel)]="free" data-sale-free />
                </label>
                <label class="field">
                  <span>{{ 'shelf.sales.antecipado' | t }}</span>
                  <input class="p-inputtext" name="early" type="number" min="0" max="365" [(ngModel)]="early" data-sale-early />
                </label>
              </div>
              <small class="muted">{{ 'shelf.sales.antecipadoAjuda' | t }}</small>
              @for (line of breakdown(); track line.label) {
                <p class="breakdown small" data-sale-breakdown>
                  <strong>{{ line.label }}:</strong>
                  {{ 'shelf.sales.conta' | t: { p0: line.author, p1: line.commission, p2: line.fee, p3: line.total } }}
                </p>
              }
              @if (message(); as m) { <p-message [severity]="m.ok ? 'success' : 'error'" [text]="m.text" data-sale-message /> }
              <div class="actions">
                <p-button type="submit" [label]="'shelf.sales.salvar' | t" icon="pi pi-check" [loading]="saving()" data-sale-save />
                @if (s.bookPriceCents !== null || s.chapterPriceCents !== null || s.earlyDays !== null) {
                  <p-button type="button" severity="secondary" [text]="true" [label]="'shelf.sales.pararDeVender' | t"
                    (onClick)="stop()" data-sale-stop />
                }
              </div>
            </form>
            @if (report(); as r) {
              <p class="small" data-sale-report>
                {{ 'shelf.sales.resumoAno' | t: { p0: r.year, p1: r.sales, p2: money(r.authorCents), p3: r.refunds } }}
              </p>
            }
          }
        </section>
      }
    }
  `,
  styles: `
    .sale { margin-top: 2rem; }
    .sale h2 { font-size: 1.1rem; margin: 0 0 0.4rem; }
    .sale-form { display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; margin-top: 0.5rem; }
    .field { display: flex; flex-direction: column; gap: 0.25rem; flex: 1; min-width: 0; }
    .field input { width: 100%; }
    .row { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .row .field { min-width: 9rem; }
    .breakdown { margin: 0; }
    .actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
  `,
})
export class SaleSetupComponent {
  readonly bookId = input.required<string>();

  private readonly api = inject(ShelfSalesApi);

  protected readonly setup = signal<SaleSetup | null>(null);
  protected readonly report = signal<AuthorSalesReport | null>(null);
  protected readonly saving = signal(false);
  protected readonly message = signal<{ ok: boolean; text: string } | null>(null);
  protected wallet = '';
  protected readonly bookText = signal('');
  protected readonly chapterText = signal('');
  protected free = 0;
  protected early: number | null = null;

  protected readonly money = brl;

  /** A conta ao vivo, enquanto o autor digita. */
  protected readonly breakdown = computed(() => {
    const s = this.setup();
    if (!s) {
      return [];
    }
    const lines: { label: string; author: string; commission: string; fee: string; total: string }[] = [];
    const add = (label: string, cents: number | null) => {
      if (cents !== null && !Number.isNaN(cents) && cents > 0) {
        const commission = Math.round((cents * s.commissionPercent) / 100);
        lines.push({ label, author: brl(cents), commission: brl(commission), fee: brl(s.feeCents),
          total: brl(readerPays(cents, s.commissionPercent, s.feeCents)) });
      }
    };
    add(translate('shelf.sales.livro'), parseCents(this.bookText()));
    add(translate('shelf.sales.capitulo'), parseCents(this.chapterText()));
    return lines;
  });

  constructor() {
    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    try {
      this.apply(await firstValueFrom(this.api.setup(this.bookId())));
      if (this.setup()?.enabled && this.setup()?.canSell) {
        this.report.set(await firstValueFrom(this.api.report()));
      }
    } catch {
      this.setup.set(null);
    }
  }

  private apply(s: SaleSetup): void {
    this.setup.set(s);
    this.bookText.set(centsToText(s.bookPriceCents));
    this.chapterText.set(centsToText(s.chapterPriceCents));
    this.free = s.freeChapters;
    this.early = s.earlyDays;
    this.wallet = '';
  }

  protected async save(): Promise<void> {
    const book = parseCents(this.bookText());
    const chapter = parseCents(this.chapterText());
    if (Number.isNaN(book) || Number.isNaN(chapter)) {
      this.message.set({ ok: false, text: translate('shelf.sales.precoInvalido') });
      return;
    }
    await this.send(book, chapter, Number(this.free) || 0, this.early ? Number(this.early) : null);
  }

  protected async stop(): Promise<void> {
    await this.send(null, null, 0, null);
  }

  private async send(book: number | null, chapter: number | null, free: number, early: number | null): Promise<void> {
    this.saving.set(true);
    this.message.set(null);
    try {
      const saved = await firstValueFrom(this.api.saveSetup(this.bookId(), {
        walletId: this.wallet.trim() || null, bookPriceCents: book, chapterPriceCents: chapter, freeChapters: free,
        earlyDays: early,
      }));
      this.apply(saved);
      this.message.set({ ok: true, text: translate('shelf.sales.salvo') });
    } catch (error) {
      this.message.set({ ok: false, text: problemMessage(error) });
    } finally {
      this.saving.set(false);
    }
  }
}
