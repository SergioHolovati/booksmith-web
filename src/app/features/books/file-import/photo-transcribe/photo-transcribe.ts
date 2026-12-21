import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressBarModule } from 'primeng/progressbar';
import { TextareaModule } from 'primeng/textarea';
import { AssistApi } from '../../../../core/api/assist.api';
import { translate } from '../../../../core/i18n/i18n';
import { PaidFeatureComponent } from '../../../../shared/paid-feature/paid-feature';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { problemMessage } from '../../../../core/api/problem';
import { batches, shrinkPhoto } from './shrink-photo';

interface Photo {
  file: File;
  /** A miniatura (endereço local da foto, liberado ao tirar a foto da lista). */
  url: string;
}

/** Até quantas fotos de uma vez (o caderno inteiro costuma caber). */
export const MAX_PHOTOS = 60;

/**
 * Fotos de um caderno (ou de folhas impressas) viram texto com a IA: a pessoa escolhe as fotos na ordem das páginas,
 * o app reduz cada uma e manda em lotes; o texto volta para ela conferir e corrigir antes de importar. O que sai daqui
 * (`text`) entra pelo mesmo caminho do arquivo .md: os títulos ("# ") dividem os poemas ou capítulos.
 */
@Component({
  selector: 'app-photo-transcribe',
  standalone: true,
  imports: [FormsModule, ButtonModule, MessageModule, ProgressBarModule, TextareaModule, TPipe, PaidFeatureComponent],
  templateUrl: './photo-transcribe.html',
  styleUrl: './photo-transcribe.scss',
})
export class PhotoTranscribeComponent {
  private readonly assist = inject(AssistApi);

  readonly bookId = input.required<string>();
  readonly poetry = input(false);
  /** O texto conferido, pronto para importar. */
  readonly text = output<string>();

  readonly photos = signal<Photo[]>([]);
  readonly reading = signal<{ done: number; total: number } | null>(null);
  readonly transcript = signal<string | null>(null);
  readonly doubts = signal<string[]>([]);
  readonly error = signal<string | null>(null);
  readonly maxPhotos = MAX_PHOTOS;
  readonly uses = computed(() => batches(this.photos()).length);
  readonly progress = computed(() => {
    const r = this.reading();
    return r && r.total ? Math.round((r.done / r.total) * 100) : 0;
  });

  constructor() {
    void this.assist.ensureStatus();
  }

  readonly aiEnabled = computed(() => !!this.assist.status()?.enabled);
  /** No Grátis as fotos do caderno não abrem (a API recusa com 402). */
  readonly paidOnly = computed(() => this.assist.status()?.writerTools === false);
  readonly remaining = computed(() => this.assist.status()?.remaining ?? 0);

  onPhotos(event: Event): void {
    const input = event.target as HTMLInputElement;
    const chosen = Array.from(input.files ?? []).filter(
      (f) => f.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(f.name),
    );
    input.value = '';
    this.error.set(null);
    const room = MAX_PHOTOS - this.photos().length;
    if (chosen.length > room) {
      this.error.set(translate('books.photoTranscribe.maximoDeFotos', { p0: MAX_PHOTOS }));
    }
    const added = chosen
      .slice(0, Math.max(0, room))
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    this.photos.update((list) => [...list, ...added]);
  }

  remove(index: number): void {
    const photo = this.photos()[index];
    if (photo) {
      URL.revokeObjectURL(photo.url);
    }
    this.photos.update((list) => list.filter((_, i) => i !== index));
  }

  move(index: number, delta: number): void {
    this.photos.update((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) {
        return list;
      }
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  /** Reduz as fotos e manda em lotes; o texto de cada lote entra na ordem. */
  async transcribe(): Promise<void> {
    const photos = this.photos().map((p) => p.file);
    if (!photos.length) {
      return;
    }
    this.error.set(null);
    this.reading.set({ done: 0, total: photos.length });
    const texts: string[] = [];
    const doubts: string[] = [];
    try {
      for (const batch of batches(photos)) {
        const shrunk = await Promise.all(batch.map((photo) => shrinkPhoto(photo)));
        const result = await firstValueFrom(this.assist.transcribe(this.bookId(), shrunk));
        if (result.text.trim()) {
          texts.push(result.text.trim());
        }
        doubts.push(...result.doubts);
        this.reading.update((r) => (r ? { ...r, done: r.done + batch.length } : r));
      }
    } catch (error) {
      this.error.set(
        error instanceof Error && !('status' in error)
          ? translate('books.photoTranscribe.fotoNaoAbriu')
          : problemMessage(error, translate('books.photoTranscribe.naoConseguiLer')),
      );
    } finally {
      this.reading.set(null);
    }
    if (texts.length) {
      this.transcript.set(texts.join('\n\n'));
      this.doubts.set([...new Set(doubts)]);
    }
  }

  confirm(): void {
    const text = this.transcript()?.trim();
    if (text) {
      this.text.emit(text);
    }
  }

  startOver(): void {
    this.transcript.set(null);
    this.doubts.set([]);
    this.error.set(null);
  }
}
