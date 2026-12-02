import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Character } from '../guild.models';
import { CharacterTileComponent } from './character-tile.component';

/** A drop on a raid slot, with the event so the receiver can read the drag. */
export interface SlotDrop {
  event: DragEvent;
  slot: number;
}

/**
 * A raid drawn as groups of five, one group per row behind its "G1"… label, with the bench below.
 * Read-only unless `editable`; then slots and bench report clicks and drags by position.
 */
@Component({
  selector: 'rc-raid-groups',
  imports: [CharacterTileComponent],
  template: `
    <div class="groups">
      @for (group of groups(); track $index; let g = $index) {
        <span class="label">G{{ g + 1 }}</span>
        @for (character of group; track $index; let o = $index) {
          @let slot = g * 5 + o;
          @if (editable()) {
            <rc-character-tile
              class="slot"
              [class.slot--highlight]="!!character && character.id === highlightId()"
              [attr.draggable]="character ? 'true' : null"
              [character]="character"
              [specMenu]="!!character"
              (specPick)="specPick.emit({ id: character!.id, anchor: $event })"
              (dragstart)="slotDragStart.emit(slot)"
              (dragend)="dragEnd.emit()"
              (dragover)="$event.preventDefault()"
              (drop)="slotDrop.emit({ event: $event, slot })"
              (click)="slotClick.emit(slot)"
            />
          } @else {
            <rc-character-tile [character]="character" />
          }
        }
      }
    </div>

    @if (bench(); as bench) {
      <div
        class="bench"
        (dragover)="editable() && $event.preventDefault()"
        (drop)="benchDrop.emit($event)"
      >
        <span class="label label--bench">BENCH</span>
        <div class="bench-slots">
          @for (character of bench; track $index) {
            @if (editable()) {
              <rc-character-tile
                class="slot"
                draggable="true"
                [character]="character"
                [specMenu]="!!character"
                (specPick)="specPick.emit({ id: character!.id, anchor: $event })"
                (dragstart)="benchDragStart.emit($index)"
                (dragend)="dragEnd.emit()"
                (click)="benchClick.emit($index)"
              />
            } @else {
              <rc-character-tile [character]="character" />
            }
          }
          @if (editable()) {
            <rc-character-tile class="bench-drop" />
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .groups,
    .bench {
      display: grid;
      grid-template-columns: 0.25fr repeat(5, minmax(120px, 1fr));
      gap: 8px;
      align-items: center;
    }
    .bench {
      margin-top: 1.75rem;
      align-items: start;
    }
    .bench-slots {
      display: grid;
      grid-column: 2 / -1;
      grid-template-columns: subgrid;
      gap: 8px;
    }
    .label {
      color: #f7b801;
      line-height: 1.5em;
      text-align: center;
    }
    .label--bench {
      font-size: 0.75rem;
      line-height: 38px;
    }
    .slot {
      cursor: pointer;
    }
    .slot--highlight {
      animation: shake 0.2s infinite;
    }
    @keyframes shake {
      25% {
        transform: translateX(-0.5rem);
      }
      75% {
        transform: translateX(0.5rem);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RaidGroupsComponent {
  /** Every raid slot in order; empty ones are undefined. */
  readonly slots = input.required<readonly (Character | undefined)[]>();
  /** Shown below the groups when given. */
  readonly bench = input<readonly (Character | undefined)[] | null>(null);
  readonly editable = input(false);
  /** Shakes this character's slot, e.g. to point at a conflict. */
  readonly highlightId = input<string | null>(null);

  readonly slotClick = output<number>();
  readonly slotDragStart = output<number>();
  readonly slotDrop = output<SlotDrop>();
  readonly benchClick = output<number>();
  readonly benchDragStart = output<number>();
  readonly benchDrop = output<DragEvent>();
  readonly dragEnd = output<void>();
  /** The spec icon of a placed character was clicked, to flex its spec. */
  readonly specPick = output<{ id: string; anchor: HTMLElement }>();

  readonly groups = computed(() => {
    const slots = this.slots();
    return Array.from({ length: Math.ceil(slots.length / 5) }, (_, i) =>
      Array.from({ length: 5 }, (_, o) => slots[i * 5 + o]),
    );
  });
}
