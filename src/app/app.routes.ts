import { Routes } from '@angular/router';

import {
  authGuard,
  guestGuard,
  pendingDocumentGuard,
  pendingMfaGuard,
  pendingProfileGuard,
  pendingTermsGuard,
} from './core/auth/auth.guards';
import { shelfGuard } from './core/api/shelf-access';
import { pendingBetaInviteGuard } from './features/shelf/beta-invite-pending';
import { unsavedChangesGuard } from './core/util/unsaved-changes.guard';

export const routes: Routes = [
  // Públicas
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((c) => c.LoginComponent),
  },
  {
    // Atalho em português para links de convite: leva ao cadastro com os utm do endereço
    path: 'cadastro',
    pathMatch: 'full',
    redirectTo: 'register',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then((c) => c.RegisterComponent),
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password').then((c) => c.ForgotPasswordComponent),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password').then((c) => c.ResetPasswordComponent),
  },
  {
    path: 'verificar-email',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/verify-email/verify-email').then((c) => c.VerifyEmailComponent),
  },
  {
    path: 'verificacao',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/mfa-challenge/mfa-challenge').then((c) => c.MfaChallengeComponent),
  },
  {
    path: 'confirmar-cpf',
    canActivate: [pendingDocumentGuard],
    loadComponent: () => import('./features/auth/confirm-cpf/confirm-cpf').then((c) => c.ConfirmCpfComponent),
  },
  {
    path: 'completar-cadastro',
    canActivate: [pendingProfileGuard],
    loadComponent: () =>
      import('./features/auth/complete-profile/complete-profile').then((c) => c.CompleteProfileComponent),
  },
  // Estante: ler é público (com ou sem conta); a biblioteca precisa de login. Fechada ao público, só as contas liberadas
  {
    path: 'estante',
    canActivate: [shelfGuard],
    loadComponent: () => import('./features/shelf/shelf-home').then((c) => c.ShelfHomeComponent),
  },
  {
    path: 'estante/biblioteca',
    canActivate: [authGuard, shelfGuard],
    loadComponent: () => import('./features/shelf/library-page').then((c) => c.LibraryPageComponent),
  },
  {
    path: 'estante/obra/:slug',
    canActivate: [shelfGuard],
    loadComponent: () => import('./features/shelf/work-page').then((c) => c.WorkPageComponent),
  },
  {
    path: 'estante/obra/:slug/:number',
    canActivate: [shelfGuard],
    loadComponent: () => import('./features/shelf/reader-page').then((c) => c.ReaderPageComponent),
  },
  {
    // Convite de leitura beta: aberto sem conta (mostra a obra e pede para entrar)
    path: 'estante/convite/:token',
    canActivate: [shelfGuard],
    loadComponent: () => import('./features/shelf/beta-invite').then((c) => c.BetaInviteComponent),
  },
  {
    path: 'estante/autor/:authorId',
    canActivate: [shelfGuard],
    loadComponent: () => import('./features/shelf/author-page').then((c) => c.AuthorPageComponent),
  },
  // Página aberta do livro (marketing): qualquer um vê, sem conta
  {
    path: 'l/:slug',
    loadComponent: () => import('./features/marketing/book-landing').then((c) => c.BookLandingComponent),
  },
  {
    path: 'termos',
    data: { document: 'terms' },
    loadComponent: () => import('./features/legal/legal-page').then((c) => c.LegalPageComponent),
  },
  {
    path: 'privacidade',
    data: { document: 'privacy' },
    loadComponent: () => import('./features/legal/legal-page').then((c) => c.LegalPageComponent),
  },
  {
    path: 'aceitar-termos',
    canActivate: [pendingTermsGuard],
    loadComponent: () => import('./features/legal/accept-terms').then((c) => c.AcceptTermsComponent),
  },
  {
    path: 'ativar-verificacao',
    canActivate: [pendingMfaGuard],
    loadComponent: () => import('./features/auth/mfa-setup/mfa-setup').then((c) => c.MfaSetupComponent),
  },
  {
    path: 'auth/callback',
    loadComponent: () => import('./features/auth/callback/callback').then((c) => c.CallbackComponent),
  },

  // Editor em tela cheia: fora do shell, sem menus, para escrever no celular sem distração
  {
    path: 'write/:chapterId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/editor/chapter-editor/chapter-editor').then((c) => c.ChapterEditorComponent),
  },

  // Área logada
  {
    path: '',
    loadComponent: () => import('./layout/shell/shell').then((c) => c.ShellComponent),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      {
        path: 'home',
        canActivate: [pendingBetaInviteGuard],
        loadComponent: () => import('./features/home/home').then((c) => c.HomeComponent),
      },
      {
        path: 'books',
        loadComponent: () => import('./features/books/book-list/book-list').then((c) => c.BookListComponent),
      },
      {
        path: 'books/new',
        loadComponent: () => import('./features/books/book-form/book-form').then((c) => c.BookFormComponent),
      },
      {
        path: 'books/:bookId',
        loadComponent: () =>
          import('./features/books/book-detail/book-detail').then((c) => c.BookDetailComponent),
      },
      {
        path: 'books/:bookId/characters',
        loadComponent: () =>
          import('./features/characters/character-list/character-list').then((c) => c.CharacterListComponent),
      },
      {
        path: 'books/:bookId/relacoes',
        loadComponent: () =>
          import('./features/characters/relation-map/relation-map').then((c) => c.RelationMapComponent),
      },
      {
        path: 'books/:bookId/characters/:characterId',
        loadComponent: () =>
          import('./features/characters/character-editor/character-editor').then((c) => c.CharacterEditorComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'books/:bookId/places',
        loadComponent: () => import('./features/places/place-list/place-list').then((c) => c.PlaceListComponent),
      },
      {
        path: 'books/:bookId/places/:placeId',
        loadComponent: () => import('./features/places/place-editor/place-editor').then((c) => c.PlaceEditorComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'books/:bookId/timeline',
        loadComponent: () => import('./features/timeline/timeline').then((c) => c.TimelineComponent),
      },
      {
        path: 'books/:bookId/notas',
        loadComponent: () => import('./features/books/book-notes/book-notes').then((c) => c.BookNotesComponent),
      },
      {
        path: 'books/:bookId/continuity',
        loadComponent: () => import('./features/continuity/continuity').then((c) => c.ContinuityComponent),
      },
      {
        path: 'books/:bookId/sumario',
        loadComponent: () => import('./features/books/outline-builder/outline-builder').then((c) => c.OutlineBuilderComponent),
      },
      {
        path: 'books/:bookId/esqueleto',
        loadComponent: () => import('./features/books/skeleton-builder/skeleton-builder').then((c) => c.SkeletonBuilderComponent),
      },
      {
        path: 'books/:bookId/import',
        loadComponent: () => import('./features/books/file-import/file-import').then((c) => c.FileImportComponent),
      },
      {
        path: 'books/:bookId/export',
        loadComponent: () => import('./features/books/book-export/book-export').then((c) => c.BookExportComponent),
      },
      {
        path: 'books/:bookId/capa/grafica',
        loadComponent: () => import('./features/books/cover-editor/print-cover').then((c) => c.PrintCoverComponent),
      },
      {
        path: 'books/:bookId/capa',
        loadComponent: () => import('./features/books/cover-editor/cover-editor').then((c) => c.CoverEditorComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        // Organizar as páginas vendo as miniaturas, em qualquer livro ("/paginas" é a tela das páginas do livro)
        path: 'books/:bookId/organizar',
        loadComponent: () => import('./features/books/page-organizer/organizer-page').then((c) => c.OrganizerPageComponent),
      },
      {
        path: 'books/:bookId/diagramacao',
        loadComponent: () => import('./features/books/book-layout/book-layout').then((c) => c.BookLayoutComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'books/:bookId/publicar',
        loadComponent: () => import('./features/books/publish-guide/publish-guide').then((c) => c.PublishGuideComponent),
      },
      {
        path: 'books/:bookId/divulgar',
        loadComponent: () => import('./features/marketing/marketing-page').then((c) => c.MarketingPageComponent),
      },
      {
        path: 'books/:bookId/novela',
        loadComponent: () => import('./features/novela/novela-page').then((c) => c.NovelaPageComponent),
      },
      {
        path: 'books/:bookId/estante',
        canActivate: [shelfGuard],
        loadComponent: () => import('./features/shelf/publication').then((c) => c.PublicationComponent),
      },
      {
        path: 'books/:bookId/paginas',
        loadComponent: () => import('./features/books/book-pages/book-pages').then((c) => c.BookPagesComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'books/:bookId/edit',
        loadComponent: () => import('./features/books/book-form/book-form').then((c) => c.BookFormComponent),
      },
      {
        path: 'meus-dados',
        loadComponent: () => import('./features/account-export/account-export').then((c) => c.AccountExportComponent),
      },
      {
        path: 'creditos',
        loadComponent: () => import('./features/wallet/wallet-page').then((c) => c.WalletPageComponent),
      },
      {
        path: 'plano',
        loadComponent: () => import('./features/plan/my-plan').then((c) => c.MyPlanComponent),
      },
      {
        path: 'manual',
        loadComponent: () => import('./features/manual/manual').then((c) => c.ManualComponent),
      },
      {
        path: 'ajuda',
        loadComponent: () => import('./features/help/help-center').then((c) => c.HelpCenterComponent),
      },
      {
        path: 'ajuda/contato',
        loadComponent: () => import('./features/help/support-form').then((c) => c.SupportFormComponent),
      },
      {
        path: 'ajuda/pedidos',
        loadComponent: () => import('./features/help/support-requests').then((c) => c.SupportRequestsComponent),
      },
      {
        path: 'ajuda/pedidos/:id',
        loadComponent: () => import('./features/help/support-conversation').then((c) => c.SupportConversationComponent),
      },
      {
        path: 'ajuda/:slug',
        loadComponent: () => import('./features/help/help-article').then((c) => c.HelpArticleComponent),
      },
      {
        path: 'universes',
        loadComponent: () => import('./features/universes/universe-list').then((c) => c.UniverseListComponent),
      },
      {
        path: 'universes/:universeId/places',
        loadComponent: () => import('./features/places/place-list/place-list').then((c) => c.PlaceListComponent),
      },
      {
        path: 'universes/:universeId/places/:placeId',
        loadComponent: () => import('./features/places/place-editor/place-editor').then((c) => c.PlaceEditorComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'universes/:universeId/timeline',
        loadComponent: () => import('./features/timeline/timeline').then((c) => c.TimelineComponent),
      },
      {
        path: 'universes/:universeId/calendario',
        loadComponent: () =>
          import('./features/universes/calendar-editor/calendar-editor').then((c) => c.CalendarEditorComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'universes/:universeId/imagens',
        loadComponent: () => import('./features/gallery/gallery-page').then((c) => c.GalleryPageComponent),
      },
      {
        path: 'universes/:universeId/campos',
        loadComponent: () =>
          import('./features/custom-fields/custom-fields-page').then((c) => c.CustomFieldsPageComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'universes/:universeId/mundo',
        loadComponent: () => import('./features/lore/lore-list/lore-list').then((c) => c.LoreListComponent),
      },
      {
        path: 'universes/:universeId/mundo/:loreId',
        loadComponent: () => import('./features/lore/lore-editor/lore-editor').then((c) => c.LoreEditorComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'universes/:universeId/mapa',
        loadComponent: () =>
          import('./features/universes/map-generator/map-generator').then((c) => c.MapGeneratorComponent),
      },
      {
        path: 'universes/:universeId',
        loadComponent: () =>
          import('./features/universes/universe-builder/universe-builder').then((c) => c.UniverseBuilderComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'sessions',
        loadComponent: () => import('./features/sessions/sessions').then((c) => c.SessionsComponent),
      },
      {
        path: 'trash',
        loadComponent: () => import('./features/trash/trash').then((c) => c.TrashComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile').then((c) => c.ProfileComponent),
      },
    ],
  },

  { path: '**', redirectTo: '' },
];
