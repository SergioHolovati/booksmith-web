import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../core/api/assist.api';
import { problemMessage, problemOf } from '../../core/api/problem';
import { appLocale, translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { recognitionCtor } from '../editor/chapter-editor/dictation';
import { listenOnce } from './voice-listen';
import { VoiceCommand, parseVoiceCommand } from './voice-parse';
import { VoiceReader } from './voice-reader';

/** Os tetos do servidor (um de cada vez, por minuto, por dia): a mensagem dele diz o que fazer. */
const LIMITS = new Set(['voice_busy', 'voice_too_fast', 'voice_limit']);

/**
 * O botão do comando por voz: toca (ou Alt+V), fala uma frase e o app faz. As frases comuns são entendidas no
 * aparelho; o resto vai para a IA, que só escolhe entre ler, pausar, continuar, parar, avançar, voltar e abrir
 * capítulo. Nada muda no texto do livro. Enquanto escuta, a leitura em voz alta pausa (o microfone ouviria a voz).
 */
@Component({
  selector: 'app-voice-command',
  imports: [TPipe, ButtonModule],
  templateUrl: './voice-command.html',
  styleUrl: './voice-command.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class VoiceCommandComponent {
  private readonly reader = inject(VoiceReader);
  private readonly assist = inject(AssistApi);
  private readonly router = inject(Router);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();
  /** Os capítulos do livro, na ordem. */
  readonly chapterIds = input.required<string[]>();
  /** O capítulo aberto (1 = o primeiro), ou null. */
  readonly current = input<number | null>(null);
  /** "tool": ícone na barra do editor; "button": botão com texto. */
  readonly variant = input<'tool' | 'button'>('button');

  readonly available = recognitionCtor() !== null && this.reader.supported();
  readonly listening = signal(false);
  readonly thinking = signal(false);
  readonly heard = signal('');
  private session: { stop(): void } | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.session?.stop());
  }

  onKey(event: KeyboardEvent): void {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyV' && this.available) {
      event.preventDefault();
      this.toggle();
    }
  }

  toggle(): void {
    if (this.session) {
      this.session.stop();
      return;
    }
    if (this.thinking()) {
      return;
    }
    const lang = this.lang();
    this.reader.pause();
    // Ainda dentro do toque: libera a voz do celular para a leitura que vem depois.
    this.reader.unlock();
    this.heard.set('');
    this.session = listenOnce(lang, (partial) => this.heard.set(partial), (spoken, error) => {
      this.session = null;
      this.listening.set(false);
      if (error === 'not-allowed' || error === 'service-not-allowed') {
        this.warn(translate('editor.chapterEditor.ditadoSemPermissao'));
      } else if (spoken) {
        void this.run(spoken);
      }
    });
    this.listening.set(this.session !== null);
  }

  /** Entende a frase (no aparelho ou com a IA) e faz. */
  async run(spoken: string): Promise<void> {
    const ids = this.chapterIds();
    const current = this.current() ?? this.reader.chapterNumber();
    let command: VoiceCommand | null = parseVoiceCommand(spoken, this.lang(), { chapters: ids.length, current });
    if (!command) {
      this.thinking.set(true);
      try {
        command = await firstValueFrom(this.assist.voiceCommand(this.bookId(), spoken, current));
      } catch (error) {
        this.warn(LIMITS.has(problemOf(error)?.code ?? '') ? problemMessage(error)
          : translate('editor.voice.naoEntendi', { p0: spoken }));
        return;
      } finally {
        this.thinking.set(false);
        this.heard.set('');
      }
    }
    this.heard.set('');
    await this.execute(command, spoken);
  }

  private async execute(command: VoiceCommand, spoken: string): Promise<void> {
    const ids = this.chapterIds();
    switch (command.action) {
      case 'read':
        await this.reader.read(this.bookId(), ids, command.from ?? 1, command.to ?? command.from ?? 1);
        return;
      case 'open': {
        const id = ids[(command.from ?? 0) - 1];
        if (id) {
          await this.router.navigate(['/write', id]);
        }
        return;
      }
      case 'pause':
        this.reader.pause();
        return;
      case 'resume':
        this.reader.resume();
        return;
      case 'stop':
        this.reader.stop();
        return;
      case 'next':
        await this.reader.next();
        return;
      case 'previous':
        await this.reader.previous();
        return;
      default:
        this.warn(translate('editor.voice.naoEntendi', { p0: spoken }));
    }
  }

  private lang(): 'pt' | 'en' {
    return appLocale().startsWith('en') ? 'en' : 'pt';
  }

  private warn(detail: string): void {
    this.toast.add({ severity: 'warn', summary: detail, life: 6000 });
  }
}
