import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PlanName } from './plan.api';

/** Uma dica "Você sabia que...": `mine` = já está no plano da pessoa; senão `planLabel` diz de qual plano é. */
export interface Tip {
  id: string;
  text: string;
  /** Artigo da ajuda (`/ajuda/:help`), quando há. */
  help: string | null;
  mine: boolean;
  plan: PlanName;
  planLabel: string;
}

export interface TipsState {
  /** Dicas ao abrir o app. */
  enabled: boolean;
  /** Newsletter quinzenal por e-mail. */
  newsletter: boolean;
  tips: Tip[];
}

export interface TipsChoices {
  enabled?: boolean;
  newsletter?: boolean;
  /** Onde a pessoa aceitou a newsletter. */
  source?: 'popup' | 'profile';
}

@Injectable({ providedIn: 'root' })
export class TipsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/me/tips`;

  get(): Observable<TipsState> {
    return this.http.get<TipsState>(this.base);
  }

  save(choices: TipsChoices): Observable<TipsState> {
    return this.http.put<TipsState>(this.base, choices);
  }
}
