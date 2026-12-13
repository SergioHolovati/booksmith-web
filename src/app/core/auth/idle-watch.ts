import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

/** O último uso do app, dividido entre as abas (uma aba usada mantém as outras abertas). Só um horário. */
export const LAST_ACTIVITY_KEY = 'booksmith.lastActivity';
/** O sinal de vida vai no máximo uma vez por minuto. */
export const PING_EVERY_MS = 60_000;
/** O servidor fecha a sessão depois de 30 min parada; ele diz o valor certo no primeiro sinal de vida. */
export const DEFAULT_IDLE_MS = 30 * 60_000;
const CHECK_EVERY_MS = 30_000;
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/** Passou do tempo sem uso? */
export function idleFor(lastActivity: number, now: number, idleMs: number): boolean {
  return lastActivity > 0 && now - lastActivity >= idleMs;
}

/**
 * Sessão fechada por inatividade (12/12/2026). Mexer na tela (toque, tecla, rolagem) conta como uso e manda ao
 * servidor um sinal de vida por minuto; 30 minutos sem uso, o app sai da conta e volta ao login com o aviso. O
 * servidor fecha a sessão do mesmo jeito, mesmo com o app fechado; aqui é para a pessoa ver o aviso na hora.
 */
@Injectable({ providedIn: 'root' })
export class IdleWatch {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private idleMs = DEFAULT_IDLE_MS;
  private lastPing = 0;
  private lastWrite = 0;
  private ending = false;

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }
    for (const name of EVENTS) {
      window.addEventListener(name, () => this.used(), { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.check();
      }
    });
    setInterval(() => this.check(), CHECK_EVERY_MS);
    // Sessão aberta (login ou retomada): conta como uso agora
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.ending = false;
        this.write(Date.now());
        void this.ping();
      }
    });
  }

  private used(): void {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    const now = Date.now();
    if (now - this.lastWrite > 5_000) {
      this.write(now);
    }
    if (now - this.lastPing > PING_EVERY_MS) {
      void this.ping();
    }
  }

  private check(): void {
    if (this.ending || !this.auth.isAuthenticated()) {
      return;
    }
    if (idleFor(this.read(), Date.now(), this.idleMs)) {
      this.ending = true;
      // O rascunho do editor fica no aparelho: a pessoa entra de novo e ele envia o que faltava
      void this.auth.logout({ keepDrafts: true, reason: 'inatividade' });
    }
  }

  private async ping(): Promise<void> {
    this.lastPing = Date.now();
    try {
      const result = await firstValueFrom(
        this.http.post<{ idleTimeoutSeconds: number }>(`${environment.apiBaseUrl}/auth/activity`, {}),
      );
      if (result?.idleTimeoutSeconds > 0) {
        this.idleMs = result.idleTimeoutSeconds * 1000;
      }
    } catch {
      // Sem rede ou sessão vencida: o interceptor já leva ao login quando a sessão acabou
    }
  }

  private read(): number {
    try {
      return Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || this.lastWrite;
    } catch {
      return this.lastWrite;
    }
  }

  private write(now: number): void {
    this.lastWrite = now;
    try {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    } catch {
      // Armazenamento bloqueado: vale o horário desta aba
    }
  }
}
