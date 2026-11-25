import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  link: string[];
}

/** Breadcrumbs, title and, through slots, an icon, badges and actions. */
@Component({
  selector: 'rc-page-header',
  imports: [RouterLink],
  template: `
    <header class="rc-panel" [class]="accent() ? 'accent-' + accent() : ''">
      @if (crumbs().length > 0) {
        <nav aria-label="Breadcrumb">
          <ol>
            @for (crumb of crumbs(); track crumb.label) {
              <li>
                @if ($first) {
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                    <path d="M10 3L5 8l5 5" />
                  </svg>
                }
                <a [routerLink]="crumb.link">{{ crumb.label }}</a>
              </li>
            }
          </ol>
        </nav>
      }
      <div class="body">
        <ng-content select="[icon]" />
        <div class="text">
          <h1 class="rc-title" [style.color]="color()">{{ heading() }}</h1>
          <div class="badges"><ng-content select="[badges]" /></div>
        </div>
        <div class="actions"><ng-content select="[actions]" /></div>
      </div>
    </header>
  `,
  styles: `
    header {
      display: grid;
      gap: 12px;
      position: relative;
      overflow: hidden;
    }
    .accent-horde {
      background: linear-gradient(100deg, rgba(196, 31, 59, 0.28), transparent 45%), var(--panel);
    }
    .accent-alliance {
      background: linear-gradient(100deg, rgba(34, 85, 221, 0.3), transparent 45%), var(--panel);
    }
    ol {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      position: relative;
      border-radius: 6px;
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    li + li::before {
      content: '/';
      padding-left: 4px;
      opacity: 0.5;
    }
    svg {
      position: absolute;
      left: 8px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      pointer-events: none;
    }
    a {
      padding: 4px 8px;
      border-radius: 6px;
      color: var(--text-secondary);
      font-weight: var(--fw-medium);
      text-decoration: none;
      transition:
        background-color 150ms ease,
        color 150ms ease;
    }
    li:first-child a {
      padding-left: 26px;
      background: rgba(255, 255, 255, 0.07);
    }
    a:hover {
      background: rgba(255, 255, 255, 0.14);
      color: var(--text-primary);
    }
    a:focus-visible {
      outline: 2px solid var(--accent);
    }
    .body {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
    }
    .text {
      display: grid;
      flex: 1 1 260px;
      gap: 10px;
      min-width: 0;
    }
    .badges,
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .badges:empty,
    .actions:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeaderComponent {
  readonly heading = input.required<string>();
  readonly crumbs = input<Crumb[]>([]);
  readonly accent = input<string | null>(null);
  readonly color = input<string | null>(null);
}
