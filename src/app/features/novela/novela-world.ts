import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { NovelaApi, WorldItem, WorldKind } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { compressImage } from '../../core/util/image';
import { ChangeDialogComponent } from '../../shared/change-dialog/change-dialog';
import { GALLERY_MAX_DIMENSION } from '../../shared/gallery/image-gallery';
import { NovelaImageJobs } from './novela-jobs';

/** Um cenário e até dois objetos por cena (com o elenco, cabe no limite de referências do gerador). */
export const MAX_LOCATIONS_PER_SCENE = 1;
export const MAX_PROPS_PER_SCENE = 2;

/**
 * Liga ou desliga um item na cena. Ao ligar um cenário, ele troca o anterior; ao passar de dois objetos, o mais
 * antigo sai. Ids que não estão mais no mundo somem.
 */
export function toggleWorld(current: string[], id: string, items: WorldItem[]): string[] {
  const kinds = new Map(items.map((i) => [i.id, i.kind] as const));
  const kept = current.filter((c) => kinds.has(c));
  if (kept.includes(id)) {
    return kept.filter((c) => c !== id);
  }
  const kind = kinds.get(id);
  if (!kind) {
    return kept;
  }
  const same = kept.filter((c) => kinds.get(c) === kind);
  const limit = kind === 'location' ? MAX_LOCATIONS_PER_SCENE : MAX_PROPS_PER_SCENE;
  const drop = same.length >= limit ? same.slice(0, same.length - limit + 1) : [];
  return [...kept.filter((c) => !drop.includes(c)), id];
}

/** Os cenários primeiro, depois os objetos (a ordem que a API já devolve, mantida se a lista mudar aqui). */
export function byKind(items: WorldItem[], kind: WorldKind): WorldItem[] {
  return items.filter((i) => i.kind === kind);
}

/**
 * Etapa "Cenários e objetos" da novela: a IA separa do roteiro (ou o autor cria à mão), cada item ganha uma folha
 * que o autor aprova, e a cena marca quais aparecem (no roteiro). O quadro e o vídeo usam as folhas aprovadas.
 */
@Component({
  selector: 'app-novela-world',
  imports: [TPipe, FormsModule, ButtonModule, ConfirmDialogModule, MessageModule, ChangeDialogComponent],
  providers: [ConfirmationService],
  template: `
    <section class="block" aria-labelledby="world-title" data-novela-world>
      <h2 id="world-title">{{ 'ai.novelaWorld.titulo' | t }}</h2>
      <p class="small muted">{{ 'ai.novelaWorld.explica' | t }}</p>

      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" data-world-error /> }

      <div class="glass-card box">
        <p-button [label]="'ai.novelaWorld.separarComIa' | t" icon="pi pi-sparkles" size="small"
          [loading]="busy() === 'suggest'" [disabled]="busy() !== null || !style()" (onClick)="suggest()" data-world-suggest />
        <p class="small muted">{{ 'ai.novelaWorld.separarExplica' | t }}</p>
      </div>

      <details class="glass-card box" data-world-new>
        <summary>{{ 'ai.novelaWorld.novo' | t }}</summary>
        <div class="form">
          <div class="kinds" role="radiogroup" [attr.aria-label]="'ai.novelaWorld.tipo' | t">
            @for (k of kinds; track k.value) {
              <button type="button" class="chip" role="radio" [class.on]="newKind() === k.value"
                [attr.aria-checked]="newKind() === k.value" (click)="newKind.set(k.value)"
                [attr.data-world-kind]="k.value">{{ k.label }}</button>
            }
          </div>
          <label class="small" for="world-name">{{ 'ai.novelaWorld.nome' | t }}</label>
          <input id="world-name" class="bs-input" maxlength="40" [placeholder]="'ai.novelaWorld.nomeEx' | t"
            [ngModel]="newName()" (ngModelChange)="newName.set($event)" data-world-name />
          <label class="small" for="world-description">{{ 'ai.novelaWorld.descricao' | t }}</label>
          <textarea id="world-description" class="bs-input" rows="3" maxlength="400"
            [placeholder]="'ai.novelaWorld.descricaoEx' | t" [ngModel]="newDescription()"
            (ngModelChange)="newDescription.set($event)" data-world-description></textarea>
          <p-button [label]="'ai.novelaWorld.adicionar' | t" icon="pi pi-plus" size="small" severity="secondary"
            [outlined]="true" [loading]="busy() === 'create'"
            [disabled]="busy() !== null || !newName().trim() || !newDescription().trim()" (onClick)="create()"
            data-world-add />
        </div>
      </details>

      @if (loaded() && items().length === 0) { <p class="muted" data-world-empty>{{ 'ai.novelaWorld.nenhum' | t }}</p> }

      @for (group of groups(); track group.kind) {
        @if (group.items.length) {
          <h3 class="group">{{ group.label }}</h3>
          <ul class="list">
            @for (item of group.items; track item.id) {
              <li class="glass-card item" [attr.data-world-item]="item.name">
                <div class="head">
                  <strong>{{ item.name }}</strong>
                  <span class="small muted">{{ 'ai.novelaWorld.emCenas' | t: { p0: item.scenes } }}</span>
                  @if (item.approved) { <span class="tag ok" data-world-approved>{{ 'ai.novelaWorld.aprovada' | t }}</span> }
                  @else if (item.sheetUrl) { <span class="tag">{{ 'ai.novelaWorld.esperandoAprovacao' | t }}</span> }
                </div>
                @if (editing() === item.id) {
                  <label class="visually-hidden" [for]="'wn-' + item.id">{{ 'ai.novelaWorld.nome' | t }}</label>
                  <input [id]="'wn-' + item.id" class="bs-input" maxlength="40" [ngModel]="editName()"
                    (ngModelChange)="editName.set($event)" data-world-edit-name />
                  <label class="visually-hidden" [for]="'wd-' + item.id">{{ 'ai.novelaWorld.descricao' | t }}</label>
                  <textarea [id]="'wd-' + item.id" class="bs-input" rows="3" maxlength="400" [ngModel]="editDescription()"
                    (ngModelChange)="editDescription.set($event)" data-world-edit-description></textarea>
                  <div class="actions">
                    <p-button [label]="'ai.novelaWorld.salvar' | t" size="small" [loading]="busy() === item.id"
                      [disabled]="busy() !== null || !editName().trim() || !editDescription().trim()"
                      (onClick)="save(item)" data-world-save />
                    <p-button [label]="'ai.novelaWorld.cancelar' | t" size="small" severity="secondary" [text]="true"
                      (onClick)="editing.set(null)" />
                  </div>
                } @else {
                  <p class="small">{{ item.description }}</p>
                }
                <div class="example">
                  @if (item.exampleUrl) {
                    <img class="example-img" [src]="item.exampleUrl" [alt]="('ai.novelaWorld.exemplo' | t) + ': ' + item.name"
                      loading="lazy" data-world-example-img />
                  }
                  <div class="example-text">
                    <p class="small"><strong>{{ 'ai.novelaWorld.exemplo' | t }}</strong> <span class="muted">{{ 'ai.novelaWorld.opcional' | t }}</span></p>
                    <p class="small muted">{{ 'ai.novelaWorld.exemploExplica' | t }}</p>
                    <div class="actions">
                      <label class="file-btn" [class.disabled]="busy() !== null">
                        <input type="file" accept="image/png,image/jpeg,image/webp" class="visually-hidden"
                          [disabled]="busy() !== null" (change)="pickExample(item, $event)" data-world-example-input />
                        <i class="pi pi-image" aria-hidden="true"></i>
                        {{ item.exampleUrl ? ('ai.novelaWorld.trocarImagem' | t) : ('ai.novelaWorld.enviarExemplo' | t) }}
                      </label>
                      @if (item.exampleUrl) {
                        <p-button [label]="'ai.novelaWorld.tirar' | t" size="small" severity="secondary" [text]="true"
                          [disabled]="busy() !== null" (onClick)="removeExample(item)" data-world-example-remove />
                      }
                    </div>
                  </div>
                </div>
                @if (item.sheetUrl) {
                  <img class="sheet" [src]="item.sheetUrl" [alt]="('ai.novelaWorld.folhaDe' | t) + item.name" loading="lazy"
                    data-world-sheet />
                  @if (jobs.reviewing(item.sheetImageId)) {
                    <span class="review-tag" data-image-review>{{ 'ai.novelaJobs.selo' | t }}</span>
                  }
                }
                <div class="actions">
                  <p-button [label]="item.sheetUrl ? ('ai.novelaWorld.gerarDeNovo' | t) : ('ai.novelaWorld.gerarFolha' | t)"
                    icon="pi pi-sparkles" size="small" [severity]="item.sheetUrl ? 'secondary' : 'primary'"
                    [outlined]="!!item.sheetUrl" [loading]="busy() === item.id + ':sheet' || jobs.running('world', item.id)"
                    [disabled]="busy() !== null || jobs.running('world', item.id)"
                    (onClick)="askSheet(item)" data-world-generate />
                  @if (item.sheetUrl) {
                    <p-button [label]="item.approved ? ('ai.novelaWorld.desaprovar' | t) : ('ai.novelaWorld.aprovar' | t)"
                      size="small" [severity]="item.approved ? 'secondary' : 'success'" [text]="item.approved"
                      [disabled]="busy() !== null" (onClick)="approve(item, !item.approved)" data-world-approve />
                  }
                  @if (editing() !== item.id) {
                    <p-button [label]="'ai.novelaWorld.editar' | t" icon="pi pi-pencil" size="small" severity="secondary"
                      [text]="true" [disabled]="busy() !== null" (onClick)="startEdit(item)" data-world-edit />
                  }
                  <p-button [label]="'ai.novelaWorld.apagar' | t" icon="pi pi-trash" size="small" severity="danger"
                    [text]="true" [disabled]="busy() !== null" (onClick)="askDelete(item)" data-world-delete />
                </div>
                @if (jobs.running('world', item.id)) {
                  <p class="small muted" aria-live="polite" data-world-running>{{ 'ai.novelaJobs.gerando' | t }}</p>
                }
              </li>
            }
          </ul>
        }
      }
      <p class="small muted">{{ 'ai.novelaWorld.contaComoIlustracao' | t }}</p>
      <p-button [label]="'ai.novelaWorld.proximoVideos' | t" icon="pi pi-arrow-right" iconPos="right" size="small"
        (onClick)="next.emit()" data-world-next />
    </section>
    <app-change-dialog [open]="!!redoing()" [header]="'ai.novelaWorld.refazerFolha' | t"
      [adjustLabel]="'ai.novelaWorld.ajustarFolha' | t" [label]="'ai.novelaWorld.oQueMudar' | t"
      [placeholder]="'ai.novelaWorld.oQueMudarEx' | t" [hint]="'ai.novelaWorld.refazerExplica' | t"
      (adjust)="redo($event)" (fresh)="redo(null)" (closed)="redoing.set(null)" />
    <p-confirmdialog [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
  `,
  styles: `
    .block h2 { font-size: 1.05rem; margin: 0 0 .5rem; }
    .group { font-size: .95rem; margin: 1rem 0 .5rem; }
    .box { display: flex; flex-direction: column; gap: .5rem; padding: .9rem; margin: .8rem 0; }
    .box summary { cursor: pointer; min-height: var(--bs-touch); display: flex; align-items: center; }
    .form { display: flex; flex-direction: column; gap: .4rem; margin-top: .5rem; }
    .form textarea, .item textarea { width: 100%; font: inherit; }
    .kinds { display: flex; gap: .4rem; flex-wrap: wrap; }
    .chip { min-height: var(--bs-touch); padding: .25rem .8rem; border: 1px solid var(--bs-border); border-radius: 999px;
      background: transparent; color: var(--bs-text-soft); font: inherit; font-size: .85rem; cursor: pointer; }
    .chip.on { border-color: var(--bs-ember); color: var(--bs-text); }
    .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .7rem; }
    .item { display: flex; flex-direction: column; gap: .5rem; padding: .9rem; overflow-wrap: anywhere; }
    .item p { margin: 0; }
    .head { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
    .tag { font-size: .72rem; padding: .1rem .5rem; border: 1px solid var(--bs-border); border-radius: 999px; }
    .tag.ok { border-color: var(--bs-success, #3fb37f); color: var(--bs-success, #3fb37f); }
    .sheet { width: 100%; height: auto; border-radius: 10px; background: #fff; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .example { display: flex; gap: .7rem; align-items: flex-start; padding: .6rem; border: 1px dashed var(--bs-border);
      border-radius: 10px; }
    .example-img { width: 84px; height: 84px; object-fit: cover; border-radius: 8px; flex: none; }
    .example-text { display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
    .file-btn { display: inline-flex; align-items: center; gap: .4rem; min-height: var(--bs-touch); padding: .3rem .8rem;
      border: 1px solid var(--bs-border); border-radius: 8px; font-size: .85rem; cursor: pointer; }
    .file-btn:focus-within { outline: 2px solid var(--bs-ember); outline-offset: 2px; }
    .file-btn.disabled { opacity: .5; cursor: default; }
  `,
})
export class NovelaWorldComponent {
  private readonly api = inject(NovelaApi);
  private readonly confirm = inject(ConfirmationService);
  readonly jobs = inject(NovelaImageJobs);

  readonly bookId = input.required<string>();
  /** O estilo da novela (sem estilo, a folha não sai). */
  readonly style = input<string | null>(null);
  readonly next = output<void>();

  readonly items = signal<WorldItem[]>([]);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
  readonly newKind = signal<WorldKind>('location');
  readonly newName = signal('');
  readonly newDescription = signal('');
  readonly editing = signal<string | null>(null);
  readonly editName = signal('');
  readonly editDescription = signal('');
  readonly redoing = signal<WorldItem | null>(null);
  readonly kinds: { value: WorldKind; label: string }[] = [
    { value: 'location', label: translate('ai.novelaWorld.cenario') },
    { value: 'prop', label: translate('ai.novelaWorld.objeto') },
  ];
  readonly groups = computed(() => [
    { kind: 'location', label: translate('ai.novelaWorld.cenarios'), items: byKind(this.items(), 'location') },
    { kind: 'prop', label: translate('ai.novelaWorld.objetos'), items: byKind(this.items(), 'prop') },
  ]);

  constructor() {
    queueMicrotask(() => {
      this.jobs.watch(this.bookId());
      void this.load();
    });
    // Uma imagem terminou (aqui ou em segundo plano): recarrega os cenários e objetos.
    let seen = this.jobs.finished();
    effect(() => {
      const now = this.jobs.finished();
      if (now !== seen) {
        seen = now;
        untracked(() => void this.load());
      }
    });
  }

  async load(): Promise<void> {
    try {
      this.items.set(await firstValueFrom(this.api.world(this.bookId())));
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaWorld.naoFoiPossivel')));
    } finally {
      this.loaded.set(true);
    }
  }

  async suggest(): Promise<void> {
    await this.run('suggest', async () => this.items.set(await firstValueFrom(this.api.suggestWorld(this.bookId()))));
  }

  async create(): Promise<void> {
    await this.run('create', async () => {
      this.items.set(await firstValueFrom(this.api.createWorld(this.bookId(), this.newKind(), this.newName().trim(),
        this.newDescription().trim())));
      this.newName.set('');
      this.newDescription.set('');
    });
  }

  startEdit(item: WorldItem): void {
    this.editName.set(item.name);
    this.editDescription.set(item.description);
    this.editing.set(item.id);
  }

  async save(item: WorldItem): Promise<void> {
    await this.run(item.id, async () => {
      this.items.set(await firstValueFrom(this.api.updateWorld(this.bookId(), item.id, this.editName().trim(),
        this.editDescription().trim())));
      this.editing.set(null);
    });
  }

  askDelete(item: WorldItem): void {
    this.confirm.confirm({
      header: translate('ai.novelaWorld.apagarTitulo'),
      message: translate('ai.novelaWorld.apagarConfirma', { p0: item.name }),
      acceptLabel: translate('ai.novelaWorld.apagar'),
      rejectLabel: translate('ai.novelaWorld.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.run(item.id, async () =>
        this.items.set(await firstValueFrom(this.api.deleteWorld(this.bookId(), item.id)))),
    });
  }

  /** Sem folha, gera; com folha, pergunta o que mudar (a folha atual vai como referência). */
  askSheet(item: WorldItem): void {
    if (item.sheetUrl) {
      this.redoing.set(item);
    } else {
      void this.sheet(item, null);
    }
  }

  redo(change: string | null): void {
    const item = this.redoing();
    this.redoing.set(null);
    if (item) {
      void this.sheet(item, change);
    }
  }

  private async sheet(item: WorldItem, change: string | null): Promise<void> {
    await this.run(item.id + ':sheet', async () => {
      await this.jobs.start(this.bookId(), this.api.worldSheet(this.bookId(), item.id, change));
    });
  }

  async approve(item: WorldItem, approved: boolean): Promise<void> {
    await this.run(item.id, async () =>
      this.replace(await firstValueFrom(this.api.approveWorld(this.bookId(), item.id, approved))));
  }

  async pickExample(item: WorldItem, event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) {
      return;
    }
    await this.run(item.id, async () => {
      const dataUrl = await compressImage(file, GALLERY_MAX_DIMENSION, 0.85, 'portable');
      this.replace(await firstValueFrom(this.api.setWorldExample(this.bookId(), item.id, dataUrl)));
    });
  }

  async removeExample(item: WorldItem): Promise<void> {
    await this.run(item.id, async () =>
      this.replace(await firstValueFrom(this.api.removeWorldExample(this.bookId(), item.id))));
  }

  private replace(updated: WorldItem): void {
    this.items.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
  }

  private async run(key: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.novelaWorld.naoFoiPossivel')));
    } finally {
      this.busy.set(null);
    }
  }
}
