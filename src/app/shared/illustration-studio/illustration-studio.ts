import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../core/api/assist.api';
import { IllustrationApi } from '../../core/api/illustration.api';
import { problemMessage } from '../../core/api/problem';
import { UniverseApi } from '../../core/api/universe.api';
import {
  ChapterSummary,
  CharacterSummary,
  IllustrationKind,
  IllustrationResult,
  IllustrationStatus,
  IllustrationStyle,
  PlaceSummary,
} from '../../core/models/api.models';
import {
  ART_STYLES,
  BACKGROUNDS,
  DETAILS,
  EXPRESSIONS,
  FORMATS,
  FRAMINGS,
  MAX_EXTRA,
  MAX_SCENE,
  MAX_SCENE_CHARACTERS,
  MAX_SUBJECT,
  MOODS,
  PALETTES,
  SHOTS,
  TIMES,
  nextSlot,
  saveStyle,
  savedStyle,
} from './illustration-options';
import { translate } from '../../core/i18n/i18n';
import { compressImage } from '../../core/util/image';
import { GALLERY_MAX_DIMENSION } from '../gallery/image-gallery';
import { PaidFeatureComponent } from '../paid-feature/paid-feature';
import { TPipe } from '../../core/i18n/t.pipe';

/** Palavras mínimas do capítulo para a IA tirar dele o tema da capa (igual à API). */
const MIN_THEME_WORDS = 50;

/**
 * Estúdio Visual (§4.8): gera com IA o retrato de um personagem (a partir da aparência da ficha), a cena de um
 * capítulo (com o lugar do universo e os retratos dos personagens como referência) ou a arte da capa de um livro
 * (sem letras; o título entra no editor de capa; com o tema em branco, sai da sinopse, de quem e de onde). Tudo o que o formulário pede vira texto estruturado no
 * servidor: nenhum modelo de texto participa. O estilo fica guardado por universo, para as imagens saírem coerentes.
 */
/** Só o retrato leva a imagem de exemplo do autor como referência. */
export function exampleReference(kind: IllustrationKind, example: { id: string } | null): string[] | null {
  return kind === 'portrait' && example ? [example.id] : null;
}

@Component({
  selector: 'app-illustration-studio',
  imports: [TPipe, FormsModule, ButtonModule, DialogModule, MessageModule, ProgressSpinnerModule, PaidFeatureComponent],
  templateUrl: './illustration-studio.html',
  styleUrl: './illustration-studio.scss',
})
export class IllustrationStudioComponent {
  private readonly api = inject(IllustrationApi);
  private readonly universes = inject(UniverseApi);
  private readonly assist = inject(AssistApi);
  /** Temas de capa pela IA a partir de um capítulo: só no Autor (sem o status ainda, mostra o botão). */
  readonly themesAllowed = computed(() => this.assist.status()?.aiCover !== false);
  private readonly statusLoaded = this.assist.ensureStatus();

  readonly visible = model(false);
  readonly kind = input.required<IllustrationKind>();
  readonly universeId = input.required<string | null>();
  /** Retrato: o personagem. */
  readonly characterId = input<string | null>(null);
  readonly characterName = input<string | null>(null);
  /** Capa: o livro e a sinopse (com o tema em branco, a capa sai dela, de quem e de onde). */
  readonly bookId = input<string | null>(null);
  readonly bookTitle = input<string | null>(null);
  readonly bookSynopsis = input<string | null>(null);
  /** Capa: os capítulos do livro, para tirar o tema de um deles com IA. */
  readonly chapters = input<ChapterSummary[]>([]);
  /** Capítulos com texto bastante para a IA tirar um tema (os concluídos primeiro). */
  readonly themeChapters = computed(() => [...this.chapters()]
    .filter((c) => c.wordCount >= MIN_THEME_WORDS)
    .sort((a, b) => Number(!!b.completedAt) - Number(!!a.completedAt) || a.position - b.position));
  readonly themeChapterId = signal<string | null>(null);
  readonly themes = signal<{ title: string; text: string }[]>([]);
  readonly loadingThemes = signal(false);
  readonly generated = output<IllustrationResult>();

  readonly arts = ART_STYLES;
  readonly palettes = PALETTES;
  readonly details = DETAILS;
  readonly backgrounds = BACKGROUNDS;
  readonly framings = FRAMINGS;
  readonly expressions = EXPRESSIONS;
  readonly formats = FORMATS;
  readonly times = TIMES;
  readonly moods = MOODS;
  readonly shots = SHOTS;
  readonly maxScene = MAX_SCENE;
  readonly maxSubject = MAX_SUBJECT;
  readonly maxExtra = MAX_EXTRA;
  readonly maxCharacters = MAX_SCENE_CHARACTERS;

  readonly status = signal<IllustrationStatus | null>(null);
  readonly characters = signal<CharacterSummary[]>([]);
  readonly places = signal<PlaceSummary[]>([]);
  readonly style = signal<IllustrationStyle>(savedStyle(''));
  readonly chosen = signal<string[]>([]);
  readonly placeId = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<IllustrationResult | null>(null);
  /** "Gerar outra" pergunta o que mudar antes (a imagem atual vai como referência). */
  readonly adjusting = signal(false);
  change = '';

  framing = 'half';
  expression = 'neutral';
  format = 'opening';
  timeOfDay = '';
  mood = '';
  shot = '';
  scene = '';
  subject = '';
  extra = '';
  setAsPortrait = true;
  /** Retrato: a imagem de exemplo enviada agora (vai para a galeria do personagem e segue como referência). */
  readonly example = signal<{ id: string; url: string } | null>(null);
  readonly uploadingExample = signal(false);

  readonly limitReached = computed(() => (this.status()?.remaining ?? 1) <= 0);
  readonly nextSlotText = computed(() => nextSlot(this.status()?.nextAt ?? null));
  readonly title = computed(() => {
    switch (this.kind()) {
      case 'portrait': return translate('ai.illustrationStudio.retratoComIa');
      case 'cover': return translate('ai.illustrationStudio.arteDaCapaCom');
      default: return translate('ai.illustrationStudio.ilustracaoDaCenaCom');
    }
  });

  async open(): Promise<void> {
    const universeId = this.universeId();
    if (!universeId) {
      return;
    }
    this.style.set(savedStyle(universeId));
    this.result.set(null);
    this.adjusting.set(false);
    this.error.set(null);
    this.themes.set([]);
    try {
      this.status.set(await firstValueFrom(this.api.status()));
      if (this.kind() !== 'portrait') {
        this.characters.set(await firstValueFrom(this.universes.listCharacters(universeId)));
      }
      if (this.kind() === 'scene' || this.kind() === 'cover') {
        this.places.set(await firstValueFrom(this.universes.listPlaces(universeId)));
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.illustrationStudio.naoFoiPossivelAbrir')));
    }
  }

  setStyle(change: Partial<IllustrationStyle>): void {
    this.style.update((s) => ({ ...s, ...change }));
  }

  toggleCharacter(id: string): void {
    this.chosen.update((list) => {
      if (list.includes(id)) {
        return list.filter((c) => c !== id);
      }
      return list.length >= MAX_SCENE_CHARACTERS ? list : [...list, id];
    });
  }

  togglePlace(id: string): void {
    this.placeId.update((current) => (current === id ? null : id));
  }

  /** Um chip opcional: tocar de novo desmarca. */
  toggle(field: 'timeOfDay' | 'mood' | 'shot', value: string): void {
    this[field] = this[field] === value ? '' : value;
  }

  canGenerate(): boolean {
    if (this.busy() || this.limitReached() || !this.status()?.enabled) {
      return false;
    }
    switch (this.kind()) {
      case 'portrait': return !!this.characterId();
      case 'cover': return !!this.bookId() && this.coverHasSomething();
      default: return this.scene.trim().length > 0;
    }
  }

  /** A capa precisa de um tema, ou de algo do universo para sair dele: sinopse, quem ou onde. */
  coverHasSomething(): boolean {
    return this.subject.trim().length > 0 || !!this.bookSynopsis()?.trim() || this.chosen().length > 0
      || !!this.placeId();
  }

  /** A IA lê o capítulo escolhido e devolve até 3 temas de capa (um uso de IA). */
  async suggestThemes(): Promise<void> {
    const bookId = this.bookId();
    const chapterId = this.themeChapterId() ?? this.themeChapters()[0]?.id ?? null;
    if (!bookId || !chapterId || this.loadingThemes()) {
      return;
    }
    this.themeChapterId.set(chapterId);
    this.loadingThemes.set(true);
    this.error.set(null);
    try {
      const result = await firstValueFrom(this.assist.coverIdeas(bookId, chapterId));
      this.themes.set(result.themes);
      if (!result.themes.length) {
        this.error.set(translate('ai.illustrationStudio.nenhumTema'));
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.illustrationStudio.naoFoiPossivelTemas')));
    } finally {
      this.loadingThemes.set(false);
    }
  }

  pickTheme(text: string): void {
    this.subject = text.slice(0, this.maxSubject);
  }

  askAgain(): void {
    this.change = '';
    this.adjusting.set(true);
  }

  /** Volta ao formulário para gerar do zero. */
  startOver(): void {
    this.adjusting.set(false);
    this.result.set(null);
  }

  async adjust(imageId: string): Promise<void> {
    const change = this.change.trim();
    if (!change) {
      return;
    }
    this.adjusting.set(false);
    this.result.set(null);
    await this.generate({ editImageId: imageId, change });
  }

  async generate(edit: { editImageId: string; change: string } | null = null): Promise<void> {
    const universeId = this.universeId();
    if (!universeId || !this.canGenerate()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    saveStyle(universeId, this.style());
    const kind = this.kind();
    try {
      const result = await firstValueFrom(
        this.api.generate({
          ...this.style(),
          kind,
          universeId,
          characterId: kind === 'portrait' ? this.characterId() : null,
          characterIds: kind === 'portrait' ? [] : this.chosen(),
          scene: kind === 'scene' ? this.scene.trim() : null,
          format: kind === 'scene' ? this.format : null,
          placeId: kind === 'portrait' ? null : this.placeId(),
          timeOfDay: kind === 'scene' ? this.timeOfDay || null : null,
          shot: kind === 'scene' ? this.shot || null : null,
          mood: kind === 'portrait' ? null : this.mood || null,
          framing: kind === 'portrait' ? this.framing : null,
          expression: kind === 'portrait' ? this.expression : null,
          bookId: kind === 'cover' ? this.bookId() : null,
          subject: kind === 'cover' ? this.subject.trim() || null : null,
          extra: this.extra.trim() || null,
          setAsPortrait: kind === 'portrait' && this.setAsPortrait,
          editImageId: edit?.editImageId ?? null,
          change: edit?.change ?? null,
          referenceImageIds: exampleReference(kind, this.example()),
        }),
      );
      this.result.set(result);
      this.status.update((s) => (s ? { ...s, remaining: result.remaining } : s));
      this.generated.emit(result);
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.illustrationStudio.naoFoiPossivelGerar')));
    } finally {
      this.busy.set(false);
    }
  }

  /** Retrato: envia a imagem de exemplo para a galeria do personagem; o retrato atual fica como está. */
  async pickExample(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const universeId = this.universeId();
    const characterId = this.characterId();
    if (!file || !universeId || !characterId) {
      return;
    }
    this.uploadingExample.set(true);
    this.error.set(null);
    try {
      const dataUrl = await compressImage(file, GALLERY_MAX_DIMENSION, 0.85, 'portable');
      const caption = translate('ai.illustrationStudio.legendaExemplo', { p0: this.characterName() ?? '' }).trim();
      const image = await firstValueFrom(this.universes.uploadImage(universeId, dataUrl, caption, [characterId]));
      this.example.set({ id: image.id, url: image.url });
    } catch (error) {
      this.error.set(problemMessage(error, translate('ai.illustrationStudio.naoFoiPossivelEnviarExemplo')));
    } finally {
      this.uploadingExample.set(false);
    }
  }

  close(): void {
    this.visible.set(false);
  }
}
