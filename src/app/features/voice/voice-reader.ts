import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import { appLocale, translate } from '../../core/i18n/i18n';
import { chapterParagraphs, speechPieces } from './chapter-speech';

export type ReaderState = 'idle' | 'loading' | 'playing' | 'paused';

interface Speech {
  speak(utterance: SpeechSynthesisUtterance): void;
  cancel(): void;
  getVoices(): SpeechSynthesisVoice[];
  resume?(): void;
}

/** Se a fala não começa nesse tempo, o celular bloqueou (fala fora de um toque): pausa e pede um toque no play. */
const START_TIMEOUT_MS = 4000;

function speech(): Speech | null {
  const g = globalThis as { speechSynthesis?: Speech; SpeechSynthesisUtterance?: unknown };
  return g.speechSynthesis && g.SpeechSynthesisUtterance ? g.speechSynthesis : null;
}

/** A melhor voz do idioma: as neurais ("Natural", do Edge) e as do Google soam bem melhor que as do sistema. */
export function pickVoice(voices: readonly Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService'>[], lang: 'pt' | 'en') {
  const wanted = lang === 'en' ? ['en-US', 'en-GB', 'en'] : ['pt-BR', 'pt'];
  const score = (v: Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService'>): number => {
    const code = v.lang.replace('_', '-');
    const langScore = wanted.findIndex((w) => code === w || code.startsWith(`${w}-`) || code.startsWith(w));
    if (langScore < 0) {
      return -1;
    }
    const quality = /natural|neural/i.test(v.name) ? 3 : /google/i.test(v.name) ? 2 : v.localService ? 1 : 0;
    return (wanted.length - langScore) * 10 + quality;
  };
  return [...voices].filter((v) => score(v) >= 0).sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * Leitura em voz alta com a voz do próprio aparelho (sem custo, nada sai para o servidor do Booksmith). Lê os
 * capítulos pedidos em ordem, trecho por trecho; pausar, continuar, avançar e voltar de capítulo. Fica no app todo:
 * continua lendo ao trocar de página dentro do livro.
 */
@Injectable({ providedIn: 'root' })
export class VoiceReader {
  private readonly api = inject(ManuscriptApi);

  readonly state = signal<ReaderState>('idle');
  readonly bookId = signal<string | null>(null);
  readonly chapterNumber = signal<number | null>(null);
  readonly chapterTitle = signal('');
  /** O trecho sendo lido agora. */
  readonly passage = signal('');
  /** O celular bloqueou a fala automática: a barra pede um toque no play (que, por ser um toque, libera a voz). */
  readonly needsTap = signal(false);

  private queue: { id: string; number: number }[] = [];
  private chapterIndex = 0;
  private pieces: string[] = [];
  private pieceIndex = 0;
  /** Cada parada ou troca muda a geração: o fim de uma fala antiga (cancelada) não avança a leitura. */
  private generation = 0;
  private unlocked = false;
  private startTimer: ReturnType<typeof setTimeout> | null = null;

  supported(): boolean {
    return speech() !== null;
  }

  /**
   * Chamar dentro de um toque (o botão do microfone). No celular (Chrome do Android, Safari do iPhone) a voz só
   * fala se a primeira fala nasce de um toque; a leitura começa segundos depois (microfone, IA, capítulo), fora
   * dele, e o aparelho calava sem erro. Uma fala muda e vazia agora libera as próximas.
   */
  unlock(): void {
    const synth = speech();
    if (!synth || this.unlocked) {
      return;
    }
    this.unlocked = true;
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    synth.speak(silent);
  }

  /** Lê os capítulos {@code from} a {@code to} (1 = o primeiro da lista). */
  async read(bookId: string, chapterIds: string[], from: number, to: number): Promise<void> {
    this.stop();
    this.queue = chapterIds.slice(from - 1, to).map((id, i) => ({ id, number: from + i }));
    if (!this.queue.length || !this.supported()) {
      return;
    }
    this.bookId.set(bookId);
    this.chapterIndex = 0;
    await this.loadChapter();
  }

  pause(): void {
    if (this.state() !== 'playing') {
      return;
    }
    this.generation++;
    this.clearStartTimer();
    speech()?.cancel();
    this.state.set('paused');
  }

  resume(): void {
    if (this.state() !== 'paused') {
      return;
    }
    this.needsTap.set(false);
    this.state.set('playing');
    this.speakCurrent();
  }

  async next(): Promise<void> {
    if (this.state() === 'idle') {
      return;
    }
    if (this.chapterIndex + 1 >= this.queue.length) {
      this.stop();
      return;
    }
    this.chapterIndex++;
    await this.loadChapter();
  }

  /** Volta ao começo do capítulo; se já está no começo, ao capítulo anterior da leitura. */
  async previous(): Promise<void> {
    if (this.state() === 'idle') {
      return;
    }
    if (this.pieceIndex <= 1 && this.chapterIndex > 0) {
      this.chapterIndex--;
    }
    await this.loadChapter();
  }

  stop(): void {
    this.generation++;
    this.clearStartTimer();
    this.needsTap.set(false);
    speech()?.cancel();
    this.state.set('idle');
    this.queue = [];
    this.pieces = [];
    this.pieceIndex = 0;
    this.chapterNumber.set(null);
    this.chapterTitle.set('');
    this.passage.set('');
    this.bookId.set(null);
  }

  private async loadChapter(): Promise<void> {
    const generation = ++this.generation;
    speech()?.cancel();
    const item = this.queue[this.chapterIndex];
    this.state.set('loading');
    this.chapterNumber.set(item.number);
    try {
      const chapter = await firstValueFrom(this.api.getChapter(item.id));
      if (generation !== this.generation) {
        return;
      }
      const title = chapter.title?.trim() ?? '';
      this.chapterTitle.set(title);
      const heading = translate('editor.voice.capituloN', { p0: item.number }) + (title ? `: ${title}.` : '.');
      this.pieces = [heading, ...chapterParagraphs(chapter.content).flatMap((p) => speechPieces(p))];
      this.pieceIndex = 0;
      this.state.set('playing');
      this.speakCurrent();
    } catch {
      if (generation === this.generation) {
        this.stop();
      }
    }
  }

  private speakCurrent(): void {
    const synth = speech();
    if (!synth) {
      this.stop();
      return;
    }
    if (this.pieceIndex >= this.pieces.length) {
      void this.next();
      return;
    }
    const generation = ++this.generation;
    const text = this.pieces[this.pieceIndex];
    this.passage.set(text);
    const lang = appLocale().startsWith('en') ? 'en' : 'pt';
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'en' ? 'en-US' : 'pt-BR';
    const voice = pickVoice(synth.getVoices(), lang);
    if (voice) {
      utterance.voice = voice as SpeechSynthesisVoice;
    }
    utterance.onstart = () => this.clearStartTimer();
    utterance.onend = () => {
      if (generation === this.generation && this.state() === 'playing') {
        this.clearStartTimer();
        this.pieceIndex++;
        this.speakCurrent();
      }
    };
    utterance.onerror = (event) => {
      if (generation !== this.generation || event.error === 'interrupted' || event.error === 'canceled') {
        return;
      }
      if (event.error === 'not-allowed') {
        this.blocked(synth);
      } else {
        this.stop();
      }
    };
    // Chrome do Android às vezes fica "pausado" depois de um cancel e engole as falas seguintes.
    synth.resume?.();
    synth.speak(utterance);
    this.clearStartTimer();
    this.startTimer = setTimeout(() => {
      this.startTimer = null;
      if (generation === this.generation && this.state() === 'playing') {
        this.blocked(synth);
      }
    }, START_TIMEOUT_MS);
  }

  /** O aparelho não deixou falar: pausa no trecho atual e a barra pede um toque no play. */
  private blocked(synth: Speech): void {
    this.generation++;
    this.clearStartTimer();
    synth.cancel();
    this.state.set('paused');
    this.needsTap.set(true);
  }

  private clearStartTimer(): void {
    if (this.startTimer !== null) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
  }
}
