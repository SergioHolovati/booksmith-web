import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';

import { TourComponent } from './features/tour/tour';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, TourComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
