import { Component, computed, inject, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../../../core/api/assist.api';
import { LibraryOrnament, OrnamentsApi } from '../../../../core/api/ornaments.api';
import { problemMessage } from '../../../../core/api/problem';
import { translate } from '../../../../core/i18n/i18n';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { PaidFeatureComponent } from '../../../../shared/paid-feature/paid-feature';
import { customOrnamentId, customOrnamentImage } from '../../../../shared/page-ornaments/page-ornaments';

/**
 * Ornamentos criados com IA na Diagramação: "Meus ornamentos" (criados pela conta), a biblioteca da casa (escolhidos
 * pela equipe) e o botão que lê o livro e desenha ornamentos no tema dele. Escolher um manda `custom:<id>` para a
 * diagramação. Criar é dos planos pagos; escolher da biblioteca da casa também.
 */
@Component({
  selector: 'app-ornament-library',
  imports: [TPipe, ButtonModule, MessageModule, ProgressSpinnerModule, PaidFeatureComponent],
  templateUrl: './ornament-library.html',
  styleUrl: './ornament-library.scss',
})
export class OrnamentLibraryComponent {
  private readonly api = inject(OrnamentsApi);
  private readonly assist = inject(AssistApi);

  readonly bookId = input.required<string>();
  /** O ornamento da diagramação agora (`custom:<id>` quando é da biblioteca). */
  readonly selected = input<string>('none');
  readonly picked = output<string>();

  readonly mine = signal<LibraryOrnament[]>([]);
  readonly house = signal<LibraryOrnament[]>([]);
  readonly generating = signal(false);
  readonly error = signal<string | null>(null);
  /** Os nomes do que acabou de ser criado, para o aviso. */
  readonly created = signal<string[]>([]);

  readonly paidOnly = computed(() => this.assist.status()?.writerTools === false);
  readonly aiEnabled = computed(() => !!this.assist.status()?.enabled);
  readonly remaining = computed(() => this.assist.status()?.remaining ?? null);
  readonly selectedId = computed(() => customOrnamentId(this.selected()));
  readonly image = customOrnamentImage;

  constructor() {
    void this.assist.ensureStatus();
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      const library = await firstValueFrom(this.api.library());
      this.mine.set(library.mine);
      this.house.set(library.house);
    } catch {
      // sem a biblioteca, só os desenhos prontos
    }
  }

  choose(ornament: LibraryOrnament): void {
    this.picked.emit(`custom:${ornament.id}`);
  }

  async generate(): Promise<void> {
    if (this.generating()) {
      return;
    }
    this.generating.set(true);
    this.error.set(null);
    this.created.set([]);
    try {
      const result = await firstValueFrom(this.api.generate(this.bookId()));
      this.created.set(result.designs.map((d) => d.name));
      await this.load();
      if (result.designs.length > 0) {
        this.picked.emit(`custom:${result.designs[0].id}`);
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.ornamentLibrary.falhou')));
    } finally {
      this.generating.set(false);
    }
  }

  /** Some da biblioteca; livros que já usam continuam com o desenho. */
  async remove(ornament: LibraryOrnament, event: Event): Promise<void> {
    event.stopPropagation();
    if (!confirm(translate('books.ornamentLibrary.confirmarApagar', { name: ornament.name }))) {
      return;
    }
    try {
      await firstValueFrom(this.api.delete(ornament.id));
      this.mine.update((list) => list.filter((o) => o.id !== ornament.id));
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.ornamentLibrary.naoApagou')));
    }
  }
}
