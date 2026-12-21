import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../../core/api/assist.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { PaidFeatureComponent } from '../../../shared/paid-feature/paid-feature';
import { problemMessage } from '../../../core/api/problem';
import { UniverseApi } from '../../../core/api/universe.api';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BookGroup, GroupKind, Universe } from '../../../core/models/api.models';
import { GROUP_KINDS } from '../../../core/models/universe.models';
import { groupExplain, groupIcon, groupLabel, isGroup } from '../../universes/groups';

/** O que a tela mostra aberto: nada, criar um agrupamento, entrar num, ou sair do atual. */
type Panel = 'none' | 'new' | 'join' | 'leave';

/** As fichas que vêm marcadas para levar junto: as que aparecem no texto do livro. */
export function defaultCopies(group: BookGroup | null): string[] {
  return (group?.sheets ?? []).filter((s) => s.appears).map((s) => s.id);
}

/**
 * "Faz parte de" (V87): o livro nasce avulso. Aqui ele vira um universo, uma série ou uma coleção, entra num que já
 * existe, troca o tipo do agrupamento ou volta a ser avulso, sem perder nada.
 */
@Component({
  selector: 'app-book-group',
  imports: [TPipe, NgTemplateOutlet, FormsModule, RouterLink, ButtonModule, CheckboxModule, InputTextModule, SelectModule,
    PaidFeatureComponent],
  templateUrl: './book-group.html',
  styleUrl: './book-group.scss',
})
export class BookGroupComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly assist = inject(AssistApi);
  /** Criar universo, série ou coleção: planos pagos (sem o status ainda, mostra o botão; a API confere). */
  readonly groupsAllowed = computed(() => this.assist.status()?.writerTools !== false);
  private readonly statusLoaded = this.assist.ensureStatus();
  private readonly universeApi = inject(UniverseApi);
  private readonly toast = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly bookId = input.required<string>();
  readonly bookTitle = input<string>('');

  readonly group = signal<BookGroup | null>(null);
  readonly groups = signal<Universe[]>([]);
  readonly busy = signal(false);
  readonly panel = signal<Panel>('none');

  readonly kinds = GROUP_KINDS;
  readonly groupLabel = groupLabel;
  readonly groupIcon = groupIcon;
  readonly groupExplain = groupExplain;

  // Criar
  readonly newKind = signal<GroupKind>('series');
  readonly newName = signal('');
  // Entrar
  readonly joinTarget = signal<string | null>(null);
  // Sair (e criar, quando o livro divide o agrupamento): fichas que vão junto
  readonly copies = signal<string[]>([]);

  readonly standalone = computed(() => !isGroup(this.group()?.kind));
  readonly shared = computed(() => (this.group()?.otherBooks.length ?? 0) > 0);
  /** Os agrupamentos em que dá para entrar (sem o atual). */
  readonly joinable = computed(() => this.groups().filter((g) => isGroup(g.kind) && g.id !== this.group()?.universeId));

  constructor() {
    effect(() => {
      const id = this.bookId();
      untracked(() => void this.load(id));
    });
  }

  async load(bookId = this.bookId()): Promise<void> {
    try {
      const [group, groups] = await Promise.all([
        firstValueFrom(this.api.bookGroup(bookId)),
        firstValueFrom(this.universeApi.listUniverses()),
      ]);
      this.group.set(group);
      this.groups.set(groups);
      this.copies.set(defaultCopies(group));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 6000 });
    }
  }

  open(panel: Panel): void {
    this.panel.set(this.panel() === panel ? 'none' : panel);
    if (panel === 'new' && !this.newName()) {
      this.newName.set(this.bookTitle());
    }
  }

  toggleCopy(id: string, on: boolean): void {
    this.copies.update((list) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id)));
  }

  async makeGroup(): Promise<void> {
    const name = this.newName().trim();
    if (!name) {
      return;
    }
    await this.run(() => this.api.makeGroup(this.bookId(), this.newKind(), name, this.copies()),
      translate('books.bookGroup.agoraFazParte', { p0: groupLabel(this.newKind()).toLowerCase(), p1: name }));
  }

  /** Trocar o tipo do agrupamento atual (universo, série, coleção): vale para todos os livros dele. */
  async changeKind(kind: GroupKind): Promise<void> {
    const group = this.group();
    if (!group || group.kind === kind) {
      return;
    }
    this.busy.set(true);
    try {
      await firstValueFrom(this.universeApi.setUniverseKind(group.universeId, kind));
      this.group.set({ ...group, kind });
      this.toast.add({ severity: 'success', life: 2500, summary: translate('books.bookGroup.tipoTrocado', { p0: groupLabel(kind) }) });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 6000 });
    } finally {
      this.busy.set(false);
    }
  }

  askJoin(): void {
    const target = this.groups().find((g) => g.id === this.joinTarget());
    if (!target) {
      return;
    }
    this.confirm.confirm({
      header: translate('books.bookGroup.entrarEm', { p0: target.name }),
      message: translate(this.shared() ? 'books.bookGroup.entrarExplicaDividido' : 'books.bookGroup.entrarExplica'),
      acceptLabel: translate('books.bookGroup.entrar'),
      rejectLabel: translate('books.bookForm.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run(() => this.api.joinGroup(this.bookId(), target.id),
        translate('books.bookGroup.agoraFazParte', { p0: groupLabel(target.kind).toLowerCase(), p1: target.name })),
    });
  }

  askLeave(): void {
    const group = this.group();
    if (!group) {
      return;
    }
    this.confirm.confirm({
      header: translate('books.bookGroup.tirarDe', { p0: group.name }),
      message: translate(this.shared() ? 'books.bookGroup.tirarExplicaDividido' : 'books.bookGroup.tirarExplica'),
      acceptLabel: translate('books.bookGroup.tirar'),
      rejectLabel: translate('books.bookForm.cancelar'),
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run(() => this.api.leaveGroup(this.bookId(), this.copies()),
        translate('books.bookGroup.agoraAvulso')),
    });
  }

  private async run(call: () => ReturnType<ManuscriptApi['bookGroup']>, done: string): Promise<void> {
    this.busy.set(true);
    try {
      const group = await firstValueFrom(call());
      this.group.set(group);
      this.panel.set('none');
      this.joinTarget.set(null);
      this.groups.set(await firstValueFrom(this.universeApi.listUniverses()));
      this.copies.set(defaultCopies(group));
      this.toast.add({ severity: 'success', summary: done, life: 4000 });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error), life: 6000 });
    } finally {
      this.busy.set(false);
    }
  }
}
