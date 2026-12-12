import { Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { ShelfPurchase, ShelfSalesApi } from '../../core/api/shelf-sales.api';
import { AuthService } from '../../core/auth/auth.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { brl } from '../../core/util/money';

/**
 * Comprar o capítulo ou o livro: cria a fatura e mostra o botão do pagamento do Asaas (aba nova) (Pix, boleto ou cartão). A
 * leitura abre quando o pagamento é confirmado; "Já paguei" confere de novo. Sem login, pede para entrar.
 */
@Component({
  selector: 'app-buy-panel',
  imports: [TPipe, RouterLink, ButtonModule],
  template: `
    <section class="glass-card buy" data-buy-panel>
      @if (early()) {
        <p class="small" data-buy-early><i class="pi pi-clock"></i> {{ 'shelf.sales.antecipadoLeitor' | t }}</p>
      } @else if (chapter()) {
        <p class="small"><i class="pi pi-lock"></i> {{ 'shelf.sales.capituloPago' | t }}</p>
      }
      @if (!auth.isAuthenticated()) {
        <p class="small">{{ 'shelf.sales.entreParaComprar' | t }}</p>
        <a routerLink="/login" class="p-button p-button-sm" data-buy-login>{{ 'shelf.readerPage.entrar' | t }}</a>
      } @else if (pending(); as p) {
        <p class="small" data-buy-pending>{{ 'shelf.sales.faturaAberta' | t: { p0: money(p.totalCents) } }}</p>
        <div class="actions">
          @if (p.invoiceUrl) {
            <a class="p-button p-button-sm" [href]="p.invoiceUrl" target="_blank" rel="noopener" data-buy-pay>
              {{ 'shelf.sales.pagar' | t }}</a>
          } @else {
            <p class="small muted" data-buy-test>{{ 'shelf.sales.pagamentoDeTeste' | t }}</p>
          }
          <p-button size="small" severity="secondary" [label]="'shelf.sales.jaPaguei' | t" (onClick)="paid.emit()" data-buy-check />
        </div>
      } @else {
        <div class="actions">
          @if (chapter() && chapterTotalCents(); as cents) {
            <p-button size="small" [label]="'shelf.sales.comprarCapitulo' | t: { p0: money(cents) }" [loading]="buying() === 'chapter'"
              (onClick)="buy(chapter())" data-buy-chapter />
          }
          @if (bookTotalCents(); as cents) {
            <p-button size="small" [severity]="chapter() && chapterTotalCents() ? 'secondary' : undefined"
              [label]="'shelf.sales.comprarLivro' | t: { p0: money(cents) }" [loading]="buying() === 'book'"
              (onClick)="buy(null)" data-buy-book />
          }
        </div>
        <small class="muted">{{ 'shelf.sales.reembolsoLeitor' | t }}</small>
      }
      @if (error(); as text) { <p class="small error" role="alert" data-buy-error>{{ text }}</p> }
    </section>
  `,
  styles: `
    .buy { display: flex; flex-direction: column; gap: 0.6rem; padding: 1rem; margin: 1rem 0; }
    .buy p { margin: 0; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    .error { color: var(--bs-danger); }
  `,
})
export class BuyPanelComponent {
  readonly slug = input.required<string>();
  /** O capítulo travado (null = a compra é do livro). */
  readonly chapter = input<number | null>(null);
  readonly bookTotalCents = input<number | null>(null);
  readonly chapterTotalCents = input<number | null>(null);
  readonly early = input(false);
  /** "Já paguei": quem usa confere de novo (recarrega o capítulo ou a oferta). */
  readonly paid = output<void>();

  protected readonly auth = inject(AuthService);
  private readonly api = inject(ShelfSalesApi);

  protected readonly pending = signal<ShelfPurchase | null>(null);
  protected readonly buying = signal<'book' | 'chapter' | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly money = brl;

  protected async buy(chapter: number | null): Promise<void> {
    this.buying.set(chapter === null ? 'book' : 'chapter');
    this.error.set(null);
    try {
      const purchase = await firstValueFrom(this.api.buy(this.slug(), chapter));
      // O link vira um botão "Pagar" (abrir a aba sozinho depois da espera é bloqueado no celular)
      this.pending.set(purchase);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.buying.set(null);
    }
  }
}
