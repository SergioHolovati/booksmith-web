import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, HostListener, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { TOUR_LABELS, TourPage, TourStep, tourFor } from './tour-steps';

const SEEN_PREFIX = 'bs-tour-seen:';
const OFF_KEY = 'bs-tour-off';

/** Quais telas já mostraram o tour (no aparelho) e o "não mostrar mais". */
@Injectable({ providedIn: 'root' })
export class TourService {
  seen(key: string): boolean {
    return this.read(OFF_KEY) === '1' || this.read(SEEN_PREFIX + key) === '1';
  }

  markSeen(key: string): void {
    this.write(SEEN_PREFIX + key, '1');
  }

  turnOff(): void {
    this.write(OFF_KEY, '1');
  }

  /** Volta a mostrar os tours de todas as telas (botão do manual). */
  resetAll(): void {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(SEEN_PREFIX) || key === OFF_KEY) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // Sem armazenamento (modo privado): o tour só não lembra
    }
  }

  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // idem
    }
  }
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
const WAIT_MS = 900;

/**
 * Os balões do tour, por cima de qualquer tela (fica no `app-root`). Abre sozinho na primeira visita de cada tela que
 * tem tour, com a conta aberta; não abre em navegador automatizado (testes) nem com "não mostrar mais dicas".
 */
@Component({
  selector: 'app-tour',
  template: `
    @if (step(); as current) {
      <div class="tour-layer" data-tour-layer>
        @if (box(); as b) {
          <div class="spot" [style.top.px]="b.top" [style.left.px]="b.left" [style.width.px]="b.width"
            [style.height.px]="b.height"></div>
        } @else {
          <div class="dim"></div>
        }
        <section class="card" role="dialog" aria-modal="true" [attr.aria-label]="current.title"
          [class.centered]="!box()" [style.top.px]="cardTop()" data-tour-card>
          <p class="progress">{{ labels.progress(index() + 1, steps().length) }}</p>
          <h2>{{ current.title }}</h2>
          <p>{{ current.text }}</p>
          <div class="actions">
            @if (index() > 0) {
              <button type="button" class="link" (click)="go(-1)">{{ labels.back }}</button>
            }
            <span class="grow"></span>
            @if (!last()) {
              <button type="button" class="link" (click)="close()" data-tour-skip>{{ labels.skip }}</button>
              <button type="button" class="primary" (click)="go(1)" data-tour-next>{{ labels.next }}</button>
            } @else {
              <button type="button" class="primary" (click)="close()" data-tour-done>{{ labels.done }}</button>
            }
          </div>
          @if (index() === 0) {
            <button type="button" class="link never" (click)="never()" data-tour-never>{{ labels.never }}</button>
          }
        </section>
      </div>
    }
  `,
  styleUrl: './tour.scss',
})
export class TourComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly tours = inject(TourService);
  private readonly document = inject(DOCUMENT);

  readonly labels = TOUR_LABELS;
  private readonly page = signal<TourPage | null>(null);
  readonly index = signal(0);
  readonly box = signal<Box | null>(null);
  readonly cardTop = signal<number | null>(null);
  readonly steps = computed(() => this.page()?.steps ?? []);
  readonly step = computed<TourStep | null>(() => this.steps()[this.index()] ?? null);
  readonly last = computed(() => this.index() === this.steps().length - 1);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe((e) => this.arrive((e as NavigationEnd).urlAfterRedirects, false));
    inject(DestroyRef).onDestroy(() => this.clearTimer());
    // A primeira tela (o app abre direto nela, sem navegação nova)
    queueMicrotask(() => this.arrive(this.router.url, false));
  }

  private arrive(path: string, force: boolean): void {
    this.clearTimer();
    this.page.set(null);
    const page = tourFor(path);
    if (!page || !this.auth.isAuthenticated() || this.automated() || (!force && this.tours.seen(page.key))) {
      return;
    }
    // Espera a tela desenhar (dados chegando) antes de procurar os alvos
    this.timer = setTimeout(() => {
      if (tourFor(this.router.url)?.key !== page.key) {
        return;
      }
      this.index.set(0);
      this.page.set(page);
      this.place();
    }, WAIT_MS);
  }

  go(delta: number): void {
    this.index.update((i) => Math.max(0, Math.min(this.steps().length - 1, i + delta)));
    this.place();
  }

  close(): void {
    const page = this.page();
    if (page) {
      this.tours.markSeen(page.key);
    }
    this.page.set(null);
    this.box.set(null);
  }

  never(): void {
    this.tours.turnOff();
    this.close();
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onViewportChange(): void {
    if (this.page()) {
      this.measure();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.page()) {
      this.close();
    }
  }

  private place(): void {
    const target = this.target();
    if (target) {
      target.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    }
    this.measure();
  }

  private measure(): void {
    const target = this.target();
    if (!target) {
      this.box.set(null);
      this.cardTop.set(null);
      return;
    }
    const rect = target.getBoundingClientRect();
    const box = { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 };
    this.box.set(box);
    const viewport = this.document.defaultView?.innerHeight ?? 800;
    // Abaixo do alvo se couber; senão, acima; o cartão tem uns 220px
    const below = box.top + box.height + 12;
    this.cardTop.set(below + 220 < viewport ? below : Math.max(12, box.top - 232));
  }

  /** O primeiro elemento visível do seletor do passo. */
  private target(): HTMLElement | null {
    const selector = this.step()?.target;
    if (!selector) {
      return null;
    }
    let found: NodeListOf<HTMLElement>;
    try {
      found = this.document.querySelectorAll<HTMLElement>(selector);
    } catch {
      return null;
    }
    for (const el of Array.from(found)) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return el;
      }
    }
    return null;
  }

  /** Testes automatizados (Playwright, Selenium) marcam o navegador: o tour não atrapalha os cliques. */
  private automated(): boolean {
    const win = this.document.defaultView;
    if (!win?.navigator.webdriver) {
      return false;
    }
    // O teste do próprio tour liga os balões com esta chave
    try {
      return win.localStorage.getItem('bs-tour-test') !== '1';
    } catch {
      return true;
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
