import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AskRequest,
  AskResult,
  CharacterSuggestions,
  Punctuation,
  Transcription,
  TimelineSuggestions,
  CoverIdeas,
  AssistStatus,
  BookTextFix,
  BookTextsApplied,
  BookTextsResult,
  ReviewAllowance,
  ReviewRequest,
  ReviewResult,
  ReviewStart,
  SuggestionRequest,
  SuggestionResult,
} from '../models/api.models';

/**
 * Sugestões de IA. O estado (ligada? quanto falta hoje?) é pedido uma vez e fica num sinal, para todos os
 * botões "Ideias da IA" da tela; cada pedido atualiza o que falta.
 */
/** O pedido do esqueleto: a ideia (vazia = a sinopse), quantos capítulos, a estrutura e pedidos soltos. */
/** A ação do comando por voz; {@code from}/{@code to} são capítulos (1 = o primeiro), null quando não usa. */
export interface VoiceCommandAnswer {
  action: 'read' | 'stop' | 'pause' | 'resume' | 'next' | 'previous' | 'open' | 'unknown';
  from: number | null;
  to: number | null;
}

export interface SkeletonRequest {
  premise: string;
  chapters: number;
  structure: string;
  wishes: string;
}

export interface PlannedChapter {
  title: string;
  plan: string;
}

/** {@code after}: quantos capítulos o livro já tem (os propostos vêm depois). */
export interface SkeletonResult {
  chapters: PlannedChapter[];
  note: string;
  after: number;
  remaining: number;
  preciseRemaining: number;
  model: string;
}

@Injectable({ providedIn: 'root' })
export class AssistApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;
  private loading: Promise<void> | null = null;

  readonly status = signal<AssistStatus | null>(null);

  /** Carrega o estado na primeira vez; falha = IA escondida (o resto da tela segue normal). */
  ensureStatus(): Promise<void> {
    this.loading ??= firstValueFrom(this.http.get<AssistStatus>(`${this.base}/assist/status`))
      .then((status) => this.status.set(status))
      .catch(() => {
        this.loading = null;
      });
    return this.loading;
  }

  suggest(request: SuggestionRequest): Observable<SuggestionResult> {
    return this.http.post<SuggestionResult>(`${this.base}/assist/suggestions`, request).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Revisa uma parte do capítulo; o app pede as seguintes com `nextBlock` até acabar. */
  ask(request: AskRequest): Observable<AskResult> {
    return this.http.post<AskResult>(`${this.base}/assist/ask`, request).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Temas de capa tirados de um capítulo (um uso de IA): o autor escolhe um no Estúdio. */
  coverIdeas(bookId: string, chapterId: string): Observable<CoverIdeas> {
    return this.http.post<CoverIdeas>(`${this.base}/assist/cover-ideas`, { bookId, chapterId }).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Montar o esqueleto com o modelo mais preciso: os próximos capítulos, com o plano de cada um. Nada é criado. */
  skeleton(bookId: string, request: SkeletonRequest): Observable<SkeletonResult> {
    return this.http.post<SkeletonResult>(`${this.base}/assist/books/${bookId}/skeleton`, request).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Quantos esqueletos ainda cabem na semana (0 no Grátis). */
  skeletonQuota(): Observable<{ remaining: number; paid: boolean }> {
    return this.http.get<{ remaining: number; paid: boolean }>(`${this.base}/assist/skeleton/quota`);
  }

  /** Linha do tempo pela IA: o livro todo ou só um personagem (um uso de IA; nenhum se o personagem não aparece). */
  suggestTimeline(bookId: string, characterId: string | null = null): Observable<TimelineSuggestions> {
    return this.http.post<TimelineSuggestions>(`${this.base}/assist/timeline`, { bookId, characterId }).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Pontuar o trecho ditado: só pontuação e maiúsculas (um uso de IA). */
  /** O texto de até 6 fotos (JPEG ou PNG, na ordem das páginas) para importar no livro: um uso de IA. */
  transcribe(bookId: string, photos: Blob[]): Observable<Transcription> {
    const form = new FormData();
    photos.forEach((photo, i) => form.append('photos', photo, `foto-${i + 1}.jpg`));
    return this.http
      .post<Transcription>(`${this.base}/assist/transcribe`, form, { params: { bookId } })
      .pipe(tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))));
  }

  /** Comando por voz em frase livre: a ação e os capítulos (fora da cota de IA; nada muda no livro). */
  voiceCommand(bookId: string, text: string, current: number | null): Observable<VoiceCommandAnswer> {
    return this.http.post<VoiceCommandAnswer>(`${this.base}/assist/voice-command`, { bookId, text, current });
  }

  punctuate(paragraphs: string[]): Observable<Punctuation> {
    return this.http.post<Punctuation>(`${this.base}/assist/punctuate`, { paragraphs }).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Personagens do livro que ainda não têm ficha (um uso de IA; nenhum se não houver nome novo). */
  suggestCharacters(bookId: string): Observable<CharacterSuggestions> {
    return this.http.post<CharacterSuggestions>(`${this.base}/assist/characters`, { bookId }).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Sinopse, "sobre o autor" e fichas sem IA: ortografia, formatação e nomes que divergem da história. */
  checkBookTexts(bookId: string): Observable<BookTextsResult> {
    return this.http.post<BookTextsResult>(`${this.base}/assist/book-texts/check`, { bookId });
  }

  /** Os mesmos textos contra a história, com IA (gasta um uso): fatos que divergem. */
  compareBookTexts(bookId: string): Observable<BookTextsResult> {
    return this.http.post<BookTextsResult>(`${this.base}/assist/book-texts/compare`, { bookId }).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  /** Aplica as correções marcadas na sinopse, no "sobre o autor" e nas fichas. */
  applyBookTexts(bookId: string, fixes: BookTextFix[]): Observable<BookTextsApplied> {
    return this.http.post<BookTextsApplied>(`${this.base}/assist/book-texts/apply`, { bookId, fixes });
  }

  /** Abre a revisão com IA do capítulo: gasta um uso da cota. */
  /** `rewrite` abre o "Melhorar o capítulo"; sem `kind`, as cinco revisões com IA. */
  /** O que resta na semana da IA mais precisa e as palavras do autor no capítulo. */
  reviewAllowance(bookId: string, chapterId: string): Observable<ReviewAllowance> {
    return this.http.get<ReviewAllowance>(`${this.base}/assist/review/allowance`, { params: { bookId, chapterId } });
  }

  startReview(bookId: string, chapterId: string, kind: 'rewrite' | 'chapter' | null = null): Observable<ReviewStart> {
    return this.http.post<ReviewStart>(`${this.base}/assist/review/start`, { bookId, chapterId, kind }).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }

  review(request: ReviewRequest): Observable<ReviewResult> {
    return this.http.post<ReviewResult>(`${this.base}/assist/review`, request).pipe(
      tap((result) => this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }
}
