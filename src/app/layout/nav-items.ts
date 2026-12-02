import type { TranslationKey } from '../core/i18n/types';

export interface NavItem {
  /** Chave do texto (`common.nav.*`). */
  label: TranslationKey;
  icon: string;
  link: string;
}

/** Mesmos destinos na navegação inferior (celular) e na barra lateral (desktop). */
export const NAV_ITEMS: NavItem[] = [
  { label: 'common.nav.home', icon: 'pi pi-home', link: '/home' },
  { label: 'common.nav.books', icon: 'pi pi-book', link: '/books' },
  { label: 'common.nav.universes', icon: 'pi pi-globe', link: '/universes' },
  { label: 'common.nav.shelf', icon: 'pi pi-users', link: '/estante' },
  { label: 'common.nav.profile', icon: 'pi pi-user', link: '/profile' },
];
