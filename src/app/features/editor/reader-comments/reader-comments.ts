import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import type { Editor } from '@tiptap/core';
import { DrawerModule } from 'primeng/drawer';
import { firstValueFrom } from 'rxjs';

import { ReaderComment, ShelfApi } from '../../../core/api/shelf.api';
import { TPipe } from '../../../core/i18n/t.pipe';

/** Onde está, no texto do editor, o bloco com este id (o parágrafo comentado); null se saiu do texto. */
export function blockPosition(editor: Editor, blockId: string): number | null {
  let found: number | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) {
      return false;
    }
    if (node.attrs['id'] === blockId) {
      found = pos + 1;
      return false;
    }
    return true;
  });
  return found;
}

/**
 * Os comentários dos leitores da Estante neste capítulo, dentro do editor: o autor lê enquanto revisa e toca no trecho
 * para ir ao parágrafo. Só leitura (responder e apagar ficam na Estante). O botão só aparece se houver comentários.
 */
@Component({
  selector: 'app-reader-comments',
  imports: [TPipe, DatePipe, DrawerModule],
  template: `
    <p-drawer [visible]="visible()" (visibleChange)="visible.set($event)" position="right" [header]="'editor.readerComments.oQueOsLeitores' | t"
      [style]="{ width: 'min(420px, 100vw)' }">
      <p class="muted small intro">{{ 'editor.readerComments.comentariosDesteCapituloNa' | t }}</p>
      <ul class="list" data-editor-reader-comments>
        @for (m of comments(); track m.id) {
          <li class="item" [class.fresh]="m.fresh" [attr.data-reader-comment]="m.id">
            @if (m.fresh) { <span class="fresh-tag">{{ 'editor.readerComments.novo' | t }}</span> }
            @if (m.quote) {
              @let inText = m.blockId !== null && hasBlock(m.blockId);
              <button type="button" class="quote" [disabled]="!inText" (click)="goTo(m)"
                [attr.aria-label]="('editor.readerComments.irParaOTrecho' | t) + m.quote">“{{ m.quote }}”</button>
              @if (!inText) { <span class="small muted">{{ 'editor.readerComments.esseParagrafoNaoEsta' | t }}</span> }
            }
            <p class="body">{{ m.body }}</p>
            <small class="muted">{{ m.authorName ?? ('editor.readerComments.leitor' | t) }} · {{ m.createdAt | date: 'dd/MM/yyyy HH:mm' }}</small>
          </li>
        }
      </ul>
    </p-drawer>
  `,
  styles: `
    .intro { margin: 0 0 1rem; }
    .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .75rem; }
    .item { display: flex; flex-direction: column; gap: .4rem; padding: .75rem; border: 1px solid var(--bs-border);
      border-radius: var(--bs-radius-sm); background: var(--bs-surface); overflow-wrap: anywhere; }
    .item.fresh { border-color: var(--bs-ember); }
    .fresh-tag { font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--bs-ember); }
    .quote { all: unset; cursor: pointer; padding-left: .6rem; border-left: 3px solid var(--bs-ember);
      color: var(--bs-text-soft); font-style: italic; font-size: .9rem; }
    .quote:disabled { cursor: default; opacity: .6; }
    .quote:focus-visible { outline: 2px solid var(--bs-accent); outline-offset: 2px; }
    .body { margin: 0; white-space: pre-line; }
  `,
})
export class ReaderCommentsComponent {
  private readonly shelf = inject(ShelfApi);

  readonly bookId = input.required<string>();
  readonly chapterId = input.required<string>();
  readonly editor = input<Editor | null>(null);
  readonly visible = model(false);

  readonly comments = signal<ReaderComment[]>([]);
  readonly freshCount = computed(() => this.comments().filter((m) => m.fresh).length);

  constructor() {
    // Recarrega quando o editor troca de capítulo
    effect(() => {
      const book = this.bookId();
      const chapter = this.chapterId();
      untracked(() => void this.load(book, chapter));
    });
  }

  async load(bookId: string, chapterId: string): Promise<void> {
    this.comments.set([]);
    try {
      const comments = await firstValueFrom(this.shelf.readerComments(bookId, chapterId));
      if (this.chapterId() === chapterId) {
        this.comments.set(comments);
      }
    } catch {
      // sem a Estante, o editor funciona igual
    }
  }

  hasBlock(blockId: string): boolean {
    const editor = this.editor();
    return !!editor && blockPosition(editor, blockId) !== null;
  }

  goTo(comment: ReaderComment): void {
    const editor = this.editor();
    const pos = editor && comment.blockId ? blockPosition(editor, comment.blockId) : null;
    if (!editor || pos === null) {
      return;
    }
    this.visible.set(false);
    editor.chain().focus().setTextSelection(pos).scrollIntoView().run();
  }
}
