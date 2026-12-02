import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import { UniverseApi } from '../../core/api/universe.api';
import { problemMessage } from '../../core/api/problem';
import { TrashItem, UniverseTrashItem } from '../../core/models/api.models';
import { formatCount } from '../../core/util/word-count';
import { appLocale, translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** Rótulo e ícone de cada tipo de item do universo na lixeira. */
export const UNIVERSE_TRASH_KIND: Record<UniverseTrashItem['type'], { label: string; icon: string; restored: string }> = {
  CHARACTER: { label: translate('books.trash.personagem'), icon: 'pi-user', restored: translate('books.trash.personagemRestaurado') },
  PLACE: { label: translate('books.trash.lugar'), icon: 'pi-map-marker', restored: translate('books.trash.lugarRestaurado') },
  LORE: { label: translate('books.trash.fichaDoMundo'), icon: 'pi-sun', restored: translate('books.trash.fichaRestaurada') },
  EVENT: { label: translate('books.trash.eventoDaLinhaDo'), icon: 'pi-clock', restored: translate('books.trash.eventoRestaurado') },
  RELATION: { label: translate('books.trash.relacao'), icon: 'pi-share-alt', restored: translate('books.trash.relacaoRestaurada') },
  IMAGE: { label: translate('books.trash.imagem'), icon: 'pi-image', restored: translate('books.trash.imagemRestaurada') },
};

type AnyItem = { kind: 'book'; item: TrashItem } | { kind: 'universe'; item: UniverseTrashItem };

/** Tudo o que foi excluído nos últimos 30 dias, mais recente primeiro (livros, capítulos e o universo). */
export function mergeTrash(books: TrashItem[], universe: UniverseTrashItem[]): AnyItem[] {
  return [
    ...books.map((item) => ({ kind: 'book' as const, item })),
    ...universe.map((item) => ({ kind: 'universe' as const, item })),
  ].sort((a, b) => b.item.deletedAt.localeCompare(a.item.deletedAt));
}

/** Livros, capítulos, personagens, lugares, eventos e o resto do universo, por 30 dias: voltam com um toque. */
@Component({
  selector: 'app-trash',
  imports: [TPipe, RouterLink, ButtonModule, ProgressSpinnerModule],
  templateUrl: './trash.html',
  styleUrl: './trash.scss',
})
export class TrashComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly toast = inject(MessageService);
  private readonly universe = inject(UniverseApi);

  readonly items = signal<AnyItem[]>([]);
  readonly universeKind = UNIVERSE_TRASH_KIND;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly restoring = signal<string | null>(null);
  readonly formatCount = formatCount;

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [books, universe] = await Promise.all([
        firstValueFrom(this.api.listTrash()),
        firstValueFrom(this.universe.listUniverseTrash()),
      ]);
      this.items.set(mergeTrash(books, universe));
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.trash.naoFoiPossivelAbrir')));
    } finally {
      this.loading.set(false);
    }
  }

  async restoreUniverse(item: UniverseTrashItem): Promise<void> {
    this.restoring.set(item.id);
    try {
      await firstValueFrom(this.universe.restoreUniverseItem(item));
      this.items.update((items) => items.filter((i) => i.item.id !== item.id));
      this.toast.add({ severity: 'success', summary: UNIVERSE_TRASH_KIND[item.type].restored, life: 3000 });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 6000 });
    } finally {
      this.restoring.set(null);
    }
  }

  async restore(item: TrashItem): Promise<void> {
    this.restoring.set(item.id);
    try {
      await firstValueFrom(this.api.restoreFromTrash(item));
      this.items.update((items) => items.filter((i) => i.item.id !== item.id));
      this.toast.add({
        severity: 'success',
        summary: item.type === 'BOOK' ? translate('books.trash.livroRestaurado') : translate('books.trash.capituloRestaurado'),
        detail: item.type === 'CHAPTER' ? translate('books.trash.voltouParaOFim', { p0: item.bookTitle }) : undefined,
        life: 3500,
      });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.restoring.set(null);
    }
  }

  daysLeft(item: { expiresAt: string }): number {
    return Math.max(0, Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / 86_400_000));
  }

  deletedOn(item: { deletedAt: string }): string {
    return new Date(item.deletedAt).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short' });
  }
}
