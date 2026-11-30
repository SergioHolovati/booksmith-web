import { Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

/**
 * "O que mudar?" antes de refazer uma imagem ou vídeo de IA. Com o que mudar, a imagem atual vai como referência e só
 * aquilo muda (a IA não sorteia tudo de novo); sem, gera do zero. Usado na folha do elenco, no quadro e no vídeo da
 * novela e no Estúdio Visual.
 */
@Component({
  selector: 'app-change-dialog',
  imports: [FormsModule, ButtonModule, DialogModule],
  template: `
    <p-dialog [header]="header()" [modal]="true" [visible]="open()" (visibleChange)="!$event && closed.emit()"
      [style]="{ width: 'min(440px, calc(100vw - 32px))' }" data-change-dialog>
      <label for="change-text" class="small">{{ label() }}</label>
      <textarea id="change-text" class="bs-input change" rows="3" maxlength="300" [(ngModel)]="text"
        [placeholder]="placeholder()" data-change-text></textarea>
      <p class="small muted hint">{{ hint() }}</p>
      <div class="actions">
        <p-button [label]="adjustLabel()" icon="pi pi-pencil" [disabled]="!text.trim()" (onClick)="adjust.emit(text.trim())"
          data-change-adjust />
        @if (allowFresh()) {
          <p-button [label]="freshLabel()" severity="secondary" [outlined]="true" (onClick)="fresh.emit()" data-change-fresh />
        }
      </div>
    </p-dialog>
  `,
  styles: `
    .change { width: 100%; font: inherit; margin: .3rem 0 .5rem; }
    .hint { margin: 0 0 .7rem; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
  `,
})
export class ChangeDialogComponent {
  readonly open = input.required<boolean>();
  readonly header = input('Refazer');
  readonly label = input('O que você quer mudar?');
  readonly placeholder = input('Ex.: cabelo preso; olhando para a esquerda; roupa azul');
  readonly hint = input('A imagem atual vai como referência e só muda o que você escrever; o resto fica igual. '
    + 'Uma mudança por vez sai melhor. Gerar do zero faz outra pela descrição.');
  readonly adjustLabel = input('Ajustar');
  readonly freshLabel = input('Gerar do zero');
  readonly allowFresh = input(true);

  readonly adjust = output<string>();
  readonly fresh = output<void>();
  readonly closed = output<void>();

  text = '';
  private readonly wasOpen = signal(false);

  constructor() {
    // A cada abertura, começa vazio
    effect(() => {
      const open = this.open();
      if (open && !this.wasOpen()) {
        this.text = '';
      }
      this.wasOpen.set(open);
    });
  }
}
