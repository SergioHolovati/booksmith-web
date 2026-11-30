import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Estilo visual da novela (o mesmo para todos os personagens e cenas). */
export type NovelaStyle = 'anime' | 'realistic' | 'render3d' | 'watercolor' | 'comic';

export interface CastMember {
  characterId: string;
  name: string;
  /** O que falta na ficha para o vídeo (nomes da tela); vazio = completa. */
  missing: string[];
  sheetImageId: string | null;
  sheetUrl: string | null;
  /** O autor aprovou a folha: é ela que o vídeo vai usar. */
  approved: boolean;
}

export interface Novela {
  bookId: string;
  title: string;
  /** null até o autor escolher. */
  style: NovelaStyle | null;
  cast: CastMember[];
}

@Injectable({ providedIn: 'root' })
export class NovelaApi {
  private readonly http = inject(HttpClient);

  private base(bookId: string): string {
    return `${environment.apiBaseUrl}/books/${bookId}/novela`;
  }

  /** Se a conta vê a novela (fica fechada enquanto o vídeo é testado). */
  access(): Observable<{ enabled: boolean }> {
    return this.http.get<{ enabled: boolean }>(`${environment.apiBaseUrl}/novela/access`);
  }

  get(bookId: string): Observable<Novela> {
    return this.http.get<Novela>(this.base(bookId));
  }

  setStyle(bookId: string, style: NovelaStyle): Observable<Novela> {
    return this.http.put<Novela>(this.base(bookId), { style });
  }

  /** Gera a folha de referência (leva alguns segundos e conta na cota semanal de ilustrações). */
  generateSheet(bookId: string, characterId: string): Observable<CastMember> {
    return this.http.post<CastMember>(`${this.base(bookId)}/cast/${characterId}/sheet`, null);
  }

  approve(bookId: string, characterId: string, approved: boolean): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/cast/${characterId}/approval`, { approved });
  }
}
