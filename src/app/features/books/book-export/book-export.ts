import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ExportApi, ExportFormat, ExportedFile } from '../../../core/api/export.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { problemMessage } from '../../../core/api/problem';
import { BookDetail } from '../../../core/models/api.models';
import { saveFile } from '../../../core/util/save-file';
import { MODELS, normalizeLayout, sameLayout, trimLabel } from '../book-layout/book-layout';
import { pageCount } from '../book-pages/book-pages';
import { appLocale, translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

interface FormatOption {
  format: ExportFormat;
  title: string;
  icon: string;
  description: string;
}

const FORMATS: FormatOption[] = [
  {
    format: 'epub',
    title: 'ePub',
    icon: 'pi pi-book',
    description: translate('books.bookExport.paraLeitoresDigitaisKindle'),
  },
  {
    format: 'pdf',
    title: translate('books.bookExport.pdfDeLeitura'),
    icon: 'pi pi-file-pdf',
    description: translate('books.bookExport.paginasDeLivroCom'),
  },
  {
    format: 'pdfx',
    title: translate('books.bookExport.pdfParaGrafica'),
    icon: 'pi pi-print',
    description:
      translate('books.bookExport.oMioloParaImprimir'),
  },
  {
    format: 'docx',
    title: translate('books.bookExport.word'),
    icon: 'pi pi-file-word',
    description:
      translate('books.bookExport.manuscritoParaEditorasConcursos'),
  },
];

/** "Clássico · A5, letra 11", ou o tamanho e a letra quando as escolhas não batem com um modelo. */
export function layoutSummary(book: BookDetail): string {
  const layout = normalizeLayout(book.layout);
  const model = MODELS.find((m) => sameLayout(m.layout, layout));
  const trim = trimLabel(layout);
  const details = translate('books.bookExport.letra', { p0: trim, p1: String(layout.fontSize).replace('.', ',') });
  return model ? `${model.name} · ${details}` : translate('books.bookExport.personalizada', { p0: details });
}

/** Tamanho legível: "84 KB", "1,2 MB". */
export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString(appLocale(), { maximumFractionDigits: 1 })} MB`;
}

/**
 * Baixar o livro: gera o arquivo na hora e oferece salvar no aparelho ou, no celular, enviar direto para
 * outro app (Kindle, Drive, WhatsApp). O envio precisa do arquivo pronto antes do toque, por isso são dois passos.
 */
@Component({
  selector: 'app-book-export',
  imports: [TPipe, RouterLink, ButtonModule, MessageModule, ProgressSpinnerModule],
  templateUrl: './book-export.html',
  styleUrl: './book-export.scss',
})
export class BookExportComponent {
  private readonly api = inject(ManuscriptApi);
  private readonly exportApi = inject(ExportApi);

  readonly bookId = input.required<string>();

  readonly formats = FORMATS;
  readonly fileSize = fileSize;
  readonly layoutSummary = layoutSummary;
  readonly pageCount = (pages: BookDetail['pages'] | undefined) => (pages ? pageCount(pages) : 0);
  readonly book = signal<BookDetail | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly generating = signal<ExportFormat | null>(null);
  readonly ready = signal<Partial<Record<ExportFormat, ExportedFile>>>({});
  readonly errors = signal<Partial<Record<ExportFormat, string>>>({});

  constructor() {
    queueMicrotask(() => void this.loadBook());
  }

  private async loadBook(): Promise<void> {
    try {
      this.book.set(await firstValueFrom(this.api.getBook(this.bookId())));
    } catch (error) {
      this.loadError.set(problemMessage(error, translate('books.bookExport.naoFoiPossivelAbrir')));
    }
  }

  async generate(format: ExportFormat): Promise<void> {
    this.generating.set(format);
    this.errors.update((errors) => ({ ...errors, [format]: undefined }));
    try {
      const file = await firstValueFrom(this.exportApi.download(this.bookId(), format));
      this.ready.update((ready) => ({ ...ready, [format]: file }));
    } catch (error) {
      this.errors.update((errors) => ({
        ...errors,
        [format]: problemMessage(error, translate('books.bookExport.naoFoiPossivelGerar')),
      }));
    } finally {
      this.generating.set(null);
    }
  }

  save(file: ExportedFile): void {
    saveFile(file);
  }

  canShare(file: ExportedFile): boolean {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [asFile(file)] });
  }

  async share(file: ExportedFile): Promise<void> {
    try {
      await navigator.share({ files: [asFile(file)], title: this.book()?.title });
    } catch {
      // cancelado pela pessoa: nada a fazer
    }
  }
}

function asFile(file: ExportedFile): File {
  return new File([file.blob], file.filename, { type: file.blob.type });
}
