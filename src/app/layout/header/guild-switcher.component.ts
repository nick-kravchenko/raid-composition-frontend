import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { realmLabel } from '../../battlenet.service';
import { guildGames } from '../../game-data';
import { Guild } from '../../guild.models';
import { GuildSelectionService } from '../../guilds/guild-selection.service';
import { FactionIconComponent } from '../../shared/faction-icon.component';

/** Sections a guild switch keeps; deeper pages fall back to their section's list. */
const SECTIONS = ['characters', 'compositions', 'assignments', 'settings'];

/** The header's guild picker: switch guilds, open the guild's settings or import another. */
@Component({
  selector: 'rc-guild-switcher',
  imports: [FactionIconComponent, RouterLink],
  template: `
    <button
      type="button"
      class="switcher"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
    >
      @if (selection.current(); as guild) {
        <rc-faction-icon [faction]="guild.faction" />
        <span class="copy">
          <span class="name">{{ guild.name }}</span>
          <span class="detail">{{ detail(guild) }}</span>
        </span>
      } @else {
        <span class="copy"><span class="name">Pick a guild</span></span>
      }
      <svg class="chevron" width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M5 8l5 5 5-5"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
    </button>

    @if (open()) {
      <div class="menu" role="menu" aria-label="Guilds">
        @for (guild of selection.guilds(); track guild.id) {
          <button
            type="button"
            class="item"
            role="menuitemradio"
            [attr.aria-checked]="guild.code === selection.code()"
            (click)="switchTo(guild)"
          >
            <rc-faction-icon [faction]="guild.faction" />
            <span class="copy">
              <span class="name">{{ guild.name }}</span>
              <span class="detail">{{ detail(guild) }}</span>
            </span>
          </button>
        } @empty {
          <p class="empty">You are not in a guild yet.</p>
        }
        <div class="divider" role="separator"></div>
        @if (selection.code(); as code) {
          <a
            class="item"
            role="menuitem"
            [routerLink]="['/guilds', code, 'settings']"
            (click)="close()"
            >Guild settings</a
          >
        }
        <a class="item" role="menuitem" routerLink="/guilds" (click)="close()"
          >Import a guild&hellip;</a
        >
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
    }
    .switcher {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 36px;
      max-width: 260px;
      padding: 0 10px;
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      background: var(--bg-surface);
      color: var(--text-primary);
      cursor: pointer;

      &:hover {
        background: var(--bg-elevated);
      }
      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
    }
    rc-faction-icon {
      font-size: 20px;
    }
    .copy {
      display: grid;
      min-width: 0;
      text-align: left;
      line-height: 1.1;
    }
    .name,
    .detail {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .name {
      font-size: var(--text-sm);
      font-weight: var(--fw-semibold);
    }
    .detail {
      color: var(--text-secondary);
      font-size: var(--text-xs);
    }
    .chevron {
      flex: none;
      color: var(--text-tertiary);
    }
    .menu {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      z-index: 120;
      display: grid;
      min-width: 260px;
      padding: 6px;
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      background: var(--bg-surface);
      box-shadow: 0 18px 40px rgb(0 0 0 / 0.3);
    }
    .item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 9px 10px;
      border: 0;
      border-radius: 6px;
      background: none;
      color: var(--text-primary);
      font-size: var(--text-sm);
      text-decoration: none;
      cursor: pointer;

      &:hover {
        background: var(--bg-elevated);
      }
      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: -2px;
      }
      &[aria-checked='true'] {
        background: var(--accent-subtle);
      }
    }
    .divider {
      height: 1px;
      margin: 6px 4px;
      background: var(--border-subtle);
    }
    .empty {
      padding: 9px 10px;
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    /* In the phone menu the picker spans the menu's width. */
    @media (max-width: 767px) {
      .switcher {
        width: 100%;
        max-width: none;
      }
      .copy {
        flex: 1;
      }
      .menu {
        position: static;
        margin-top: 6px;
        box-shadow: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuildSwitcherComponent {
  protected readonly selection = inject(GuildSelectionService);
  private readonly router = inject(Router);
  private readonly el = inject(ElementRef);

  readonly open = signal(false);
  /** Fires after the picker sent the user somewhere, so a phone menu can close. */
  readonly navigated = output<void>();

  @HostListener('document:click', ['$event.target'])
  onDocumentClick(target: EventTarget | null): void {
    if (!this.el.nativeElement.contains(target)) this.open.set(false);
  }

  detail(guild: Guild): string {
    const games = guildGames(guild)
      .map((game) => game.label)
      .filter((label) => label !== guild.realm)
      .join(', ');
    return [games, realmLabel(guild.realm)].filter(Boolean).join(' · ');
  }

  async switchTo(guild: Guild): Promise<void> {
    this.close();
    await this.selection.select(guild);
    const section = this.router.url.match(/^\/guilds\/[^/?#]+\/([a-z]+)/)?.[1];
    await this.router.navigate([
      '/guilds',
      guild.code,
      section && SECTIONS.includes(section) ? section : 'characters',
    ]);
  }

  close(): void {
    this.open.set(false);
    this.navigated.emit();
  }
}
