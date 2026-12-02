import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { UniverseApi } from '../../core/api/universe.api';
import { ImageGalleryComponent } from '../../shared/gallery/image-gallery';
import { TPipe } from '../../core/i18n/t.pipe';

/** Biblioteca de imagens do universo (`/universes/:id/imagens`): tudo o que foi enviado, de todos os livros. */
@Component({
  selector: 'app-gallery-page',
  imports: [TPipe, RouterLink, ImageGalleryComponent],
  template: `
    <div class="page narrow">
      <a [routerLink]="['/universes', universeId()]" class="back-link">
        <i class="pi pi-arrow-left"></i> {{ universeName() ?? ('universe.galleryPage.universo' | t) }}
      </a>
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'universe.galleryPage.imagens' | t }}</h1>
          <p class="page-subtitle">{{ 'universe.galleryPage.retratosReferenciasEDesenhos' | t }}</p>
        </div>
      </div>
      <app-image-gallery [universeId]="universeId()" />
    </div>
  `,
})
export class GalleryPageComponent {
  private readonly api = inject(UniverseApi);

  readonly universeId = input.required<string>();
  readonly universeName = signal<string | null>(null);

  constructor() {
    queueMicrotask(async () => {
      try {
        this.universeName.set((await firstValueFrom(this.api.getUniverse(this.universeId()))).name);
      } catch {
        // o link de volta fica "Universo"
      }
    });
  }
}
