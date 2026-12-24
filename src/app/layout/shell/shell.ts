import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BottomNavComponent } from '../bottom-nav/bottom-nav';
import { SidebarComponent } from '../sidebar/sidebar';
import { TopbarComponent } from '../topbar/topbar';
import { VoiceReaderBarComponent } from '../../features/voice/voice-reader-bar';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, SidebarComponent, TopbarComponent, BottomNavComponent, TPipe, VoiceReaderBarComponent],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  /** Sem internet (ou no modo offline, até a sessão renovar): o aviso de que o app mostra o que está no aparelho. */
  readonly offline = signal(!navigator.onLine);

  constructor() {
    const update = () => this.offline.set(!navigator.onLine || this.auth.offline());
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    // O modo offline termina quando a sessão renova (logo depois do evento online)
    const timer = setInterval(update, 5000);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      clearInterval(timer);
    });
  }
}
