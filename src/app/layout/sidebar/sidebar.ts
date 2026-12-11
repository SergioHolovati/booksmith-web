import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { ShelfAccess, visibleItems } from '../../core/api/shelf-access';
import { TPipe } from '../../core/i18n/t.pipe';
import { NAV_ITEMS } from '../nav-items';
import { BrandLogoComponent } from '../../shared/brand-logo/brand-logo';

@Component({
  selector: 'app-sidebar',
  imports: [BrandLogoComponent, RouterLink, RouterLinkActive, TPipe],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class SidebarComponent {
  private readonly shelf = inject(ShelfAccess);
  readonly items = computed(() => visibleItems(NAV_ITEMS, this.shelf.open()));
}
