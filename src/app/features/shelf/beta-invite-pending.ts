import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** Convite de leitura beta aberto sem conta: guardado no aparelho até a pessoa entrar. */
const KEY = 'bs-beta-invite';
const TOKEN = /^[A-Za-z0-9_-]{20,40}$/;

export function savePendingInvite(token: string): void {
  try {
    if (TOKEN.test(token)) {
      localStorage.setItem(KEY, token);
    }
  } catch {
    // Sem armazenamento (aba anônima restrita): a pessoa abre o link de novo depois de entrar
  }
}

/** O convite guardado (e já apagado), ou null. */
export function takePendingInvite(): string | null {
  try {
    const token = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    return token && TOKEN.test(token) ? token : null;
  } catch {
    return null;
  }
}

/** No Início: quem acabou de entrar com um convite guardado volta para a tela de aceitar. */
export const pendingBetaInviteGuard: CanActivateFn = () => {
  const token = takePendingInvite();
  return token ? inject(Router).createUrlTree(['/estante/convite', token]) : true;
};
