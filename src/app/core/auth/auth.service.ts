import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, firstValueFrom, map, shareReplay, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { RegisterRequest, SessionResponse } from '../models/api.models';
import { I18n, translate } from '../i18n/i18n';
import { DraftStore } from '../util/draft-store';
import { isNetworkError } from '../api/problem';
import { insideAndroidApp, newAppChallenge, openInPhoneBrowser, takeAppVerifier } from '../offline/native-app';
import { OfflineStore } from '../offline/offline-store';
import { sessionHint } from './session-hint';
import { clearSignupOrigin, readSignupOrigin } from '../util/signup-origin';

/** Marca requisições que não devem disparar a renovação automática do token. */
export const SKIP_AUTH_REFRESH = new HttpContextToken<boolean>(() => false);

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  /** Conta nova do Google: falta a data de nascimento; o app só abre a tela de completar o cadastro. */
  profilePending: boolean;
  /** Conta sem CPF (antiga ou do Google): o app só abre a tela de informar o CPF. */
  documentPending: boolean;
  /** Versão nova dos termos: o app só abre a tela de aceitar. */
  termsPending: boolean;
  /** A verificação em duas etapas é obrigatória e a conta ainda não ativou: o app só abre a tela de ativar. */
  mfaPending: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly drafts = inject(DraftStore);
  private readonly offlineStore = inject(OfflineStore);
  private readonly i18n = inject(I18n);
  private readonly base = `${environment.apiBaseUrl}/auth`;
  private readonly noRefresh = () => new HttpContext().set(SKIP_AUTH_REFRESH, true);

  /** Só na memória: uma falha de XSS não acha o token salvo no aparelho. A sessão continua pelo cookie HttpOnly. */
  private readonly token = signal<string | null>(null);
  private refreshInFlight: Observable<string> | null = null;
  /**
   * Modo offline: abriu o app sem internet com uma sessão aberta neste aparelho. Sem token (nada vai ao servidor),
   * o app mostra o que está guardado aqui (OfflineStore, rascunhos) e renova a sessão quando a rede volta.
   */
  private readonly offlineUser = signal<SessionUser | null>(null);

  readonly accessToken = this.token.asReadonly();
  readonly offline = computed(() => this.token() === null && this.offlineUser() !== null);
  readonly isAuthenticated = computed(() => this.token() !== null || this.offlineUser() !== null);
  readonly user = computed<SessionUser | null>(() => decodeUser(this.token()) ?? this.offlineUser());

  constructor() {
    window.addEventListener('online', () => void this.leaveOffline());
  }

  /**
   * Ao abrir o app: retoma a sessão pelo cookie HttpOnly (renovando o token de acesso). Sem sessão, segue como
   * visitante. Sem internet, com uma sessão aberta neste aparelho: entra no modo offline.
   */
  async restore(): Promise<void> {
    if (!sessionHint.present()) {
      return;
    }
    try {
      await firstValueFrom(this.refresh());
    } catch (error) {
      const remembered = isNetworkError(error) ? lastUser.read() : null;
      if (remembered) {
        this.offlineUser.set(remembered);
      } else {
        this.setToken(null);
      }
    }
  }

  /** A rede voltou no modo offline: renova a sessão; se ela acabou enquanto isso, volta ao login (rascunhos ficam). */
  private async leaveOffline(): Promise<void> {
    if (!this.offlineUser()) {
      return;
    }
    try {
      await firstValueFrom(this.refresh());
    } catch (error) {
      if (!isNetworkError(error)) {
        await this.logout({ keepDrafts: true, reason: 'sessao' });
      }
    }
  }

  /** Token novo com os dados de agora (ex.: depois de ativar a verificação em duas etapas). */
  async reloadSession(): Promise<void> {
    await firstValueFrom(this.refresh());
  }

  /** `captchaToken`: o desafio anti-robô resolvido, quando o servidor pediu (`captcha_required`). */
  async login(email: string, password: string, captchaToken?: string): Promise<void> {
    const body = captchaToken ? { email, password, captchaToken } : { email, password };
    const session = await firstValueFrom(
      this.http.post<SessionResponse>(`${this.base}/login`, body, { context: this.noRefresh() }),
    );
    this.open(session);
  }

  register(request: RegisterRequest): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.base}/register`, request, { context: this.noRefresh() }));
  }

  forgotPassword(email: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/forgot-password`, { email }, { context: this.noRefresh() }),
    );
  }

  resetPassword(token: string, password: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/reset-password`, { token, password }, { context: this.noRefresh() }),
    );
  }

  /** Novo código para confirmar o e-mail (o servidor responde igual, exista ou não a conta). */
  resendVerification(email: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/resend-verification`, { email }, { context: this.noRefresh() }),
    );
  }

  verifyEmail(email: string, code: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/verify-email`, { email, code }, { context: this.noRefresh() }),
    );
  }

  /** Segunda etapa do login: o código (app, e-mail ou recuperação) do desafio abre a sessão. */
  async verifyMfa(challenge: string, code: string): Promise<void> {
    const session = await firstValueFrom(
      this.http.post<SessionResponse>(`${this.base}/mfa/verify`, { challenge, code }, { context: this.noRefresh() }),
    );
    this.open(session);
  }

  /** Segunda etapa por e-mail: manda o código. */
  sendMfaEmail(challenge: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(`${this.base}/mfa/email`, { challenge }, { context: this.noRefresh() }),
    );
  }

  /**
   * Troca o código de uso único do login com Google pela sessão. No app Android, junto vai o segredo guardado ao
   * começar o login (sem ele, o servidor não aceita o código que voltou pelo endereço do app).
   */
  async exchangeGoogleCode(code: string): Promise<void> {
    const verifier = takeAppVerifier();
    const body = verifier ? { code, verifier } : { code };
    const session = await firstValueFrom(
      this.http.post<SessionResponse>(`${this.base}/google/exchange`, body, { context: this.noRefresh() }),
    );
    this.open(session);
    this.sendSignupOrigin();
  }

  /**
   * Cadastro pelo Google: a origem do link (utm) vai logo depois do primeiro login. Conta antiga o servidor ignora;
   * falha não atrapalha a entrada.
   */
  private sendSignupOrigin(): void {
    const origin = readSignupOrigin();
    if (!origin) {
      return;
    }
    clearSignupOrigin();
    firstValueFrom(this.http.post<void>(`${environment.apiBaseUrl}/me/signup-origin`, origin)).catch(() => undefined);
  }

  /**
   * Data de nascimento (idade mínima), nome de usuário e aceite dos termos de quem entrou pelo Google; o token novo
   * já libera o app.
   */
  async completeProfile(birthDate: string, username: string | null, acceptTerms: boolean): Promise<void> {
    const session = await firstValueFrom(
      this.http.post<SessionResponse>(`${environment.apiBaseUrl}/profile/complete`, { birthDate, username, acceptTerms }),
    );
    this.open(session);
  }

  /** O CPF de quem ainda não tem: o servidor confere com a data de nascimento e devolve o token novo. */
  async attachDocument(cpf: string): Promise<void> {
    const session = await firstValueFrom(
      this.http.post<SessionResponse>(`${environment.apiBaseUrl}/profile/document`, { cpf }),
    );
    this.open(session);
  }

  /** Versão nova dos termos: o aceite devolve o token novo, já liberado. */
  async acceptTerms(): Promise<void> {
    const session = await firstValueFrom(
      this.http.post<SessionResponse>(`${environment.apiBaseUrl}/profile/accept-terms`, {}),
    );
    this.open(session);
  }

  /** Com {@code invite}, cria a conta pelo Google (beta fechado); sem, entra numa conta que já existe. */
  loginWithGoogle(invite?: string): void {
    const query = new URLSearchParams();
    if (invite) {
      query.set('invite', invite);
    }
    void startGoogle(query);
  }

  /** Se o beta está fechado (cadastro só com convite) e a versão em vigor dos termos. */
  config(): Promise<{ inviteRequired: boolean; termsVersion: string }> {
    return firstValueFrom(
      this.http.get<{ inviteRequired: boolean; termsVersion: string }>(`${this.base}/config`, { context: this.noRefresh() }),
    );
  }

  /** Confere o convite sem gastar (antes de mandar para o Google). */
  async inviteValid(code: string): Promise<boolean> {
    const result = await firstValueFrom(
      this.http.post<{ valid: boolean }>(`${this.base}/invite/check`, { code }, { context: this.noRefresh() }),
    );
    return result.valid;
  }

  /**
   * Renova o token uma única vez mesmo com várias requisições recebendo 401 ao mesmo tempo
   * (comum ao reabrir o app no celular depois de horas).
   */
  refresh(): Observable<string> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.http
        .post<SessionResponse>(`${this.base}/refresh`, {}, { context: this.noRefresh() })
        .pipe(
          tap((session) => this.open(session)),
          map((session) => session.accessToken),
          finalize(() => (this.refreshInFlight = null)),
          shareReplay(1),
        );
    }
    return this.refreshInFlight;
  }

  /**
   * Sai da conta. Quando a pessoa pede, o texto que o editor guardou no aparelho é apagado junto (aparelho
   * compartilhado); se houver texto que ainda não chegou ao servidor, pergunta antes. Quando a sessão expira sozinha
   * (`keepDrafts`), o rascunho fica: a pessoa entra de novo e o editor envia o que faltava.
   */
  async logout(options: { keepDrafts?: boolean; reason?: 'inatividade' | 'sessao' } = {}): Promise<void> {
    if (!options.keepDrafts && (await this.drafts.pendingCount()) > 0 && !confirm(this.i18n.t('common.unsyncedSignOut'))) {
      return;
    }
    try {
      // O cookie vai junto: o servidor encerra a sessão e apaga o cookie
      await firstValueFrom(this.http.post<void>(`${this.base}/logout`, {}, { context: this.noRefresh() }));
    } catch {
      // sessão já inválida no servidor: basta limpar localmente
    } finally {
      this.clearSession();
      await this.router.navigate(['/login'], options.reason ? { queryParams: { motivo: options.reason } } : {});
      if (!options.keepDrafts) {
        await this.drafts.clear();
        // O que ficou guardado para o modo offline (livros, capítulos criados sem rede) sai junto
        await this.offlineStore.clear();
      }
    }
  }

  clearSession(): void {
    this.setToken(null);
    this.offlineUser.set(null);
    lastUser.clear();
  }

  /** Sessão aberta ou renovada: o token e o idioma da conta. */
  private open(session: SessionResponse): void {
    this.setToken(session.accessToken);
    this.offlineUser.set(null);
    lastUser.write(this.user());
    this.i18n.adoptAccount(session.user?.locale);
  }

  private setToken(token: string | null): void {
    sessionHint.write(token !== null);
    this.token.set(token);
  }
}

/**
 * Começa o login com Google. No app Android, abre no navegador do celular com a prova do aparelho
 * (`app_challenge`); a volta vem pelo endereço do app. No navegador, segue na mesma aba.
 */
export async function startGoogle(query: URLSearchParams): Promise<void> {
  const base = environment.authBaseUrl || window.location.origin;
  if (insideAndroidApp()) {
    query.set('app_challenge', await newAppChallenge());
    await openInPhoneBrowser(`${base}/oauth2/authorization/google?${query}`);
    return;
  }
  const search = query.toString();
  window.location.href = `${base}/oauth2/authorization/google${search ? `?${search}` : ''}`;
}

/**
 * A conta da última sessão neste aparelho (id e nome, sem token), para o modo offline. Só conta sem nada pendente
 * (cadastro, CPF, termos, verificação): essas telas precisam do servidor. Apagada ao sair da conta.
 */
const LAST_USER_KEY = 'booksmith.lastUser';
const lastUser = {
  read(): SessionUser | null {
    try {
      const raw = localStorage.getItem(LAST_USER_KEY);
      return raw ? (JSON.parse(raw) as SessionUser) : null;
    } catch {
      return null;
    }
  },
  write(user: SessionUser | null): void {
    try {
      const ready = user && !user.profilePending && !user.documentPending && !user.termsPending && !user.mfaPending;
      if (ready) {
        const { id, username, displayName } = user;
        localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id, username, displayName, profilePending: false,
          documentPending: false, termsPending: false, mfaPending: false }));
      } else {
        localStorage.removeItem(LAST_USER_KEY);
      }
    } catch {
      // modo privado: só não abre offline
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(LAST_USER_KEY);
    } catch {
      // idem
    }
  },
};

function decodeUser(token: string | null): SessionUser | null {
  if (!token) {
    return null;
  }
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)));
    const claims = JSON.parse(json) as { sub: string; username?: string; name?: string; pending?: string | null };
    return {
      id: claims.sub,
      username: claims.username ?? '',
      displayName: claims.name || claims.username || translate('account.authService.escritor'),
      profilePending: claims.pending === 'profile',
      documentPending: claims.pending === 'document',
      termsPending: claims.pending === 'terms',
      mfaPending: claims.pending === 'mfa',
    };
  } catch {
    return null;
  }
}
