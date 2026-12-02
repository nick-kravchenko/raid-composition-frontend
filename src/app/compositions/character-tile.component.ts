import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { specIcon } from '../game-data';
import { Character } from '../guild.models';
import { playerLabel } from './composition-editor';

@Component({
  selector: 'rc-character-tile',
  template: `
    @if (character(); as c) {
      @if (specMenu()) {
        <button
          class="spec-button"
          type="button"
          draggable="false"
          aria-haspopup="menu"
          [attr.aria-label]="'Flex spec of ' + c.name"
          [title]="specTitle()"
          (click)="$event.stopPropagation(); specPick.emit($any($event.currentTarget))"
          (dragstart)="$event.preventDefault(); $event.stopPropagation()"
        >
          <img
            class="icon"
            [class.icon--flex]="c.flexed"
            [src]="'assets/icons/' + icon()"
            alt=""
            draggable="false"
          />
        </button>
      } @else {
        <img
          class="icon"
          [class.icon--flex]="c.flexed"
          [src]="'assets/icons/' + icon()"
          [attr.title]="c.flexed ? specTitle() : null"
          alt=""
          draggable="false"
        />
      }
      <span class="name" [style.color]="'var(--class-' + c.class + ')'" [title]="c.name">
        <span class="rank" [class.rank--alt]="c.rank === 'alt'"></span>
        <span class="text">{{ c.name }}</span>
      </span>
      @if (player(); as label) {
        <sup class="player" data-html2canvas-ignore="true">{{ label }}</sup>
      }
    }
  `,
  // Ported from the wow-raid-composition tile: the dot sits on the name's line, and the player
  // slides into the tile on hover.
  styles: `
    :host {
      display: flex;
      position: relative;
      align-items: center;
      min-width: 0;
      height: 38px;
      overflow: hidden;
      padding: 4px 12px 4px 4px;
      background: #45494f;
      border: 1px solid #383838;
      border-radius: 2px;
      cursor: default;
      font-weight: bold;
      line-height: 2em;
      user-select: none;
      white-space: nowrap;
    }
    :host(:hover) .player {
      transform: translate(-50%, 0);
      opacity: 1;
      visibility: visible;
    }
    .icon {
      flex: none;
      width: 2em;
      height: 2em;
      margin-right: 4px;
      border: 1px solid #000;
    }
    /* A spec played in this composition only. */
    .icon--flex {
      border-color: #ffd100;
      box-shadow: 0 0 0 1px #ffd100;
    }
    .spec-button {
      display: flex;
      flex: none;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }
    .spec-button:hover .icon,
    .spec-button:focus-visible .icon {
      filter: brightness(1.25);
    }
    .name {
      display: flex;
      align-items: center;
      min-width: 0;
      text-shadow:
        -1px -1px 0 #0005,
        1px -1px 0 #0005,
        -1px 1px 0 #0005,
        1px 1px 0 #0005;
    }
    .rank {
      flex: none;
      width: 8px;
      height: 8px;
      margin-right: 4px;
      border-radius: 50%;
      background: #22a322;
    }
    .rank--alt {
      background: #f2e53a;
    }
    .text {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .player {
      position: absolute;
      top: 0;
      left: 50%;
      padding: 2px 4px;
      border-radius: 2px;
      background: rgba(0, 0, 0, 0.75);
      color: #fff;
      font-size: 0.85em;
      line-height: 1;
      opacity: 0;
      transform: translate(-50%, -100%);
      transition:
        opacity 0.2s,
        transform 0.2s;
      visibility: hidden;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CharacterTileComponent {
  readonly character = input<Character | null | undefined>(null);
  /** Makes the spec icon a button that asks for the flex menu. */
  readonly specMenu = input(false);
  readonly specPick = output<HTMLElement>();
  readonly specTitle = computed(() => {
    const c = this.character();
    if (!c) return '';
    const playing = `${c.spec || 'Unknown spec'} (${c.role})`;
    return c.flexed
      ? `Flexed to ${playing}. Main: ${c.main_spec || 'unknown'} (${c.main_role})`
      : `${playing}. Click to flex.`;
  });
  readonly icon = computed(() => {
    const c = this.character();
    return c ? specIcon(c.class, c.spec, c.role) : '';
  });
  readonly player = computed(() => {
    const c = this.character();
    return c ? playerLabel(c) : null;
  });
}
