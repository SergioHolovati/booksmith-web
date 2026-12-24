import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { AuthorPage, ShelfApi } from '../../core/api/shelf.api';
import { AuthService } from '../../core/auth/auth.service';
import { ShelfHeaderComponent } from './shelf-header';
import { WorkCardsComponent } from './work-cards';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { monthName } from '../home/challenge-card';

/** Página do autor na Estante (`/estante/autor/:authorId`): o nome público, seguidores, seguir e as obras. */
@Component({
  selector: 'app-author-page',
  imports: [TPipe, RouterLink, ButtonModule, ProgressSpinnerModule, ShelfHeaderComponent, WorkCardsComponent],
  template: `
    <app-shelf-header />
    <main class="shelf">
      @if (page(); as p) {
        <div class="author-head" data-author-page>
          <span class="avatar" aria-hidden="true">{{ p.name.charAt(0).toUpperCase() }}</span>
          <div>
            <h1>{{ p.name }}</h1>
            <p class="small muted" data-author-followers>{{ (p.followers === 1 ? 'shelf.authorPage.seguidor' : 'shelf.authorPage.seguidores') | t: { count: p.followers } }}</p>
            @if (p.challenges?.length) {
              <ul class="badges" [attr.aria-label]="'home.challenge.selos' | t" data-author-challenges>
                @for (m of p.challenges; track m) {
                  <li [title]="'home.challenge.titulo' | t: { month: monthLabel(m) }"><i class="pi pi-flag" aria-hidden="true"></i> {{ monthLabel(m) }}</li>
                }
              </ul>
            }
          </div>
          @if (auth.isAuthenticated() && auth.user()?.id !== p.id) {
            <p-button [label]="p.following ? ('shelf.authorPage.seguindo' | t) : ('shelf.authorPage.seguir' | t)" [icon]="p.following ? 'pi pi-check' : 'pi pi-user-plus'"
              size="small" [outlined]="p.following" (onClick)="toggleFollow()" data-author-follow />
          }
        </div>
        @if (p.works.length === 0) {
          <p class="muted empty">{{ 'shelf.authorPage.nenhumaObraPublicaAinda' | t }}</p>
        } @else {
          <app-work-cards [works]="p.works" />
        }
      } @else if (error(); as text) {
        <p class="muted empty">{{ text }} <a routerLink="/estante">{{ 'shelf.authorPage.voltarAEstante' | t }}</a></p>
      } @else {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </main>
  `,
  styleUrl: './shelf.scss',
  styles: `
    .badges { list-style: none; display: flex; flex-wrap: wrap; gap: .3rem; margin: .3rem 0 0; padding: 0; }
    .badges li { font-size: .75rem; padding: .15rem .55rem; border: 1px solid var(--bs-ember); border-radius: 999px; color: var(--bs-ember); }
    .author-head { display: flex; align-items: center; gap: .8rem; padding: 1rem 0; flex-wrap: wrap; }
    .avatar { width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
      background: var(--bs-sand-soft); color: var(--bs-sand); font-size: 1.5rem; font-weight: 700; }
    h1 { font-size: 1.4rem; margin: 0; }
    p { margin: 0; }
  `,
})
export class AuthorPageComponent {
  private readonly api = inject(ShelfApi);
  readonly auth = inject(AuthService);

  readonly authorId = input.required<string>();
  readonly page = signal<AuthorPage | null>(null);
  readonly error = signal<string | null>(null);
  /** "janeiro/2027" no selo do desafio. */
  readonly monthLabel = (month: string) => `${monthName(month)}/${month.slice(0, 4)}`;

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      this.page.set(await firstValueFrom(this.api.author(this.authorId())));
    } catch (error) {
      this.error.set(problemMessage(error, translate('shelf.authorPage.naoFoiPossivelAbrir')));
    }
  }

  async toggleFollow(): Promise<void> {
    const p = this.page();
    if (!p) {
      return;
    }
    const follow = !p.following;
    await firstValueFrom(this.api.follow(p.id, follow));
    this.page.set({ ...p, following: follow, followers: p.followers + (follow ? 1 : -1) });
  }
}
