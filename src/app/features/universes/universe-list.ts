import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import { problemMessage, problemOf } from '../../core/api/problem';
import { UniverseApi } from '../../core/api/universe.api';
import { BookSummary, Universe } from '../../core/models/api.models';
import { BookCoverComponent } from '../books/book-cover';
import { appLocale, translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { groupHasCast, groupHasWorld, groupIcon, groupLabel, isGroup } from './groups';

/** Tamanho máximo de página da API de livros. */
const PAGE_SIZE = 50;

export interface UniverseCard {
  universe: Universe;
  books: BookSummary[];
}

/** Junta cada universo aos seus livros; universos com mais livros (séries) vêm primeiro. */
export function groupBooks(universes: Universe[], books: BookSummary[]): UniverseCard[] {
  // O caderno de um livro avulso não é agrupamento: não aparece aqui
  return universes
    .filter((universe) => isGroup(universe.kind))
    .map((universe) => ({ universe, books: books.filter((b) => b.universeId === universe.id) }))
    .sort((a, b) => b.books.length - a.books.length || a.universe.name.localeCompare(b.universe.name, appLocale()));
}

/**
 * Universos do autor (§4.2 do produto): cada um com seus livros. Uma série vive num universo só, e os livros
 * dela usam os mesmos personagens, lugares e linha do tempo.
 */
/** O texto do alerta: sem livros, só a lixeira; com livros, quais vão junto. */
export function deleteUniverseMessage(books: { title: string }[]): string {
  if (!books.length) {
    return translate('universe.universeList.oUniversoVaiPara');
  }
  const names = books.slice(0, 5).map((b) => `"${b.title}"`).join(', ') + (books.length > 5 ? translate('universe.universeList.eMais', { p0: books.length - 5 }) : '');
  const which = books.length === 1 ? translate('universe.universeList.oLivroEstaVinculado', { p0: names }) : translate('universe.universeList.osLivrosEstaoVinculados', { p0: names });
  return translate('universe.universeList.atencaoJuntoParaA', { p0: which });
}

@Component({
  selector: 'app-universe-list',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, InputTextModule, ProgressSpinnerModule, BookCoverComponent,
    ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './universe-list.html',
  styleUrl: './universe-list.scss',
})
export class UniverseListComponent {
  readonly groupLabel = groupLabel;
  readonly groupIcon = groupIcon;
  readonly groupHasCast = groupHasCast;
  readonly groupHasWorld = groupHasWorld;
  private readonly universeApi = inject(UniverseApi);
  private readonly manuscriptApi = inject(ManuscriptApi);
  private readonly toast = inject(MessageService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);

  readonly universes = signal<Universe[]>([]);
  readonly books = signal<BookSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly cards = computed(() => groupBooks(this.universes(), this.books()));

  /** Universo com o nome em edição, e o texto digitado. */
  readonly renaming = signal<string | null>(null);
  readonly newName = signal('');
  readonly saving = signal(false);
  readonly creating = signal(false);

  constructor() {
    void this.load();
  }

  /**
   * Excluir o universo: sem livros, vai para a lixeira; com livros, o alerta diz quais vão junto (30 dias na lixeira,
   * e restaurar um livro traz o universo de volta).
   */
  confirmDelete(universe: Universe, books: { id: string; title: string }[]): void {
    this.confirm.confirm({
      header: translate('universe.universeList.excluir', { p0: universe.name }),
      message: deleteUniverseMessage(books),
      acceptLabel: books.length ? translate('universe.universeList.excluirComOsLivros') : translate('universe.universeList.excluir2'),
      rejectLabel: translate('universe.universeList.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => void this.deleteUniverse(universe, books.length > 0),
    });
  }

  private async deleteUniverse(universe: Universe, withBooks: boolean): Promise<void> {
    try {
      const result = await firstValueFrom(this.universeApi.deleteUniverse(universe.id, withBooks));
      const count = result.trashedBooks.length;
      this.toast.add({
        severity: 'success',
        summary: translate('universe.universeList.universoNaLixeira'),
        detail: count ? (count === 1 ? translate('universe.universeList.n1LivroFoiJunto') : translate('universe.universeList.livrosForamJuntosPara', { p0: count })) : undefined,
        life: 5000,
      });
      await this.load();
    } catch (error) {
      // Um livro entrou no universo depois que a lista foi carregada: o alerta com a lista do servidor
      const problem = problemOf(error);
      const books = problem?.books ?? null;
      if (problem?.code === 'universe_has_books' && books) {
        this.confirmDelete(universe, books);
        return;
      }
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 5000 });
    }
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [universes, books] = await Promise.all([firstValueFrom(this.universeApi.listUniverses()), this.allBooks()]);
      this.universes.set(universes);
      this.books.set(books);
    } catch (error) {
      this.error.set(problemMessage(error, translate('universe.universeList.naoFoiPossivelCarregar')));
    } finally {
      this.loading.set(false);
    }
  }

  private async allBooks(): Promise<BookSummary[]> {
    const books: BookSummary[] = [];
    for (let page = 0; ; page++) {
      const result = await firstValueFrom(this.manuscriptApi.listBooks(page, PAGE_SIZE));
      books.push(...result.content);
      if (page + 1 >= result.totalPages) {
        return books;
      }
    }
  }

  /** Universo antes do livro: cria e abre o construtor, onde o nome se troca. */
  async create(): Promise<void> {
    this.creating.set(true);
    try {
      const universe = await firstValueFrom(this.universeApi.createUniverse(translate('universe.universeList.novoUniverso')));
      await this.router.navigate(['/universes', universe.id]);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('universe.universeList.naoFoiPossivelCriar')) });
    } finally {
      this.creating.set(false);
    }
  }

  startRename(universe: Universe): void {
    this.renaming.set(universe.id);
    this.newName.set(universe.name);
  }

  async rename(universe: Universe): Promise<void> {
    const name = this.newName().trim();
    if (!name || name === universe.name) {
      this.renaming.set(null);
      return;
    }
    this.saving.set(true);
    try {
      const saved = await firstValueFrom(this.universeApi.renameUniverse(universe.id, name));
      this.universes.update((list) => list.map((u) => (u.id === saved.id ? saved : u)));
      this.renaming.set(null);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('universe.universeList.naoFoiPossivelRenomear')) });
    } finally {
      this.saving.set(false);
    }
  }
}
