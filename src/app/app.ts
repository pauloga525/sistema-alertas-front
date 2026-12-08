import { Component, inject } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  constructor() {
    // Íconos redondeados (más amigables) para todo <mat-icon>
    inject(MatIconRegistry).setDefaultFontSetClass('material-icons-round');
  }
}
