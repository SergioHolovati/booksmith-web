import { Component, computed, effect, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Editor } from '@tiptap/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { SelectModule } from 'primeng/select';
import { firstValueFrom } from 'rxjs';

import { BookTypesApi, localized } from '../../../core/api/book-types.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import type { BookGenre, BookTypeForm } from '../../../core/models/book.models';
import { checkPoem, PoemCheck, PoemIssue, poemOf } from './scansion';

/** O apontamento da conferência no idioma do app. */
export function issueText(issue: PoemIssue): string {
  switch (issue.kind) {
    case 'stanzas':
      return translate('editor.poemForm.estrofes', { p0: issue.expected, p1: issue.found });
    case 'verses':
      return translate('editor.poemForm.versos', { p0: issue.stanza, p1: issue.found, p2: issue.expected });
    case 'meter':
      return translate('editor.poemForm.metrica', { p0: issue.stanza, p1: issue.verse, p2: issue.found, p3: issue.expected });
    case 'rhyme':
      return translate('editor.poemForm.rima', { p0: issue.stanza, p1: issue.verse, p2: issue.with, p3: issue.scheme });
  }
}

/**
 * A forma do poema (soneto, haicai, sextilha…): escolhe a forma do capítulo e confere, sem IA, versos, estrofes,
 * sílabas poéticas e rimas no texto do editor. A escolha vai para o servidor e a revisão com IA usa a mesma forma.
 */
@Component({
  selector: 'app-poem-form',
  imports: [DrawerModule, ButtonModule, SelectModule, FormsModule, TPipe],
  templateUrl: './poem-form.html',
  styleUrl: './poem-form.scss',
})
export class PoemFormComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly bookTypes = inject(BookTypesApi);
  private readonly messages = inject(MessageService);

  readonly chapterId = input.required<string>();
  readonly genre = input<BookGenre | null>(null);
  readonly editor = input<Editor | null>(null);
  readonly visible = model(false);
  /** O id da forma no capítulo (o editor guarda; muda aqui ao escolher). */
  readonly form = model<string | null>(null);

  readonly forms = computed<BookTypeForm[]>(() => this.bookTypes.of(this.genre())?.forms ?? []);
  readonly options = computed(() => [
    { id: null as string | null, label: translate('editor.poemForm.nenhuma') },
    ...this.forms().map((f) => ({ id: f.id as string | null, label: localized(f.label) })),
  ]);
  readonly chosen = computed(() => this.forms().find((f) => f.id === this.form()) ?? null);
  readonly description = computed(() => localized(this.chosen()?.description));
  readonly check = signal<PoemCheck | null>(null);
  readonly issues = computed(() => (this.check()?.issues ?? []).map(issueText));
  readonly saving = signal(false);

  constructor() {
    void this.bookTypes.ensure();
    // Abre conferindo; trocar de forma confere de novo
    effect(() => {
      if (this.visible()) {
        this.chosen();
        this.run();
      }
    });
  }

  run(): void {
    const editor = this.editor();
    const forms = this.chosen();
    this.check.set(editor ? checkPoem(poemOf(editor.getJSON()), forms) : null);
  }

  async choose(id: string | null): Promise<void> {
    const before = this.form();
    this.form.set(id);
    this.saving.set(true);
    try {
      await firstValueFrom(this.api.setChapterForm(this.chapterId(), id));
      this.messages.add({ severity: 'success', summary: translate('editor.poemForm.salvou'), life: 2000 });
    } catch {
      this.form.set(before);
      this.messages.add({ severity: 'error', summary: translate('editor.poemForm.naoSalvou') });
    } finally {
      this.saving.set(false);
    }
  }
}
