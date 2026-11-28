import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  afterRenderEffect,
  computed,
  inject,
  input,
} from '@angular/core';

import {
  GearSlot,
  LEFT_SLOTS,
  RIGHT_SLOTS,
  SLOT_LABELS,
  WEAPON_SLOTS,
  WOWHEAD_PATH,
} from '../bis/bis-data';
import { GameVersion } from '../guild.models';

/** One item on the sheet, linked to Wowhead for its icon and tooltip. */
export interface PaperdollItem {
  id: number;
  name?: string | null;
  quality?: string | null;
  enchantId?: number | null;
  gemIds?: number[];
  setItemIds?: number[];
  /** A short marker in the icon's corner, such as "BiS". */
  badge?: string | null;
  /** Other good items for the slot, drawn small beside it. */
  alts?: { id: number; name?: string }[];
}

interface SlotView {
  slot: GearSlot;
  label: string;
  item: PaperdollItem | null;
  href: string | null;
}

/**
 * The in-game character sheet: armour down both sides, weapons along the bottom, and whatever the
 * page projects in the middle. Empty armour slots stay in place; empty weapon slots are left out.
 */
@Component({
  selector: 'rc-paperdoll',
  template: `
    <div class="doll">
      @for (column of [left(), right()]; track $index) {
        <ul class="column" [class.column--right]="$index === 1">
          @for (view of column; track view.slot) {
            <ng-container
              [ngTemplateOutlet]="slotTpl"
              [ngTemplateOutletContext]="{ $implicit: view }"
            />
          }
        </ul>
      }
      <div class="center"><ng-content /></div>
      <ul class="weapons">
        @for (view of weapons(); track view.slot) {
          <ng-container
            [ngTemplateOutlet]="slotTpl"
            [ngTemplateOutletContext]="{ $implicit: view }"
          />
        }
      </ul>
    </div>

    <ng-template #slotTpl let-view>
      <li class="slot-row">
        @if (view.item && view.href) {
          <!-- Wowhead draws an icon into a link once; a new item needs a new link, not a new href. -->
          @for (href of [view.href]; track href) {
            <a
              class="slot quality-{{ view.item.quality ?? 'none' }}"
              [href]="href"
              target="_blank"
              rel="noopener"
              data-wh-icon-size="large"
              [attr.aria-label]="view.label + ': ' + (view.item.name ?? 'item ' + view.item.id)"
            ></a>
          }
          @if (view.item.badge) {
            <span class="badge" aria-hidden="true">{{ view.item.badge }}</span>
          }
          @if (view.item.alts?.length) {
            <span class="alts">
              @for (alt of view.item.alts; track itemHref(alt.id)) {
                <a
                  class="alt"
                  [href]="itemHref(alt.id)"
                  target="_blank"
                  rel="noopener"
                  data-wh-icon-size="medium"
                  [attr.aria-label]="'Alternative: ' + (alt.name ?? 'item ' + alt.id)"
                ></a>
              }
            </span>
          }
        } @else {
          <span class="slot slot--empty" [title]="view.label + ' (empty)'">
            <span class="rc-sr">{{ view.label }}: empty</span>
          </span>
        }
      </li>
    </ng-template>
  `,
  imports: [NgTemplateOutlet],
  styles: `
    :host {
      display: block;
      --slot: 52px;
    }
    .doll {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-template-areas:
        'left center right'
        'left weapons right';
      grid-template-rows: 1fr auto;
      gap: 8px 14px;
    }
    .column {
      grid-area: left;
      display: grid;
      align-content: start;
      gap: 6px;
      list-style: none;
    }
    .column--right {
      grid-area: right;
    }
    .center {
      grid-area: center;
      min-width: 0;
    }
    .weapons {
      grid-area: weapons;
      display: flex;
      justify-content: center;
      gap: 6px;
      list-style: none;
    }
    .slot-row {
      display: flex;
      position: relative;
      align-items: center;
      gap: 4px;
    }
    .column--right .slot-row {
      flex-direction: row-reverse;
    }
    .slot {
      display: block;
      flex: none;
      width: var(--slot);
      height: var(--slot);
      overflow: hidden;
      border: 2px solid #3a3f45;
      border-radius: 6px;
      background: #121417;
    }
    .slot--empty {
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.05), transparent 60%), #15181b;
    }
    .quality-poor {
      border-color: #9d9d9d;
    }
    .quality-common {
      border-color: #ffffff;
    }
    .quality-uncommon {
      border-color: #1eff00;
    }
    .quality-rare {
      border-color: #0070dd;
    }
    .quality-epic {
      border-color: #a335ee;
    }
    .quality-legendary {
      border-color: #ff8000;
    }
    .slot:focus-visible,
    .alt:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .badge {
      position: absolute;
      top: 2px;
      left: 2px;
      padding: 0 3px;
      border-radius: 2px;
      background: var(--accent);
      color: #000;
      font-size: 10px;
      font-weight: 800;
      line-height: 14px;
      pointer-events: none;
    }
    .column--right .badge {
      right: 2px;
      left: auto;
    }
    .alts {
      display: flex;
      gap: 3px;
    }
    .column--right .alts {
      flex-direction: row-reverse;
    }
    .alt {
      display: block;
      width: 30px;
      height: 30px;
      overflow: hidden;
      border-radius: 4px;
      opacity: 0.85;
    }
    .alt:hover {
      opacity: 1;
    }
    /* Wowhead puts its icon inside each link; fill the link with it. */
    .slot ::ng-deep .iconlarge,
    .alt ::ng-deep .iconmedium {
      width: 100%;
      height: 100%;
    }
    .slot ::ng-deep .iconlarge ins,
    .alt ::ng-deep .iconmedium ins {
      inset: 0;
      width: 100%;
      height: 100%;
      background-size: cover;
    }
    .slot ::ng-deep del,
    .alt ::ng-deep del {
      display: none;
    }
    @media (max-width: 640px) {
      :host {
        --slot: 44px;
      }
      .doll {
        grid-template-columns: 1fr 1fr;
        grid-template-areas:
          'center center'
          'left right'
          'weapons weapons';
        grid-template-rows: auto;
      }
      .column {
        grid-template-columns: repeat(2, auto);
        justify-content: start;
      }
      .column--right {
        justify-content: end;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperdollComponent {
  readonly items = input<Partial<Record<GearSlot, PaperdollItem>>>({});
  readonly game = input<GameVersion>('classicann');

  readonly left = computed(() => LEFT_SLOTS.map((slot) => this.view(slot)));
  readonly right = computed(() => RIGHT_SLOTS.map((slot) => this.view(slot)));
  readonly weapons = computed(() =>
    WEAPON_SLOTS.filter((slot) => this.items()[slot]).map((slot) => this.view(slot)),
  );

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    // Wowhead turns new item links into icons with tooltips once asked to look again.
    afterRenderEffect(() => {
      this.items();
      if (!browser) return;
      (window as { $WowheadPower?: { refreshLinks(): void } }).$WowheadPower?.refreshLinks();
    });
  }

  itemHref(id: number, item?: PaperdollItem): string {
    const params = [`item=${id}`];
    if (item?.enchantId) params.push(`ench=${item.enchantId}`);
    if (item?.gemIds?.length) params.push(`gems=${item.gemIds.join(':')}`);
    if (item?.setItemIds?.length) params.push(`pcs=${item.setItemIds.join(':')}`);
    return `https://www.wowhead.com/${WOWHEAD_PATH[this.game()]}/${params.join('&')}`;
  }

  private view(slot: GearSlot): SlotView {
    const item = this.items()[slot] ?? null;
    return {
      slot,
      label: SLOT_LABELS[slot],
      item,
      href: item ? this.itemHref(item.id, item) : null,
    };
  }
}
