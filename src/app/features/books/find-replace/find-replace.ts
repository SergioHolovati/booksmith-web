import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { firstValueFrom } from 'rxjs';

import { BookReplaced, BookSearchExtra, BookSearchHit, BookSearchOverview, BookSearchQuery, ManuscriptApi } from '../../../core/api/manuscript.api';
import { UniverseApi } from '../../../core/api/universe.api';
import { problemMessage } from '../../../core/api/problem';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

/** Soma das ocorrências trocáveis dos capítulos marcados. */
export function selectedTotals(hits: BookSearchHit[], chosen: ReadonlySet<string>): { count: number; chapters: number } {
  const picked = hits.filter((h) => chosen.has(h.chapterId) && h.count > 0);
  return { count: picked.reduce((sum, h) => sum + h.count, 0), chapters: picked.length };
}

/**
 * "Buscar e trocar" (trocar o nome de um personagem no livro todo, por exemplo). Na página do livro procura no
 * livro todo; no editor abre em "Este capítulo". Mostra onde aparece, por capítulo, com trechos; o autor desmarca
 * os capítulos que não quer e troca. Cada capítulo mudado ganha antes uma versão no histórico (desfazer). As
 * menções com "@" não mudam: o nome delas vem da ficha.
 */
@Component({
  selector: 'app-find-replace',
  imports: [TPipe, FormsModule, ButtonModule, CheckboxModule, ConfirmDialogModule, DialogModule, InputTextModule, SelectModule],
  providers: [ConfirmationService],
  template: `
    <p-dialog [visible]="visible()" (visibleChange)="visible.set($event)" [modal]="true" [header]="'books.findReplace.title' | t"
      [style]="{ width: 'min(560px, calc(100vw - 24px))' }" [dismissableMask]="true">
      <form class="fr-form" (ngSubmit)="search()">
        <label for="fr-find">{{ 'books.findReplace.buscar' | t }}</label>
        <input id="fr-find" name="find" pInputText maxlength="100" [ngModel]="find()" (ngModelChange)="find.set($event); hits.set(null)" autocomplete="off" />
        <label for="fr-with">{{ 'books.findReplace.trocarPor' | t }}</label>
        <input id="fr-with" name="with" pInputText maxlength="100" [ngModel]="replacement()" (ngModelChange)="replacement.set($event)"
          [placeholder]="'books.findReplace.trocarPorDica' | t" autocomplete="off" />
        <div class="fr-options">
          <span class="fr-check"><p-checkbox inputId="fr-case" name="case" [binary]="true" [ngModel]="matchCase()" (ngModelChange)="matchCase.set($event); hits.set(null)" />
            <label for="fr-case">{{ 'books.findReplace.diferenciarMaiusculas' | t }}</label></span>
          <span class="fr-check"><p-checkbox inputId="fr-word" name="word" [binary]="true" [ngModel]="wholeWord()" (ngModelChange)="wholeWord.set($event); hits.set(null)" />
            <label for="fr-word">{{ 'books.findReplace.palavraInteira' | t }}</label></span>
          <span class="fr-check"><p-checkbox inputId="fr-accents" name="accents" [binary]="true" [ngModel]="ignoreAccents()" (ngModelChange)="ignoreAccents.set($event); hits.set(null)" />
            <label for="fr-accents">{{ 'books.findReplace.ignorarAcentos' | t }}</label></span>
          @if (chapterId()) {
            <span class="fr-check"><p-checkbox inputId="fr-scope" name="scope" [binary]="true" [ngModel]="onlyThisChapter()" (ngModelChange)="onlyThisChapter.set($event); hits.set(null)" />
              <label for="fr-scope">{{ 'books.findReplace.esteCapitulo' | t }}</label></span>
          }
        </div>
        <p-button type="submit" [label]="'books.findReplace.procurar' | t" icon="pi pi-search" severity="secondary"
          [loading]="searching()" [disabled]="!find().trim()" />
      </form>

      @if (hits(); as list) {
        @if (list.length === 0) {
          <p class="fr-empty" data-fr-empty>{{ 'books.findReplace.nada' | t }}</p>
        } @else {
          <p class="fr-total" data-fr-total>{{ 'books.findReplace.total' | t: { n: totalFound(), c: list.length } }}</p>
          @if ((overview()?.forms ?? []).length > 1) {
            <p class="fr-forms" data-fr-forms>{{ 'books.findReplace.formas' | t }}
              @for (f of overview()!.forms; track f.text) {
                <span class="fr-form-chip">{{ f.text }} ({{ f.count }})</span>
              }
            </p>
          }
          <ul class="fr-hits">
            @for (hit of list; track hit.chapterId) {
              <li>
                <div class="fr-hit-head">
                  <p-checkbox [inputId]="'fr-' + hit.chapterId" [binary]="true" [ngModel]="chosen().has(hit.chapterId)"
                    (ngModelChange)="toggle(hit.chapterId, $event)" [disabled]="hit.count === 0" />
                  <label [for]="'fr-' + hit.chapterId"><strong>{{ hit.title || '—' }}</strong></label>
                  <span class="fr-count">{{ 'books.findReplace.vezes' | t: { n: hit.count } }}</span>
                </div>
                @for (s of hit.snippets; track $index) {
                  <p class="fr-snippet">{{ s }}</p>
                }
                @if (hit.mentions > 0) {
                  <p class="fr-mentions">{{ 'books.findReplace.mencoes' | t: { n: hit.mentions } }}</p>
                }
              </li>
            }
          </ul>
        }
      }

      @if (hits() !== null && (overview()?.extras ?? []).length > 0) {
        <div class="fr-extras" data-fr-extras>
          <span class="fr-check"><p-checkbox inputId="fr-extras" name="extras" [binary]="true" [ngModel]="extras()" (ngModelChange)="extras.set($event)" />
            <label for="fr-extras">{{ 'books.findReplace.foraDoTexto' | t: { n: overview()!.extras.length } }}</label></span>
          <ul>
            @for (x of overview()!.extras; track x.kind + x.id) {
              <li><strong>{{ extraLabel(x.kind) }}</strong> {{ x.label }}</li>
            }
          </ul>
        </div>
      }

      @if (hits() !== null && characters().length > 0 && totalFound() > 0) {
        <div class="fr-link" data-fr-link>
          <label for="fr-link">{{ 'books.findReplace.ligarFicha' | t }}</label>
          <p-select inputId="fr-link" [options]="characters()" optionLabel="name" optionValue="id" [showClear]="true"
            [filter]="characters().length > 8" filterBy="name" [ngModel]="linkId()" (ngModelChange)="pickLink($event)"
            [placeholder]="'books.findReplace.ligarFichaNenhuma' | t" appendTo="body" />
          <small>{{ 'books.findReplace.ligarFichaDica' | t }}</small>
        </div>
      }

      <ng-template #footer>
        <p-button [label]="'books.findReplace.trocar' | t: { c: totals().chapters }" icon="pi pi-sync" data-fr-replace
          [disabled]="totals().count === 0 || replacing()" [loading]="replacing()" (onClick)="confirmReplace()" />
      </ng-template>
    </p-dialog>
    <p-confirmdialog key="find-replace" [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
  `,
  styles: `
    .fr-form { display: grid; gap: .4rem; }
    .fr-form input { width: 100%; }
    .fr-options { display: flex; flex-wrap: wrap; gap: .5rem 1rem; margin: .25rem 0 .5rem; }
    .fr-check, .fr-hit-head { display: flex; align-items: center; gap: .4rem; }
    .fr-check label, .fr-hit-head label { cursor: pointer; }
    .fr-total, .fr-empty { margin: .75rem 0 .25rem; color: var(--p-text-muted-color); }
    .fr-hits { list-style: none; padding: 0; margin: 0; display: grid; gap: .75rem; max-height: 45vh; overflow-y: auto; }
    .fr-count { margin-left: auto; color: var(--p-text-muted-color); font-size: .9em; white-space: nowrap; }
    .fr-snippet { margin: .25rem 0 0 1.9rem; font-size: .9em; color: var(--p-text-muted-color); overflow-wrap: anywhere; }
    .fr-mentions { margin: .25rem 0 0 1.9rem; font-size: .85em; }
    .fr-forms { margin: 0 0 .5rem; font-size: .9em; display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; }
    .fr-form-chip { padding: .1rem .5rem; border-radius: 1rem; background: var(--p-content-hover-background); }
    .fr-extras, .fr-link { margin-top: .75rem; display: grid; gap: .35rem; }
    .fr-extras ul { list-style: none; margin: 0 0 0 1.9rem; padding: 0; font-size: .85em; color: var(--p-text-muted-color); max-height: 8rem; overflow-y: auto; }
    .fr-extras li { overflow-wrap: anywhere; }
    .fr-link small { color: var(--p-text-muted-color); }
  `,
})
export class FindReplaceComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly toast = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  private readonly universeApi = inject(UniverseApi);

  readonly bookId = input.required<string>();
  /** O universo do livro: as fichas que a troca pode ligar com "@". */
  readonly universeId = input<string | null>(null);
  /** No editor: o capítulo aberto (a busca começa só nele). */
  readonly chapterId = input<string | null>(null);
  /** Antes de trocar (no editor: salvar o que está na tela). */
  readonly beforeReplace = input<(() => Promise<void>) | null>(null);
  readonly visible = model(false);
  readonly replaced = output<BookReplaced[]>();

  readonly find = signal('');
  readonly replacement = signal('');
  readonly matchCase = signal(false);
  readonly wholeWord = signal(true);
  readonly onlyThisChapter = signal(true);
  readonly hits = signal<BookSearchHit[] | null>(null);
  readonly chosen = signal<ReadonlySet<string>>(new Set());
  readonly searching = signal(false);
  readonly replacing = signal(false);
  readonly ignoreAccents = signal(true);
  readonly overview = signal<BookSearchOverview | null>(null);
  /** Trocar também nos títulos, na sinopse e nas notas. */
  readonly extras = signal(true);
  readonly characters = signal<{ id: string; name: string }[]>([]);
  /** A ficha escolhida: as ocorrências viram menções "@" a ela. */
  readonly linkId = signal<string | null>(null);

  readonly totalFound = computed(() => (this.hits() ?? []).reduce((sum, h) => sum + h.count, 0));
  readonly totals = computed(() => selectedTotals(this.hits() ?? [], this.chosen()));

  private query(): BookSearchQuery {
    const scoped = this.chapterId() && this.onlyThisChapter();
    return {
      text: this.find(),
      matchCase: this.matchCase(),
      wholeWord: this.wholeWord(),
      ignoreAccents: this.ignoreAccents(),
      ...(scoped ? { chapterIds: [this.chapterId()!] } : {}),
    };
  }

  async search(): Promise<void> {
    if (!this.find().trim()) {
      return;
    }
    this.searching.set(true);
    try {
      await this.beforeReplace()?.();
      const [hits, overview] = await Promise.all([
        firstValueFrom(this.api.searchBook(this.bookId(), this.query())),
        firstValueFrom(this.api.searchOverview(this.bookId(), this.query())).catch(() => null),
        this.loadCharacters(),
      ]);
      this.overview.set(overview);
      this.hits.set(hits);
      this.chosen.set(new Set(hits.filter((h) => h.count > 0).map((h) => h.chapterId)));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('books.findReplace.falhou')) });
    } finally {
      this.searching.set(false);
    }
  }

  /** As fichas de personagem do universo, uma vez por abertura. */
  private async loadCharacters(): Promise<void> {
    const universeId = this.universeId();
    if (!universeId || this.characters().length > 0) {
      return;
    }
    try {
      const list = await firstValueFrom(this.universeApi.listCharacters(universeId));
      this.characters.set(list.map((c) => ({ id: c.id, name: c.name })));
    } catch {
      // sem a lista, a troca segue como texto
    }
  }

  /** "Título:", "Sinopse:"… */
  extraLabel(kind: BookSearchExtra['kind']): string {
    const keys = {
      title: 'books.findReplace.extra.title',
      synopsis: 'books.findReplace.extra.synopsis',
      note: 'books.findReplace.extra.note',
      'chapter-note': 'books.findReplace.extra.chapter-note',
    } as const;
    return translate(keys[kind]);
  }

  /** Escolher a ficha preenche o nome novo com o dela, se estiver vazio. */
  pickLink(id: string | null): void {
    this.linkId.set(id);
    const chosen = this.characters().find((c) => c.id === id);
    if (chosen && !this.replacement().trim()) {
      this.replacement.set(chosen.name);
    }
  }

  toggle(chapterId: string, on: boolean): void {
    const next = new Set(this.chosen());
    if (on) {
      next.add(chapterId);
    } else {
      next.delete(chapterId);
    }
    this.chosen.set(next);
  }

  confirmReplace(): void {
    const { chapters } = this.totals();
    this.confirm.confirm({
      key: 'find-replace',
      header: translate('books.findReplace.title'),
      message: translate('books.findReplace.confirmar', { de: this.find(), por: this.replacement(), c: chapters }),
      acceptLabel: translate('books.findReplace.trocar', { c: chapters }),
      rejectLabel: translate('common.cancel'),
      accept: () => void this.replace(),
    });
  }

  private async replace(): Promise<void> {
    this.replacing.set(true);
    try {
      await this.beforeReplace()?.();
      const chapterIds = [...this.chosen()];
      const extras = this.extras() && (this.overview()?.extras ?? []).length > 0;
      const done = await firstValueFrom(this.api.replaceInBook(this.bookId(), { ...this.query(), chapterIds }, this.replacement(),
        { extras, bookTexts: extras && !(this.chapterId() && this.onlyThisChapter()), linkId: this.linkId() }));
      const count = done.reduce((sum, r) => sum + r.count, 0);
      this.toast.add({
        severity: 'success',
        summary: translate('books.findReplace.feito', { n: count, c: done.length }),
        detail: translate('books.findReplace.comoDesfazer'),
        life: 8000,
      });
      this.hits.set(null);
      this.overview.set(null);
      this.linkId.set(null);
      this.visible.set(false);
      this.replaced.emit(done);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('books.findReplace.trocaFalhou')) });
    } finally {
      this.replacing.set(false);
    }
  }
}
