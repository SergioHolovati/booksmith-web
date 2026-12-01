import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { ShelfAccess, visibleItems } from '../../core/api/shelf-access';
import { NAV_ITEMS } from '../nav-items';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class SidebarComponent {
  private readonly shelf = inject(ShelfAccess);
  readonly items = computed(() => visibleItems(NAV_ITEMS, this.shelf.open()));
}
