import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';

import { captureSignupOrigin } from './core/util/signup-origin';
import { TourComponent } from './features/tour/tour';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, TourComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  constructor() {
    // Link de convite ou anúncio com utm: fica guardado até a conta ser criada (medição do começo)
    captureSignupOrigin(globalThis.location?.search ?? '');
  }
}
