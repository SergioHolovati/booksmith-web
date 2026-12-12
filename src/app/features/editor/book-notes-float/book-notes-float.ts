import { Component, ElementRef, computed, effect, inject, input, model, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TextareaModule } from 'primeng/textarea';

import { BookNote } from '../../../core/api/book-notes.api';
import { TPipe } from '../../../core/i18n/t.pipe';
import { since } from '../../../core/util/relative-time';
import { BookNotesStore } from '../../books/book-notes/book-notes-store';
import { NoteOwner, noteOwner, noteSourceLabel } from '../../books/book-notes/book-notes';

/** Onde o painel ficou e se estava aberto: volta assim no próximo capítulo (ou depois de recarregar). */
export interface FloatPlace {
  open: boolean;
  x: number | null;
  y: number | null;
}

export const FLOAT_KEY = 'booksmith.bookNotesFloat';
const MARGIN = 8;

export function readPlace(storage: Pick<Storage, 'getItem'> | null): FloatPlace {
  try {
    const saved = JSON.parse(storage?.getItem(FLOAT_KEY) ?? 'null') as Partial<FloatPlace> | null;
    return {
      open: saved?.open === true,
      x: typeof saved?.x === 'number' ? saved.x : null,
      y: typeof saved?.y === 'number' ? saved.y : null,
    };
  } catch {
    return { open: false, x: null, y: null };
  }
}

/** Mantém o painel inteiro dentro da tela (a janela pode ter diminuído desde a última vez). */
export interface Size {
  width: number;
  height: number;
}

export function clampPlace(at: { x: number; y: number }, panel: Size, view: Size): { x: number; y: number } {
  return {
    x: Math.min(Math.max(MARGIN, at.x), Math.max(MARGIN, view.width - panel.width - MARGIN)),
    y: Math.min(Math.max(MARGIN, at.y), Math.max(MARGIN, view.height - panel.height - MARGIN)),
  };
}

/** A nota com o trecho do texto em cima, entre aspas, como as notas da revisão da IA. */
export function noteWithQuote(quote: string | null, body: string): string {
  const text = body.trim();
  const cited = quote?.replace(/\s+/g, ' ').trim();
  return cited ? `“${cited.length > 300 ? `${cited.slice(0, 300)}…` : cited}”\n\n${text}` : text;
}

export type FloatFilter = 'book' | 'chapter';

/**
 * As notas do livro inteiro num painel que flutua sobre o editor: dá para escrever com ele aberto. No computador,
 * arrasta pelo topo; no celular, fica embaixo, acima da barra de formatação. Lembra onde ficou e se estava aberto.
 */
@Component({
  selector: 'app-book-notes-float',
  imports: [TPipe, FormsModule, RouterLink, ButtonModule, ProgressSpinnerModule, TextareaModule],
  providers: [BookNotesStore],
  templateUrl: './book-notes-float.html',
  styleUrl: './book-notes-float.scss',
  host: { '[class.open]': 'visible()' },
})
export class BookNotesFloatComponent {
  private readonly store = inject(BookNotesStore);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly newField = viewChild<ElementRef<HTMLTextAreaElement>>('newField');

  readonly bookId = input.required<string>();
  readonly chapterId = input<string | null>(null);
  /** Notas presas a trechos deste capítulo (as antigas, do painel do capítulo). */
  readonly anchoredCount = input(0);
  readonly visible = model(false);
  readonly openAnchored = output<void>();

  readonly notes = this.store.notes;
  readonly loading = this.store.loading;
  readonly error = this.store.error;
  readonly busy = this.store.busy;
  readonly confirmingClear = this.store.confirmingClear;
  /** Minhas notas ou as da IA, separadas como na página de notas. */
  readonly owner = signal<NoteOwner>('author');
  readonly filter = signal<FloatFilter>('book');
  /** As notas da aba aberta, do livro todo. */
  readonly ofOwner = computed(() => this.notes().filter((n) => noteOwner(n) === this.owner()));
  readonly shown = computed(() => {
    const chapter = this.chapterId();
    return this.filter() === 'chapter' ? this.ofOwner().filter((n) => n.chapterId === chapter) : this.ofOwner();
  });
  readonly chapterCount = computed(() => this.ofOwner().filter((n) => n.chapterId === this.chapterId()).length);
  readonly mineCount = computed(() => this.notes().filter((n) => noteOwner(n) === 'author').length);
  readonly aiCount = computed(() => this.notes().length - this.mineCount());
  /** O trecho selecionado quando a nota foi pedida pela barra. */
  readonly quote = signal<string | null>(null);
  readonly editing = signal<string | null>(null);
  readonly place = signal<{ x: number; y: number } | null>(null);

  newBody = '';
  editBody = '';
  private loadedFor: string | null = null;
  private drag: { dx: number; dy: number } | null = null;

  constructor() {
    const saved = readPlace(this.storage());
    if (saved.x !== null && saved.y !== null) {
      this.place.set({ x: saved.x, y: saved.y });
    }
    if (saved.open) {
      queueMicrotask(() => this.visible.set(true));
    }
    effect(() => {
      const open = this.visible();
      const bookId = this.bookId();
      if (open && this.loadedFor !== bookId) {
        this.loadedFor = bookId;
        void this.store.load(bookId);
      }
      this.remember();
    });
  }

  /** Abre com uma nota nova; com trecho, ele vai citado no começo da nota. */
  startNew(quote: string | null): void {
    this.quote.set(quote?.trim() || null);
    this.editing.set(null);
    this.owner.set('author');
    this.visible.set(true);
    setTimeout(() => this.newField()?.nativeElement.focus(), 0);
  }

  close(): void {
    this.visible.set(false);
  }

  reload(): void {
    void this.store.load(this.bookId());
  }

  async add(): Promise<void> {
    if (await this.store.add(null, noteWithQuote(this.quote(), this.newBody), this.chapterId())) {
      this.newBody = '';
      this.quote.set(null);
    }
  }

  startEdit(note: BookNote): void {
    this.editing.set(note.id);
    this.editBody = note.body;
  }

  async saveEdit(note: BookNote): Promise<void> {
    if (await this.store.save(note, note.title ?? '', this.editBody)) {
      this.editing.set(null);
    }
  }

  togglePin(note: BookNote): Promise<boolean> {
    return this.store.togglePin(note);
  }

  clearAi(): Promise<boolean> {
    return this.store.clearAi();
  }

  remove(note: BookNote): Promise<boolean> {
    return this.store.remove(note);
  }

  sourceLabel(note: BookNote): string {
    return noteSourceLabel(note.source);
  }

  ago(note: BookNote): string {
    return since(new Date(note.createdAt));
  }

  // ===== Arrastar (computador) =====

  startDrag(event: PointerEvent): void {
    const panel = this.panel()?.nativeElement;
    if (!panel || event.button !== 0 || this.isSheet() || (event.target as HTMLElement).closest('button')) {
      return;
    }
    const box = panel.getBoundingClientRect();
    this.drag = { dx: event.clientX - box.left, dy: event.clientY - box.top };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  moveDrag(event: PointerEvent): void {
    const panel = this.panel()?.nativeElement;
    if (!this.drag || !panel) {
      return;
    }
    this.place.set(clampPlace({ x: event.clientX - this.drag.dx, y: event.clientY - this.drag.dy },
      { width: panel.offsetWidth, height: panel.offsetHeight }, { width: window.innerWidth, height: window.innerHeight }));
  }

  endDrag(): void {
    if (this.drag) {
      this.drag = null;
      this.remember();
    }
  }

  /** Celular: o painel é uma folha embaixo da tela, sem arrastar. */
  private isSheet(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches === true;
  }

  private remember(): void {
    const place = this.place();
    try {
      this.storage()?.setItem(FLOAT_KEY, JSON.stringify({ open: this.visible(), x: place?.x ?? null, y: place?.y ?? null }));
    } catch {
      // sem armazenamento, o painel só não lembra
    }
  }

  private storage(): Storage | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  }
}
