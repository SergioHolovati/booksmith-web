import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { NavItem } from '../../layout/nav-items';

/**
 * Se a Estante aparece para quem está usando. Enquanto ela estiver fechada ao público (só algumas contas), o menu e o
 * botão "Na Estante" somem e as telas dela voltam para o início. Muda quando a pessoa entra ou sai.
 */
@Injectable({ providedIn: 'root' })
export class ShelfAccess {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /** Até a resposta chegar, escondida (não pisca para quem não pode ver). */
  readonly open = signal(false);
  private pending: Promise<boolean> | null = null;

  constructor() {
    effect(() => {
      this.auth.user();
      this.pending = null;
      void this.refresh();
    });
  }

  refresh(): Promise<boolean> {
    this.pending ??= firstValueFrom(this.http.get<{ open: boolean }>(`${environment.apiBaseUrl}/shelf/status`)).then(
      (status) => {
        this.open.set(status.open);
        return status.open;
      },
      () => this.open(),
    );
    return this.pending;
  }
}

/** Tira a Estante do menu enquanto ela estiver fechada para esta pessoa. */
export function visibleItems(items: NavItem[], shelfOpen: boolean): NavItem[] {
  return shelfOpen ? items : items.filter((item) => item.link !== '/estante');
}

/** As telas da Estante só abrem para quem pode ver; o resto volta para o início. */
export const shelfGuard: CanActivateFn = async () => {
  const open = await inject(ShelfAccess).refresh();
  return open ? true : inject(Router).parseUrl('/');
};
