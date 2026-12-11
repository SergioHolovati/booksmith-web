import { Component, computed, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { Menu, MenuModule } from 'primeng/menu';

import { AuthService } from '../../core/auth/auth.service';
import { I18n } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { BrandLogoComponent } from '../../shared/brand-logo/brand-logo';

@Component({
  selector: 'app-topbar',
  imports: [BrandLogoComponent, MenuModule, TPipe],
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
})
export class TopbarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  private readonly menu = viewChild.required<Menu>('menu');

  readonly firstName = computed(() => this.auth.user()?.displayName.split(' ')[0] ?? this.i18n.t('common.writerFallback'));
  readonly initial = computed(() => this.firstName().charAt(0).toUpperCase());

  readonly menuItems: MenuItem[] = [
    { label: this.i18n.t('common.nav.myProfile'), icon: 'pi pi-user-edit', command: () => this.router.navigate(['/profile']) },
    { label: this.i18n.t('common.nav.help'), icon: 'pi pi-question-circle', command: () => this.router.navigate(['/ajuda']) },
    { separator: true },
    { label: this.i18n.t('common.signOut'), icon: 'pi pi-sign-out', command: () => this.auth.logout() },
  ];

  toggleMenu(event: Event): void {
    this.menu().toggle(event);
  }
}
