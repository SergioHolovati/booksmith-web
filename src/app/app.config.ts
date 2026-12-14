import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { RouteReuseStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideServiceWorker } from '@angular/service-worker';
import { providePrimeNG } from 'primeng/config';
import { MessageService } from 'primeng/api';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

import { routes } from './app.routes';
import { EditorReuseStrategy } from './core/router/editor-reuse';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { IdleWatch } from './core/auth/idle-watch';
import { offlineCacheInterceptor } from './core/offline/offline-cache.interceptor';
import { OfflineChapters } from './core/offline/offline-chapters';
import { AppUpdates } from './core/pwa/app-updates';
import { ErrorTrail, errorTrailInterceptor } from './core/support/error-trail';
import { timeZoneInterceptor } from './core/api/writing.api';
import { uploadBypassInterceptor } from './core/api/upload-bypass';
import { I18n, appLocale, languageInterceptor } from './core/i18n/i18n';

registerLocaleData(localePt, 'pt-BR');

const BooksmithTheme = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fff6ed',
      100: '#ffead5',
      200: '#ffd0aa',
      300: '#ffb26f',
      400: '#ff9442',
      500: '#ff7a1a',
      600: '#e7650d',
      700: '#c4510a',
      800: '#9f430f',
      900: '#813910',
      950: '#4a1f05',
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Idioma do app (português ou inglês): datas e números dos pipes do Angular
    { provide: LOCALE_ID, useFactory: appLocale },
    providePrimeNG({
      theme: {
        preset: BooksmithTheme,
        // O app é sempre escuro (identidade "forja"): a classe fica fixa no <html> (index.html)
        options: { darkModeSelector: '.app-dark' },
      },
    }),
    provideRouter(routes, withComponentInputBinding()),
    // Próxima página do livro ilustrado: outro capítulo no editor é outra tela
    { provide: RouteReuseStrategy, useClass: EditorReuseStrategy },
    provideAnimationsAsync(),
    // offlineCacheInterceptor por fora: vê o resultado final (já com a renovação da sessão) e, sem rede, responde do aparelho
    provideHttpClient(withInterceptors([offlineCacheInterceptor, authInterceptor, languageInterceptor, timeZoneInterceptor, uploadBypassInterceptor, errorTrailInterceptor])),
    // Antes de tudo: o dicionário do idioma (o inglês é baixado só por quem usa)
    provideAppInitializer(() => inject(I18n).init()),
    // Desde o início, para o pedido de suporte saber a tela de onde a pessoa veio
    provideAppInitializer(() => void inject(ErrorTrail)),
    // Antes da primeira tela: retoma a sessão pelo cookie HttpOnly (o token de acesso não fica salvo no aparelho)
    provideAppInitializer(() => inject(AuthService).restore()),
    provideAppInitializer(() => void inject(IdleWatch)),
    // Escrever sem internet: envia capítulos novos e texto guardado no aparelho quando a rede volta
    provideAppInitializer(() => void inject(OfflineChapters)),
    MessageService,
    // PWA: instalável e com o app disponível offline (o texto offline fica no IndexedDB, ver DraftStore)
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    // Versão nova do app instalado: entra sozinha (ao abrir ou ao sair do app), sem ficar presa no celular
    provideAppInitializer(() => void inject(AppUpdates)),
  ],
};
