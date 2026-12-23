import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { problemMessage, problemOf } from '../../core/api/problem';
import { BetaInvite, ShelfApi } from '../../core/api/shelf.api';
import { AuthService } from '../../core/auth/auth.service';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { captureSignupOrigin } from '../../core/util/signup-origin';
import { savePendingInvite } from './beta-invite-pending';

/** Origem do cadastro que vem de um convite (entra no funil do backoffice). */
export const BETA_SIGNUP_PARAMS = { utm_source: 'beta', utm_campaign: 'leitura-beta' };

/**
 * Tela do convite de leitura beta. Sem conta: mostra a obra e o autor e leva para criar conta ou entrar (o convite
 * fica guardado e a pessoa volta para cá). Com conta: aceita e abre a obra. O próprio autor vê o aviso de que o link
 * é dele.
 */
@Component({
  selector: 'app-beta-invite',
  imports: [TPipe, RouterLink, ButtonModule, MessageModule, ProgressSpinnerModule],
  template: `
    <div class="page narrow">
      <h1 class="page-title">{{ 'shelf.betaInvite.titulo' | t }}</h1>
      @if (invite(); as i) {
        <section class="glass-card invite" data-beta-invite>
          @if (i.coverUrl) { <img class="cover" [src]="i.coverUrl" alt="" /> }
          <div class="text">
            <p>{{ 'shelf.betaInvite.convidou' | t: { author: i.authorName ?? ('shelf.betaInvite.autorSemNome' | t) } }}</p>
            <h2>{{ i.title }}</h2>
            <p class="small muted">{{ 'shelf.betaInvite.capitulos' | t: { count: i.chapters } }}</p>
          </div>
        </section>

        @if (i.mine) {
          <p class="small">{{ 'shelf.betaInvite.seuConvite' | t }}</p>
          <a class="p-button" [routerLink]="['/estante/obra', i.slug]">{{ 'shelf.betaInvite.verObra' | t }}</a>
        } @else if (i.accepted) {
          <a class="p-button" [routerLink]="['/estante/obra', i.slug]" data-beta-continue>{{ 'shelf.betaInvite.continuar' | t }}</a>
        } @else if (signedIn()) {
          <p-button [label]="'shelf.betaInvite.aceitar' | t" icon="pi pi-book" [loading]="accepting()" (onClick)="accept()"
            data-beta-accept />
          <p class="small muted">{{ 'shelf.betaInvite.autorVeNome' | t }}</p>
        } @else {
          <p class="small">{{ 'shelf.betaInvite.precisaConta' | t }}</p>
          <div class="actions">
            <a class="p-button" routerLink="/register" (click)="remember()" data-beta-register>
              {{ 'shelf.betaInvite.criarConta' | t }}</a>
            <a class="p-button p-button-outlined" routerLink="/login" (click)="remember()" data-beta-login>
              {{ 'shelf.betaInvite.jaTenhoConta' | t }}</a>
          </div>
          <p class="small muted">{{ 'shelf.betaInvite.autorVeNome' | t }}</p>
        }
        @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" /> }
      } @else if (error(); as text) {
        <p-message severity="warn" [text]="text" styleClass="block-message" data-beta-invalid />
      } @else {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </div>
  `,
  styles: `
    .invite { display: flex; gap: .9rem; align-items: center; padding: .9rem; margin-bottom: 1rem; }
    .cover { width: 72px; aspect-ratio: 2 / 3; object-fit: cover; border-radius: var(--bs-radius-sm); flex: none; }
    .text p, .text h2 { margin: 0; }
    .text h2 { font-size: 1.2rem; margin: .2rem 0; overflow-wrap: anywhere; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; margin: .6rem 0; }
    a.p-button { text-decoration: none; min-height: var(--bs-touch); align-items: center; }
    .center { display: flex; justify-content: center; }
  `,
})
export class BetaInviteComponent {
  private readonly shelf = inject(ShelfApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly token = input.required<string>();
  readonly invite = signal<BetaInvite | null>(null);
  readonly error = signal<string | null>(null);
  readonly accepting = signal(false);
  readonly signedIn = this.auth.isAuthenticated;

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      this.invite.set(await firstValueFrom(this.shelf.betaInvite(this.token())));
    } catch (error) {
      const code = (problemOf(error) as { code?: string } | null)?.code;
      this.error.set(code === 'shelf_beta_invite_not_found' ? translate('shelf.betaInvite.invalido')
        : problemMessage(error, translate('shelf.betaInvite.invalido')));
    }
  }

  /** Vai criar conta ou entrar: o convite fica guardado para voltar depois, e a conta nova conta como vinda dele. */
  remember(): void {
    savePendingInvite(this.token());
    captureSignupOrigin(`?${new URLSearchParams(BETA_SIGNUP_PARAMS).toString()}`);
  }

  async accept(): Promise<void> {
    this.accepting.set(true);
    this.error.set(null);
    try {
      const { slug } = await firstValueFrom(this.shelf.acceptBetaInvite(this.token()));
      await this.router.navigate(['/estante/obra', slug]);
    } catch (error) {
      this.error.set(problemMessage(error, translate('shelf.betaInvite.naoFoiPossivel')));
    } finally {
      this.accepting.set(false);
    }
  }
}
