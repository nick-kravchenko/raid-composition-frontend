import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * The wow-raid-composition confirmation: it covers its positioned container and fades and grows in
 * and out. It stays in the page while closed so both directions animate; hidden, it is out of the
 * tab order and the accessibility tree.
 */
@Component({
  selector: 'rc-confirm-overlay',
  template: `
    <p [id]="questionId">{{ question() }}</p>
    <div class="actions">
      <button #confirmButton type="button" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
      <button type="button" (click)="cancelled.emit()">{{ cancelLabel() }}</button>
    </div>
  `,
  host: {
    role: 'alertdialog',
    '[attr.aria-labelledby]': 'questionId',
    '[attr.aria-hidden]': '!open()',
    '[class.visible]': 'open()',
    '(keydown.escape)': 'cancelled.emit()',
    'data-html2canvas-ignore': 'true',
  },
  styles: `
    :host {
      position: absolute;
      top: 50%;
      left: 50%;
      z-index: 3;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      padding: 1em;
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 0.5em;
      background: rgba(40, 45, 51, 0.75);
      box-shadow: 0 0.25em 2em rgba(0, 0, 0, 0.1);
      backdrop-filter: blur(1em);
      opacity: 0;
      visibility: hidden;
      transform: translate(-50%, -50%) scale(0.8);
      transform-origin: center;
      transition:
        opacity 0.2s,
        transform 0.2s,
        visibility 0.2s;
      will-change: visibility, opacity, transform;
    }
    :host(.visible) {
      opacity: 1;
      visibility: visible;
      transform: translate(-50%, -50%) scale(1);
    }
    p {
      margin: 0 0 1em;
      color: #fff;
      font-size: 1.5em;
      font-weight: 400;
      text-align: center;
    }
    .actions {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1em;
      align-items: center;
    }
    button {
      width: 100%;
      padding: 1em;
      border: 1px solid #383838;
      border-radius: 2px;
      background: #45494f;
      color: #fff;
      font-size: 1em;
      font-weight: bold;
      white-space: nowrap;
      cursor: pointer;
      user-select: none;

      &:hover {
        background: #5d6269;
      }
      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
    }
    @media (max-width: 560px) {
      .actions {
        grid-template-columns: 1fr;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        transition: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmOverlayComponent {
  private static nextId = 0;
  readonly questionId = `rc-confirm-${ConfirmOverlayComponent.nextId++}`;

  readonly open = input(false);
  readonly question = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input('No, I changed my mind');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

  constructor() {
    // Keyboard users land on the choice; the visibility transition must start first.
    effect(() => {
      if (this.open()) setTimeout(() => this.confirmButton()?.nativeElement.focus());
    });
  }
}
