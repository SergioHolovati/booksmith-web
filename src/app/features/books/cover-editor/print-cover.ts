import {
  Component,
  DestroyRef,
  ElementRef,
  WritableSignal,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ExportApi } from '../../../core/api/export.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { problemMessage } from '../../../core/api/problem';
import { UniverseApi } from '../../../core/api/universe.api';
import { AuthService } from '../../../core/auth/auth.service';
import { BookDetail, CoverDesign, PrintCoverSpec, PrintProfile, UniverseImage } from '../../../core/models/api.models';
import { copyText } from '../../../core/util/copy-text';
import { saveFile } from '../../../core/util/save-file';
import { TRIM_OPTIONS, parseCoverSpec, specTemplate } from './cover-spec';
import { initialDesign } from './cover-editor';
import { PRINT_PX_PER_MM, drawPrintCover, printSize } from './print-cover-canvas';
import { isbn13 } from './isbn-barcode';
import { IllustrationPickerComponent } from '../../editor/illustration/illustration-picker';
import { appLocale, translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

export const PROFILES: { value: PrintProfile; label: string; hint: string }[] = [
  { value: 'kdp-white', label: translate('books.printCover.kdpPapelBranco'), hint: translate('books.printCover.amazonMioloPretoE') },
  { value: 'kdp-cream', label: translate('books.printCover.kdpPapelCreme'), hint: translate('books.printCover.amazonOMaisComum') },
  { value: 'kdp-color-premium', label: translate('books.printCover.kdpColoridoPremium'), hint: translate('books.printCover.amazonMioloColorido') },
  { value: 'custom', label: translate('books.printCover.outraGrafica'), hint: translate('books.printCover.clubeDeAutoresUiclap') },
];

/** "12,5" ou "12.5" → 12.5; vazio ou inválido → null. */
export function parseMm(text: string): number | null {
  const value = Number.parseFloat(text.trim().replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** "315,4 × 216,4 mm". */
export function mm(value: number): string {
  return value.toLocaleString(appLocale(), { maximumFractionDigits: 1 });
}

/**
 * Capa para gráfica (`/books/:id/capa/grafica`): a capa aberta (contracapa + lombada + frente) nas medidas do
 * destino. A lombada sai do número de páginas do PDF diagramado; o PDF da capa é montado no servidor a partir da
 * imagem desenhada aqui em 300 DPI.
 */
@Component({
  selector: 'app-print-cover',
  imports: [TPipe, RouterLink, FormsModule, TextareaModule, ButtonModule, InputTextModule, MessageModule, ProgressSpinnerModule,
    IllustrationPickerComponent],
  templateUrl: './print-cover.html',
  styleUrl: './print-cover.scss',
})
export class PrintCoverComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly exportApi = inject(ExportApi);
  private readonly universeApi = inject(UniverseApi);
  private readonly auth = inject(AuthService);

  readonly bookId = input.required<string>();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  readonly profiles = PROFILES;
  readonly mm = mm;
  readonly book = signal<BookDetail | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly profile = signal<PrintProfile>('kdp-cream');
  readonly spineMm = signal<number | null>(null);
  readonly bleedMm = signal<number | null>(3);
  readonly spec = signal<PrintCoverSpec | null>(null);
  readonly specError = signal<string | null>(null);
  readonly loadingSpec = signal(false);
  readonly generating = signal(false);
  readonly generateError = signal<string | null>(null);
  readonly fontsReady = signal(false);
  private readonly background = signal<HTMLImageElement | null>(null);
  /** A frente vinda do PDF importado (a imagem de capa do livro), para a prévia e o desenho em 300 DPI. */
  private readonly frontImage = signal<HTMLImageElement | null>(null);
  readonly importing = signal(false);
  readonly importError = signal<string | null>(null);
  /** Texto da contracapa editado aqui (capa importada em PDF, sem o editor de capa). */
  readonly backText = signal('');
  // Contracapa completa: fundo, foto e mini biografia de quem escreveu, código de barras
  readonly backImageId = signal<string | null>(null);
  readonly backShade = signal(0);
  readonly backPhoto = signal(false);
  readonly backBio = signal('');
  readonly barcode = signal(true);
  private readonly backImage = signal<HTMLImageElement | null>(null);
  private readonly authorPhoto = signal<HTMLImageElement | null>(null);
  readonly backPickerOpen = signal(false);
  /** Orelhas (só em outra gráfica): a largura de cada uma, em mm; null = sem orelhas. */
  readonly flapMm = signal<number | null>(null);
  readonly flapText = signal('');
  /** O ISBN do impresso (guia de publicação), para o código de barras. */
  readonly isbn = computed(() => this.book()?.publishing?.isbnPrint ?? null);
  readonly isbnValid = computed(() => !!isbn13(this.isbn()));
  readonly hasAuthorPhoto = computed(() => !!this.book()?.pages?.authorPhotoId);
  /**
   * Especificações da capa que vai ser importada: o tamanho do livro (começa com o da diagramação), a lombada e a
   * sangria. Com o tamanho, a frente sai recortada no corte, sem sangria e sem marcas de corte.
   */
  readonly trims = TRIM_OPTIONS;
  readonly specTrim = signal<string | null>(null);
  readonly specSpine = signal('');
  readonly specBleed = signal('');
  readonly specText = signal('');
  readonly specRead = signal<string | null>(null);
  readonly copied = signal(false);
  /** A capa em cores de impressão (CMYK, PDF/X-1a), como o miolo para gráfica. */
  readonly cmyk = signal(true);
  /** Baixando o modelo da capa em PDF. */
  readonly downloadingTemplate = signal(false);
  readonly changingTrim = signal(false);
  /** A capa importada foi feita para outro tamanho de livro que o da diagramação. */
  readonly trimMismatch = computed(() => {
    const pdf = this.coverPdf();
    const book = this.book();
    return pdf?.trim && book && pdf.trim !== book.layout.trim ? pdf.trim : null;
  });
  readonly trimLabel = (trim: string | null | undefined) => TRIM_OPTIONS.find((t) => t.value === trim)?.label ?? '';

  /** O desenho: o salvo, ou o inicial (capa importada sem desenho). O texto da contracapa é o desta tela. */
  readonly design = computed<CoverDesign | null>(() => {
    const book = this.book();
    if (!book) {
      return null;
    }
    const base = book.coverDesign ?? initialDesign(book.title, this.auth.user()?.displayName ?? null, book.synopsis);
    return {
      ...base,
      backText: this.backText().trim() || null,
      backImageId: this.backImageId(),
      backShade: this.backShade(),
      backPhoto: this.backPhoto(),
      backBio: this.backBio().trim() || null,
      barcode: this.barcode(),
      flapText: this.flapText().trim() || null,
    };
  });
  readonly coverPdf = computed(() => this.book()?.coverPdf ?? null);
  readonly canUse = computed(() => !!this.book()?.coverDesign || !!this.coverPdf());

  /** Escala da prévia: a capa aberta cabe em ~700 px de largura. */
  readonly previewScale = computed(() => {
    const spec = this.spec();
    return spec ? 700 / spec.widthMm : 1;
  });
  readonly previewSize = computed(() => {
    const spec = this.spec();
    return spec ? printSize(spec, this.previewScale()) : { width: 0, height: 0 };
  });

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
    queueMicrotask(() => void this.load());
    void Promise.all(['600 100px Literata', '400 100px Literata', '600 100px Inter', '400 100px Inter'].map((f) => document.fonts.load(f)))
      .catch(() => undefined)
      .then(() => this.fontsReady.set(true));
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      const spec = this.spec();
      const design = this.design();
      const image = this.background();
      const frontImage = this.coverPdf()?.kind === 'front' ? this.frontImage() : null;
      this.backImage();
      this.authorPhoto();
      this.fontsReady();
      const size = this.previewSize();
      if (!canvas || !spec || !design) {
        return;
      }
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawPrintCover(ctx, design, image, spec, {
          pxPerMm: this.previewScale(), guides: true, frontImage, ...this.backOptions(),
        });
      }
    });
  }

  async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const book = await firstValueFrom(this.api.getBook(this.bookId()));
      this.book.set(book);
      this.backText.set(book.coverDesign?.backText ?? book.synopsis ?? '');
      this.backImageId.set(book.coverDesign?.backImageId ?? null);
      this.backShade.set(book.coverDesign?.backShade ?? 0);
      this.backPhoto.set(book.coverDesign?.backPhoto ?? false);
      this.backBio.set(book.coverDesign?.backBio ?? '');
      this.barcode.set(book.coverDesign?.barcode ?? true);
      this.flapText.set(book.coverDesign?.flapText ?? book.synopsis ?? '');
      this.specTrim.update((trim) => trim ?? book.coverPdf?.trim ?? book.layout.trim);
      const imageId = book.coverDesign?.imageId;
      const wanted = [imageId, book.coverDesign?.backImageId, book.pages?.authorPhotoId];
      if (wanted.some((id) => !!id) && book.universeId) {
        const images = await firstValueFrom(this.universeApi.listImages(book.universeId));
        const url = (id: string | null | undefined) => (id ? (images.find((i) => i.id === id)?.url ?? null) : null);
        this.loadImage(url(imageId), this.background);
        this.loadImage(url(book.coverDesign?.backImageId), this.backImage);
        this.loadImage(url(book.pages?.authorPhotoId), this.authorPhoto);
      }
      this.loadImage(book.coverPdf ? book.coverUrl : null, this.frontImage);
      // As medidas valem mesmo sem capa: o modelo da capa sai delas
      if (book.chapters.length > 0) {
        void this.fetchSpec();
      }
    } catch (error) {
      this.loadError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelAbrir')));
    }
  }

  /** O que a contracapa desenha além do texto (a mesma coisa na prévia e no arquivo para a gráfica). */
  private backOptions(): { backImage: HTMLImageElement | null; authorPhoto: HTMLImageElement | null; isbn: string | null } {
    return { backImage: this.backImage(), authorPhoto: this.authorPhoto(), isbn: this.isbn() };
  }

  pickBackImage(image: UniverseImage): void {
    this.backImageId.set(image.id);
    this.loadImage(image.url, this.backImage);
  }

  removeBackImage(): void {
    this.backImageId.set(null);
    this.backImage.set(null);
  }

  private loadImage(url: string | null, target: WritableSignal<HTMLImageElement | null>): void {
    if (!url) {
      target.set(null);
      return;
    }
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => target.set(image);
    image.src = url;
  }

  /** Capa feita fora do app, em PDF: só a frente ou a capa aberta. */
  async importPdf(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.importing.set(true);
    this.importError.set(null);
    try {
      const result = await firstValueFrom(
        this.api.importCoverPdf(this.bookId(), file, {
          trim: this.specTrim(),
          spineMm: parseMm(this.specSpine()),
          bleedMm: parseMm(this.specBleed()),
        }),
      );
      this.book.update((book) => (book ? { ...book, coverUrl: result.coverUrl, coverPdf: result.coverPdf } : book));
      this.loadImage(result.coverPdf.kind === 'front' ? result.coverUrl : null, this.frontImage);
      if ((this.book()?.chapters.length ?? 0) > 0 && (this.profile() !== 'custom' || this.spineMm())) {
        void this.fetchSpec();
      }
    } catch (error) {
      this.importError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelImportar')));
    } finally {
      this.importing.set(false);
    }
  }

  /** Lê a especificação colada (do designer, da gráfica ou de outra IA) e preenche os campos. */
  readSpec(): void {
    const found = parseCoverSpec(this.specText());
    if (found.trim) {
      this.specTrim.set(found.trim);
    }
    if (typeof found.spineMm === 'number') {
      this.specSpine.set(String(found.spineMm).replace('.', ','));
    }
    if (typeof found.bleedMm === 'number') {
      this.specBleed.set(String(found.bleedMm).replace('.', ','));
    }
    const parts = [
      found.trim ? `tamanho ${this.trimLabel(found.trim)}` : null,
      typeof found.spineMm === 'number' ? translate('books.printCover.lombadaMm', { p0: mm(found.spineMm) }) : null,
      typeof found.bleedMm === 'number' ? translate('books.printCover.sangriaMm', { p0: mm(found.bleedMm) }) : null,
    ].filter(Boolean);
    this.specRead.set(parts.length ? translate('books.printCover.lido', { p0: parts.join(', ') }) : translate('books.printCover.naoAcheiTamanhoLombada'));
  }

  /** Muda a diagramação para o tamanho da capa importada e refaz as medidas. */
  async useCoverTrim(): Promise<void> {
    const book = this.book();
    const trim = this.trimMismatch();
    if (!book || !trim) {
      return;
    }
    this.changingTrim.set(true);
    try {
      const layout = await firstValueFrom(
        this.api.updateLayout(this.bookId(), { ...book.layout, trim: trim as typeof book.layout.trim }),
      );
      this.book.update((current) => (current ? { ...current, layout } : current));
      await this.fetchSpec();
    } catch (error) {
      this.specError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelMudar')));
    } finally {
      this.changingTrim.set(false);
    }
  }

  /** Copia o modelo de especificação com as medidas deste livro, para mandar a quem for fazer a capa. */
  async copyTemplate(): Promise<void> {
    const spec = this.spec();
    const book = this.book();
    if (!spec || !book) {
      return;
    }
    const profile = PROFILES.find((p) => p.value === this.profile())?.label ?? '';
    this.copied.set(await copyText(specTemplate(spec, book.title, this.auth.user()?.displayName ?? null, profile)));
    setTimeout(() => this.copied.set(false), 3000);
  }

  /** O modelo da capa em PDF, nas medidas deste livro e deste destino, para desenhar a capa por cima. */
  async downloadTemplate(): Promise<void> {
    const custom = this.profile() === 'custom';
    this.downloadingTemplate.set(true);
    this.specError.set(null);
    try {
      saveFile(await firstValueFrom(this.exportApi.printCoverTemplate(this.bookId(), this.profile(),
        custom ? this.spineMm() : null, custom ? this.bleedMm() : null, custom ? this.flapMm() : null)));
    } catch (error) {
      this.specError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelBaixar')));
    } finally {
      this.downloadingTemplate.set(false);
    }
  }

  async removePdf(): Promise<void> {
    try {
      await firstValueFrom(this.api.removeCoverPdf(this.bookId()));
      this.book.update((book) => (book ? { ...book, coverPdf: null } : book));
      this.frontImage.set(null);
      void this.fetchSpec();
    } catch (error) {
      this.importError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelTirar')));
    }
  }

  chooseProfile(profile: PrintProfile): void {
    this.profile.set(profile);
    this.spec.set(null);
    this.specError.set(null);
    if (profile !== 'custom' || this.spineMm()) {
      void this.fetchSpec();
    }
  }

  /** Medida digitada ("12,5" ou "12.5"): espera parar de digitar antes de pedir as medidas de novo. */
  setCustom(key: 'spine' | 'bleed' | 'flap', text: string): void {
    ({ spine: this.spineMm, bleed: this.bleedMm, flap: this.flapMm })[key].set(parseMm(text));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.spineMm()) {
        void this.fetchSpec();
      }
    }, 500);
  }

  async fetchSpec(): Promise<void> {
    const custom = this.profile() === 'custom';
    this.loadingSpec.set(true);
    this.specError.set(null);
    try {
      this.spec.set(
        await firstValueFrom(
          this.exportApi.printCoverSpec(this.bookId(), this.profile(), custom ? this.spineMm() : null,
            custom ? this.bleedMm() : null, custom ? this.flapMm() : null),
        ),
      );
    } catch (error) {
      this.spec.set(null);
      this.specError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelCalcular')));
    } finally {
      this.loadingSpec.set(false);
    }
  }

  /**
   * Desenha em 300 DPI fora da tela (sem as linhas-guia) e manda para virar PDF. Capa aberta importada que bate
   * com as medidas sai como veio, sem desenho.
   */
  async generate(): Promise<void> {
    const spec = this.spec();
    const design = this.design();
    if (!spec || !design) {
      return;
    }
    this.generating.set(true);
    this.generateError.set(null);
    try {
      const pdf = this.coverPdf();
      if (pdf?.kind !== 'wrap') {
        // A contracapa montada aqui (texto, fundo, foto, código de barras) fica guardada no livro
        const saved = await firstValueFrom(this.api.saveCoverDesign(this.bookId(), design));
        this.book.update((book) => (book ? { ...book, coverDesign: saved } : book));
      }
      const custom = this.profile() === 'custom';
      if (pdf?.kind === 'wrap') {
        saveFile(
          await firstValueFrom(
            this.exportApi.printCover(this.bookId(), {
              profile: this.profile(),
              spineMm: custom ? this.spineMm() : null,
              bleedMm: custom ? this.bleedMm() : null,
              flapMm: custom ? this.flapMm() : null,
              image: '',
            }),
          ),
        );
        return;
      }
      const size = printSize(spec, PRINT_PX_PER_MM);
      const canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('canvas');
      }
      drawPrintCover(ctx, design, this.background(), spec, {
        pxPerMm: PRINT_PX_PER_MM,
        guides: false,
        frontImage: pdf?.kind === 'front' ? this.frontImage() : null,
        ...this.backOptions(),
      });
      const file = await firstValueFrom(
        this.exportApi.printCover(this.bookId(), {
          profile: this.profile(),
          spineMm: custom ? this.spineMm() : null,
          bleedMm: custom ? this.bleedMm() : null,
          flapMm: custom ? this.flapMm() : null,
          image: canvas.toDataURL('image/jpeg', 0.92),
          cmyk: this.cmyk() && !spec.imported,
        }),
      );
      saveFile(file);
    } catch (error) {
      this.generateError.set(problemMessage(error, translate('books.printCover.naoFoiPossivelGerar')));
    } finally {
      this.generating.set(false);
    }
  }
}
