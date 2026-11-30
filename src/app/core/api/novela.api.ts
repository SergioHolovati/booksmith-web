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

/** Uma cena de 5 segundos: o que a câmera mostra, a narração (legenda), quem aparece, o quadro e o vídeo. */
export interface NovelaScene {
  id: string;
  position: number;
  description: string;
  narration: string | null;
  characterIds: string[];
  frameImageId: string | null;
  frameUrl: string | null;
  frameApproved: boolean;
  /** null (sem vídeo), queued (sendo feito), ready, failed ou moderated. */
  videoState: 'queued' | 'ready' | 'failed' | 'moderated' | null;
  videoUrl: string | null;
  videoError: string | null;
}

export interface NovelaEpisode {
  id: string;
  number: number;
  title: string;
  synopsis: string | null;
  approved: boolean;
  scenes: NovelaScene[];
}

export interface NovelaScript {
  episodes: NovelaEpisode[];
  /** O servidor tem o gerador de vídeo ligado. */
  videoEnabled: boolean;
  sceneSeconds: number;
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

  script(bookId: string): Observable<NovelaScript> {
    return this.http.get<NovelaScript>(`${this.base(bookId)}/script`);
  }

  /** Escreve (ou reescreve) o roteiro com IA: gasta um uso e leva alguns segundos. */
  writeScript(bookId: string, episodes: number): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/script`, { episodes });
  }

  editScene(bookId: string, sceneId: string, scene: Pick<NovelaScene, 'description' | 'narration' | 'characterIds'>):
    Observable<NovelaScene> {
    return this.http.put<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}`, scene);
  }

  /** O quadro do storyboard (conta como ilustração). */
  frame(bookId: string, sceneId: string): Observable<NovelaScene> {
    return this.http.post<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/frame`, null);
  }

  approveFrame(bookId: string, sceneId: string, approved: boolean): Observable<NovelaScene> {
    return this.http.put<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/frame/approval`, { approved });
  }

  /** Pede o vídeo da cena; fica pronto em alguns minutos (o app consulta o roteiro até lá). */
  video(bookId: string, sceneId: string): Observable<NovelaScene> {
    return this.http.post<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/video`, null);
  }

  approve(bookId: string, characterId: string, approved: boolean): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/cast/${characterId}/approval`, { approved });
  }
}
