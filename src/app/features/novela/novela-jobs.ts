import { Injectable, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { Observable, firstValueFrom } from 'rxjs';

import { ImageJob, ImageJobKind, NovelaApi } from '../../core/api/novela.api';
import { translate } from '../../core/i18n/i18n';
import type { TranslationKey } from '../../core/i18n/types';

/** De quanto em quanto tempo a fila é consultada enquanto há imagem sendo gerada. */
export const JOBS_POLL_MS = 4000;

const READY: Record<ImageJobKind, TranslationKey> = {
  sheet: 'ai.novelaJobs.folhaPronta',
  faces: 'ai.novelaJobs.rostosProntos',
  world: 'ai.novelaJobs.cenarioPronto',
  frame: 'ai.novelaJobs.quadroPronto',
};

/**
 * A fila das imagens da novela (05/12/2026): a folha, os rostos, a folha do cenário e o quadro saem em segundo plano.
 * Pedir volta na hora; enquanto houver imagem sendo gerada, a fila é consultada e, quando cada uma termina, avisa
 * (pronta, na revisão da equipe ou recusada) em qualquer tela e sobe {@link finished} para as telas da novela
 * recarregarem. Vive na raiz: sair da página não perde o aviso.
 */
@Injectable({ providedIn: 'root' })
export class NovelaImageJobs {
  private readonly api = inject(NovelaApi);
  private readonly toast = inject(MessageService);

  /** As em andamento e as terminadas há pouco, do livro aberto. */
  readonly jobs = signal<ImageJob[]>([]);
  /** As imagens atuais da novela que esperam a revisão da equipe. */
  readonly inReview = signal<ReadonlySet<string>>(new Set());
  /** Sobe a cada imagem que termina (pronta ou não): as telas recarregam o que mostram. */
  readonly finished = signal(0);

  private bookId: string | null = null;
  /** As terminadas que já foram avisadas (ou que já estavam terminadas ao abrir o livro). */
  private readonly announced = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** Abre a fila do livro: as que já tinham terminado não são avisadas de novo. */
  watch(bookId: string): void {
    if (this.bookId === bookId) {
      return;
    }
    this.stop();
    this.bookId = bookId;
    this.jobs.set([]);
    this.inReview.set(new Set());
    this.announced.clear();
    void this.refresh(true);
  }

  /** Manda o pedido e põe na fila; o erro de conferência (cota, ficha, palavras) volta para quem chamou. */
  async start(bookId: string, request: Observable<ImageJob>): Promise<ImageJob> {
    this.watch(bookId);
    const job = await firstValueFrom(request);
    this.jobs.update((all) => [...all.filter((j) => j.id !== job.id), job]);
    this.schedule();
    return job;
  }

  running(kind: ImageJobKind, targetId: string): boolean {
    return this.jobs().some((j) => j.status === 'running' && j.kind === kind && j.targetId === targetId);
  }

  /** Quantas imagens deste tipo estão sendo geradas. */
  runningOf(kind: ImageJobKind): number {
    return this.jobs().filter((j) => j.status === 'running' && j.kind === kind).length;
  }

  reviewing(imageId: string | null | undefined): boolean {
    return !!imageId && this.inReview().has(imageId);
  }

  async refresh(silent = false): Promise<void> {
    const bookId = this.bookId;
    if (!bookId) {
      return;
    }
    try {
      const status = await firstValueFrom(this.api.jobs(bookId));
      if (bookId !== this.bookId) {
        return;
      }
      this.jobs.set(status.jobs);
      this.inReview.set(new Set(status.inReview));
      let ended = 0;
      for (const job of status.jobs) {
        if (job.status !== 'running' && !this.announced.has(job.id)) {
          this.announced.add(job.id);
          ended++;
          if (!silent) {
            this.announce(job);
          }
        }
      }
      if (ended && !silent) {
        this.finished.update((n) => n + 1);
      }
    } catch {
      // Sem rede agora: tenta de novo na próxima volta.
    }
    this.schedule();
  }

  private announce(job: ImageJob): void {
    if (job.status === 'failed') {
      this.toast.add({ severity: 'error', summary: translate('ai.novelaJobs.naoSaiu'),
        detail: job.error ?? translate('ai.novelaJobs.tenteDeNovo'), life: 10000 });
    } else if (job.inReview) {
      this.toast.add({ severity: 'warn', summary: translate('ai.novelaJobs.emRevisao'),
        detail: translate('ai.novelaJobs.emRevisaoDetalhe'), life: 10000 });
    } else {
      this.toast.add({ severity: 'success', summary: translate(READY[job.kind]), life: 4000 });
    }
  }

  private schedule(): void {
    if (this.timer || !this.jobs().some((j) => j.status === 'running')) {
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.refresh();
    }, JOBS_POLL_MS);
  }

  private stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
