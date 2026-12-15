import { Component, HostListener, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TextareaModule } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';

import { problemMessage, problemOf } from '../../../core/api/problem';
import { UniverseApi } from '../../../core/api/universe.api';
import {
  AppearanceField,
  AppearanceFormDefinition,
  AppearanceTab,
  AppearanceValue,
  AppearanceValues,
  Character,
  CharacterRole,
  CharacterSheet,
  ContextLine,
  CustomFieldDefinition,
  Portrait,
} from '../../../core/models/api.models';
import { HasUnsavedChanges } from '../../../core/util/unsaved-changes.guard';
import { IllustrationResult } from '../../../core/models/api.models';
import { IllustrationStudioComponent } from '../../../shared/illustration-studio/illustration-studio';
import { BuilderFieldComponent } from '../../../shared/builder/builder-field';
import { ImageGalleryComponent } from '../../../shared/gallery/image-gallery';
import { RelationsCardComponent } from '../relations-card/relations-card';
import { describe, progress, rollEmpty, stableJson, tabsOf, withValue } from '../appearance-values';
import { AiAnswer, aiPrompt, applyAiAnswer } from '../appearance-ai';
import { copyText } from '../../../core/util/copy-text';
import { ROLE_LABEL, ROLE_OPTIONS, SHEET_FIELDS } from '../character-labels';
import { MentionedInComponent } from '../../../shared/mentions/mentioned-in';
import { CustomFieldsComponent, CustomValueChange } from '../../../shared/custom-fields/custom-fields';
import { AiSuggestComponent } from '../../../shared/assist/ai-suggest';
import { appendIdea } from '../../../shared/assist/ideas';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

type Section = 'sheet' | 'appearance' | 'personality';

/** Detalhes da aparência a partir dos quais a ilustração com IA já sai boa. */
export const IMAGE_READY_DETAILS = 50;

interface Draft {
  name: string;
  aliases: string[];
  sheet: CharacterSheet;
  appearance: AppearanceValues;
  custom: AppearanceValues;
}

/**
 * Montador do personagem, como nos jogos: "Ficha" (papel, história, segredos), "Aparência" e "Personalidade",
 * as duas últimas montadas a partir da definição que vem da API. Nada é obrigatório; o retrato em texto
 * mostra ao vivo o que já foi definido. Salva tudo de uma vez; sair com alterações pendentes pede confirmação.
 */
import { AssistApi } from '../../../core/api/assist.api';
import { TimelineSuggestionsComponent } from '../../timeline/timeline-suggestions';

@Component({
  selector: 'app-character-editor',
  imports: [TPipe, 
    RouterLink,
    FormsModule,
    AutoCompleteModule,
    ButtonModule,
    ConfirmDialogModule,
    DialogModule,
    InputTextModule,
    MessageModule,
    ProgressSpinnerModule,
    SelectButtonModule,
    TextareaModule,
    BuilderFieldComponent,
    RelationsCardComponent,
    ImageGalleryComponent,
    IllustrationStudioComponent,
    MentionedInComponent,
    CustomFieldsComponent,
    AiSuggestComponent,
    TimelineSuggestionsComponent,
  ],
  providers: [ConfirmationService],
  templateUrl: './character-editor.html',
  styleUrl: './character-editor.scss',
})
export class CharacterEditorComponent implements HasUnsavedChanges {
  private readonly api = inject(UniverseApi);
  private readonly router = inject(Router);
  private readonly toast = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly bookId = input.required<string>();
  private readonly assist = inject(AssistApi);
  /** Linha do tempo deste personagem com IA (aparece com a IA ligada). */
  readonly aiEnabled = computed(() => this.assist.status()?.enabled === true);
  readonly timelineOpen = signal(false);
  readonly characterId = input.required<string>();

  readonly character = signal<Character | null>(null);
  /** Estúdio Visual: gerar o retrato com IA. */
  readonly studioOpen = signal(false);
  private readonly gallery = viewChild(ImageGalleryComponent);
  readonly form = signal<AppearanceFormDefinition | null>(null);
  readonly draft = signal<Draft>({ name: '', aliases: [], sheet: {}, appearance: {}, custom: {} });
  /** Campos próprios do autor para personagens, neste universo. */
  readonly customDefinition = signal<CustomFieldDefinition>({});
  private readonly saved = signal('');

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly conflict = signal(false);
  readonly section = signal<Section>('sheet');
  readonly tabKey = signal<string | null>(null);

  readonly dirty = computed(() => this.character() !== null && stableJson(this.draft()) !== this.saved());
  /** Abas da seção aberta (Aparência ou Personalidade). */
  readonly groupTabs = computed<AppearanceTab[]>(() => {
    const form = this.form();
    const section = this.section();
    return form && section !== 'sheet' ? tabsOf(form, section) : [];
  });
  readonly tab = computed<AppearanceTab | null>(() => {
    const tabs = this.groupTabs();
    return tabs.find((t) => t.key === this.tabKey()) ?? tabs.at(0) ?? null;
  });
  /** O que já foi definido na seção, em texto: confere-se ao vivo e vira a base da ilustração. */
  readonly portrait = computed(() => describe(this.groupTabs(), this.draft().appearance));
  readonly progress = computed(() => progress(this.groupTabs(), this.draft().appearance));
  /** Os campos ainda vazios da seção, com a aba, para ir direto a cada um. */
  readonly missing = computed(() => {
    const values = this.draft().appearance;
    return this.groupTabs().flatMap((tab) =>
      tab.fields.filter((field) => values[field.key] === undefined).map((field) => ({ tab, field })));
  });
  readonly missingOpen = signal(false);
  /** Com 50 detalhes da aparência a ilustração já sai boa (ou com todos, se o formulário tiver menos). */
  readonly imageThreshold = computed(() => Math.min(IMAGE_READY_DETAILS, this.progress().total));
  readonly enoughForImage = computed(() => this.progress().filled >= this.imageThreshold());

  /** Abre a aba do campo e rola até ele, com o foco no primeiro controle. */
  goTo(tabKey: string, fieldKey: string): void {
    this.tabKey.set(tabKey);
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-field="${CSS.escape(fieldKey)}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.querySelector<HTMLElement>('button, input, textarea')?.focus({ preventScroll: true });
      el?.classList.add('flash');
      setTimeout(() => el?.classList.remove('flash'), 1600);
    });
  }
  readonly nextTab = computed(() => {
    const tabs = this.groupTabs();
    const index = tabs.findIndex((t) => t.key === this.tab()?.key);
    return index >= 0 && index < tabs.length - 1 ? tabs[index + 1] : null;
  });
  /** Quantos campos de cada aba já foram preenchidos (mostrado nas abas). */
  readonly filledByTab = computed(() => {
    const values = this.draft().appearance;
    return Object.fromEntries(
      (this.form()?.tabs ?? []).map((t) => [t.key, t.fields.filter((f) => values[f.key] !== undefined).length]),
    );
  });

  readonly sections = [
    { label: translate('universe.characterEditor.ficha'), value: 'sheet' },
    { label: translate('universe.characterEditor.aparencia'), value: 'appearance' },
    { label: translate('universe.characterEditor.personalidade'), value: 'personality' },
  ];
  readonly roleOptions = ROLE_OPTIONS;
  readonly sheetFields = SHEET_FIELDS;

  constructor() {
    void this.assist.ensureStatus();
    // Recarrega quando o personagem da rota muda: indo de uma ficha para outra (pelo link de uma relação), o
    // Angular reaproveita este componente e só troca o id
    effect(() => {
      this.characterId();
      untracked(() => void this.load());
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty()) {
      event.preventDefault();
    }
  }

  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  /** O retrato mudou na galeria: só a imagem do topo muda; a ficha em edição continua como está. */
  /** Retrato gerado com IA: a biblioteca recarrega e, se virou o retrato, o topo da ficha muda. */
  onIllustration(result: IllustrationResult): void {
    const character = this.character();
    if (result.portrait && character) {
      this.onPortrait({ entityId: character.id, imageId: result.imageId, url: result.url });
    }
    void this.gallery()?.load();
  }

  onPortrait(portrait: Portrait): void {
    this.character.update((c) => (c ? { ...c, portraitId: portrait.imageId, portraitUrl: portrait.url } : c));
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.conflict.set(false);
    try {
      const [character, form] = await Promise.all([
        firstValueFrom(this.api.getCharacter(this.characterId())),
        firstValueFrom(this.api.appearanceForm()),
      ]);
      this.form.set(form);
      this.customDefinition.set(
        await firstValueFrom(this.api.customFields(character.universeId)).catch(() => ({}) as CustomFieldDefinition),
      );
      this.reset(character);
    } catch (error) {
      this.error.set(problemMessage(error, translate('universe.characterEditor.naoFoiPossivelAbrir')));
    } finally {
      this.loading.set(false);
    }
  }

  private reset(character: Character): void {
    this.character.set(character);
    const draft: Draft = {
      name: character.name,
      aliases: [...character.aliases],
      sheet: { ...character.sheet },
      appearance: { ...character.appearance },
      custom: { ...character.custom },
    };
    this.draft.set(draft);
    this.saved.set(stableJson(draft));
  }

  // ===== Ficha =====

  setName(name: string): void {
    this.draft.update((d) => ({ ...d, name }));
  }

  setAliases(aliases: string[] | null): void {
    this.draft.update((d) => ({ ...d, aliases: aliases ?? [] }));
  }

  setRole(role: CharacterRole): void {
    this.setSheet('role', this.draft().sheet.role === role ? '' : role);
  }

  setSheet(key: keyof CharacterSheet, value: string): void {
    this.draft.update((d) => {
      const sheet = { ...d.sheet } as Record<string, string>;
      if (value.trim() === '') {
        delete sheet[key];
      } else {
        sheet[key] = value;
      }
      return { ...d, sheet: sheet as CharacterSheet };
    });
  }

  /** Ideia da IA escolhida: entra no fim do campo, num parágrafo novo, para o autor reescrever. */
  appendSheet(key: keyof CharacterSheet, text: string): void {
    const next = appendIdea(this.draft().sheet[key] ?? '', text, 4000);
    if (next === null) {
      this.toast.add({ severity: 'warn', summary: translate('universe.characterEditor.oCampoFicariaLongo'), life: 4000 });
      return;
    }
    this.setSheet(key, next);
  }

  /** A ficha como está na tela (mesmo sem salvar), para dar contexto às sugestões da IA. */
  readonly sheetContext = (): ContextLine[] => {
    const draft = this.draft();
    const lines: ContextLine[] = [{ label: translate('universe.characterEditor.nome'), text: draft.name }];
    if (draft.sheet.role) {
      lines.push({ label: translate('universe.characterEditor.papelNaHistoria'), text: ROLE_LABEL[draft.sheet.role] });
    }
    if (draft.aliases.length) {
      lines.push({ label: translate('universe.characterEditor.apelidos'), text: draft.aliases.join(', ') });
    }
    for (const field of SHEET_FIELDS) {
      const text = draft.sheet[field.key];
      if (text) {
        lines.push({ label: field.label, text: text.slice(0, 2000) });
      }
    }
    const form = this.form();
    if (form) {
      for (const group of ['appearance', 'personality'] as const) {
        for (const line of describe(tabsOf(form, group), draft.appearance)) {
          lines.push({ label: line.tab, text: line.text.slice(0, 2000) });
        }
      }
    }
    return lines.slice(0, 40);
  };

  setCustom(change: CustomValueChange): void {
    this.draft.update((d) => ({ ...d, custom: withValue(d.custom, change.key, change.value) }));
  }

  selectSection(section: Section): void {
    this.section.set(section);
    this.tabKey.set(null);
  }

  /** Dado: sorteia só o que está vazio na aba. */
  roll(tab: AppearanceTab): void {
    this.setAppearance((values) => rollEmpty(tab, values));
  }

  // ===== Aparência e personalidade =====

  value(field: AppearanceField): AppearanceValue | undefined {
    return this.draft().appearance[field.key];
  }

  private setAppearance(update: (values: AppearanceValues) => AppearanceValues): void {
    this.draft.update((d) => ({ ...d, appearance: update(d.appearance) }));
  }

  setValue(field: AppearanceField, value: AppearanceValue | null): void {
    this.setAppearance((values) => withValue(values, field.key, value));
  }

  // ===== Preencher com outra IA =====

  readonly pasteOpen = signal(false);
  readonly pasteText = signal('');
  /** O que ficou de fora na última colagem (para a pessoa conferir). */
  readonly pasteResult = signal<AiAnswer | null>(null);

  async copyForAi(): Promise<void> {
    const form = this.form();
    if (!form) {
      return;
    }
    const ok = await copyText(aiPrompt(form, this.draft().name));
    this.toast.add(ok
      ? { severity: 'success', summary: translate('universe.characterEditor.fichaCopiada'), detail: translate('universe.characterEditor.coleNumaIaCom'), life: 4000 }
      : { severity: 'error', summary: translate('universe.characterEditor.naoFoiPossivelCopiar'), life: 4000 });
  }

  /** Coloca na ficha o que bateu; a janela só fecha se tudo entrou (senão mostra o que ficou de fora). */
  applyPaste(): void {
    const form = this.form();
    if (!form) {
      return;
    }
    const result = applyAiAnswer(form, this.draft().appearance, this.pasteText());
    this.setAppearance(() => result.values);
    this.pasteResult.set(result);
    if (result.filled.length) {
      this.toast.add({ severity: 'success', summary: translate('universe.characterEditor.camposPreenchidos', { p0: result.filled.length }),
        detail: translate('universe.characterEditor.confiraEToqueEm'), life: 4000 });
    }
    if (!result.ignored.length) {
      this.pasteOpen.set(false);
      this.pasteText.set('');
      this.pasteResult.set(null);
    }
  }

  // ===== Salvar =====

  async save(): Promise<void> {
    const character = this.character();
    const draft = this.draft();
    if (!character || !draft.name.trim()) {
      return;
    }
    this.saving.set(true);
    try {
      const saved = await firstValueFrom(
        this.api.updateCharacter(character.id, { version: character.version, ...draft }),
      );
      this.reset(saved);
      this.toast.add({ severity: 'success', summary: translate('universe.characterEditor.personagemSalvo'), life: 2500 });
    } catch (error) {
      if (problemOf(error)?.code === 'character_version_conflict') {
        this.conflict.set(true);
      } else {
        this.toast.add({ severity: 'error', summary: problemMessage(error), life: 6000 });
      }
    } finally {
      this.saving.set(false);
    }
  }

  discard(): void {
    const character = this.character();
    if (character) {
      this.reset(character);
    }
  }

  confirmDelete(): void {
    const character = this.character();
    if (!character) {
      return;
    }
    this.confirm.confirm({
      header: translate('universe.characterEditor.excluirPersonagem'),
      message: translate('universe.characterEditor.aFichaDeVai', { p0: character.name }),
      acceptLabel: translate('universe.characterEditor.excluir'),
      rejectLabel: translate('universe.characterEditor.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => void this.delete(character),
    });
  }

  private async delete(character: Character): Promise<void> {
    try {
      await firstValueFrom(this.api.deleteCharacter(character.id));
      this.saved.set(stableJson(this.draft())); // nada a perguntar ao sair
      this.toast.add({ severity: 'success', summary: translate('universe.characterEditor.foiExcluido', { p0: character.name }), life: 3000 });
      await this.router.navigate(['/books', this.bookId(), 'characters']);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }
}
