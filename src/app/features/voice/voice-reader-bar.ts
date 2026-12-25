import { Component, inject, signal } from '@angular/core';

import { appLocale } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { RATES, VoiceReader } from './voice-reader';

/** Onde a pessoa está: a dica de como conseguir uma voz melhor muda (a voz vem do aparelho). */
function platform(): 'android' | 'iphone' | 'computador' {
  const ua = globalThis.navigator?.userAgent ?? '';
  if (/android/i.test(ua)) {
    return 'android';
  }
  return /iphone|ipad|ipod/i.test(ua) ? 'iphone' : 'computador';
}

/** A barra da leitura em voz alta: o capítulo, o trecho de agora e os controles. Some quando não há leitura. */
@Component({
  selector: 'app-voice-reader-bar',
  imports: [TPipe],
  templateUrl: './voice-reader-bar.html',
  styleUrl: './voice-reader-bar.scss',
})
export class VoiceReaderBarComponent {
  readonly reader = inject(VoiceReader);
  readonly rates = RATES;
  readonly platform = platform();
  /** O painel de voz e velocidade aberto. */
  readonly settings = signal(false);

  toggleSettings(): void {
    if (!this.settings()) {
      this.reader.loadVoices();
    }
    this.settings.update((open) => !open);
  }

  onVoice(event: Event): void {
    this.reader.setVoice((event.target as HTMLSelectElement).value || null);
  }

  onRate(event: Event): void {
    this.reader.setRate(Number((event.target as HTMLSelectElement).value));
  }

  rateLabel(rate: number): string {
    return `${rate.toLocaleString(appLocale(), { maximumFractionDigits: 2 })}×`;
  }
}
