import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A faction's emblem in one colour, the faction's own by default. The SVG serves as a mask so the
 * colour comes from CSS.
 */
@Component({
  selector: 'rc-faction-icon',
  template: '',
  host: {
    role: 'img',
    '[attr.aria-label]': "faction() === 'horde' ? 'Horde' : 'Alliance'",
    '[class]': "'faction-' + faction()",
    '[style.--faction-mask]': "'url(assets/icons/faction-' + faction() + '.svg)'",
  },
  styles: `
    :host {
      display: inline-block;
      flex: none;
      width: 1.25em;
      aspect-ratio: 122 / 157;
      background: var(--faction-color, currentColor);
      mask: var(--faction-mask) center / contain no-repeat;
    }
    :host(.faction-horde) {
      --faction-color: #c41f3b;
    }
    :host(.faction-alliance) {
      --faction-color: #2f6fd6;
      aspect-ratio: 116 / 149;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FactionIconComponent {
  readonly faction = input.required<string>();
}
