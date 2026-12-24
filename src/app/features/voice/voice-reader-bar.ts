import { Component, inject } from '@angular/core';

import { TPipe } from '../../core/i18n/t.pipe';
import { VoiceReader } from './voice-reader';

/** A barra da leitura em voz alta: o capítulo, o trecho de agora e os controles. Some quando não há leitura. */
@Component({
  selector: 'app-voice-reader-bar',
  imports: [TPipe],
  templateUrl: './voice-reader-bar.html',
  styleUrl: './voice-reader-bar.scss',
})
export class VoiceReaderBarComponent {
  readonly reader = inject(VoiceReader);
}
