import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Editor, JSONContent } from '@tiptap/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../../core/api/assist.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { problemMessage } from '../../../core/api/problem';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ReviewAllowance } from '../../../core/models/api.models';
import { addForeignWords, grownWords } from '../../../core/util/foreign-words';

/** O tamanho de cada campo do pedido, como no servidor. */
export const MAX_TONE = 200;
export const MAX_WISH = 1000;
/** O limite "sem limite" do servidor (contas da equipe). */
const UNLIMITED = 999;

/** O capítulo novo como documento do editor: um parágrafo de texto por item. */
export function draftDocument(paragraphs: string[]): JSONContent {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
  };
}

/** O capítulo tem imagem, menção ou nota de rodapé: o texto novo vem sem elas (o antigo fica no histórico). */
export function hasRichContent(doc: JSONContent): boolean {
  return /"type":"(image|illustration|mention|footnote[A-Za-z]*)"/.test(JSON.stringify(doc));
}

/**
 * "Reescrever o capítulo inteiro" (planos pagos): o autor diz o tom, o que acrescentar e onde, e a IA mais precisa
 * devolve o capítulo todo. Ele compara lado a lado (no celular, um de cada vez) e decide; ao usar o texto novo, o
 * anterior vira uma versão do histórico e dá para desfazer no editor. Só libera com 1000 palavras escritas por ele.
 */
@Component({
  selector: 'app-chapter-rewrite',
  imports: [TPipe, RouterLink, ButtonModule, DialogModule],
  templateUrl: './chapter-rewrite.html',
  styleUrl: './chapter-rewrite.scss',
})
export class ChapterRewriteComponent {
  private readonly api = inject(AssistApi);
  private readonly manuscripts = inject(ManuscriptApi);
  private readonly toast = inject(MessageService);

  readonly chapterId = input.required<string>();
  readonly bookId = input<string | null>(null);
  readonly editor = input<Editor | null>(null);
  readonly flush = input<() => Promise<void>>(() => Promise.resolve());
  readonly allowance = input<ReviewAllowance | null>(null);
  /** Os usos de IA que restam (a reescrita gasta 1, como as revisões). */
  readonly aiRemaining = input(0);
  /** Outra revisão está rodando no painel. */
  readonly busy = input(false);
  /** Gastou um uso: o painel recarrega a cota e o que resta na semana. */
  readonly used = output<void>();

  readonly maxTone = MAX_TONE;
  readonly maxWish = MAX_WISH;
  readonly tone = signal('');
  readonly additions = signal('');
  readonly notes = signal('');
  readonly running = signal(false);
  readonly error = signal<string | null>(null);
  /** O capítulo novo, para comparar. */
  readonly draft = signal<{ paragraphs: string[]; summary: string | null; original: string[] } | null>(null);
  /** No celular, qual dos dois textos aparece. */
  readonly showing = signal<'new' | 'mine'>('new');
  readonly richContent = signal(false);

  readonly paid = computed(() => (this.allowance()?.chapterLimit ?? 0) > 0);
  readonly unlimited = computed(() => (this.allowance()?.chapterLimit ?? 0) >= UNLIMITED);
  readonly missingWords = computed(() => {
    const a = this.allowance();
    return a ? Math.max(0, a.minOwnWords - a.ownWords) : 0;
  });
  readonly canRun = computed(() => {
    const a = this.allowance();
    return !!a && !!this.bookId() && this.paid() && a.chapterRemaining > 0 && this.missingWords() === 0
      && this.aiRemaining() > 0 && !this.running() && !this.busy();
  });

  async run(): Promise<void> {
    const bookId = this.bookId();
    if (!bookId || !this.canRun()) {
      return;
    }
    this.running.set(true);
    this.error.set(null);
    try {
      await this.flush()();
      const start = await firstValueFrom(this.api.startReview(bookId, this.chapterId(), 'chapter'));
      this.used.emit();
      const result = await firstValueFrom(this.api.review({
        bookId,
        chapterId: this.chapterId(),
        check: 'chapter',
        runId: start.runId,
        tone: this.tone().trim().slice(0, MAX_TONE) || null,
        additions: this.additions().trim().slice(0, MAX_WISH) || null,
        notes: this.notes().trim().slice(0, MAX_WISH) || null,
      }));
      const editor = this.editor();
      const original = editor ? editor.getText({ blockSeparator: '\n' }).split('\n').filter((p) => p.trim()) : [];
      this.richContent.set(!!editor && hasRichContent(editor.getJSON()));
      this.showing.set('new');
      this.draft.set({ paragraphs: result.paragraphs ?? [], summary: result.summary ?? null, original });
    } catch (error) {
      this.error.set(problemMessage(error, translate('editor.chapterRewrite.naoDeu')));
    } finally {
      this.running.set(false);
    }
  }

  /** Usa o texto novo: o atual vira uma versão do histórico antes; dá para desfazer no editor (Ctrl+Z). */
  async accept(): Promise<void> {
    const draft = this.draft();
    const editor = this.editor();
    if (!draft || !editor) {
      return;
    }
    try {
      await this.flush()();
      await firstValueFrom(this.manuscripts.saveVersion(this.chapterId(), translate('editor.chapterRewrite.versaoAntes')));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('editor.chapterRewrite.naoSalvouVersao')), life: 5000 });
      return;
    }
    const before = editor.getText();
    editor.commands.setContent(draftDocument(draft.paragraphs), { emitUpdate: true });
    addForeignWords(this.chapterId(), grownWords(before, draft.paragraphs.join('\n')));
    this.draft.set(null);
    this.toast.add({ severity: 'success', summary: translate('editor.chapterRewrite.textoNovoNoCapitulo'), life: 5000 });
  }

  keepMine(): void {
    this.draft.set(null);
  }
}
