import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  link: string[];
}

/**
 * One compact row on top of every page: parent links, the title (or a `[title]` slot such as an
 * editable name), badges, and actions on the right. It wraps on narrow screens.
 */
@Component({
  selector: 'rc-page-header',
  imports: [RouterLink],
  template: `
    <header class="rc-panel" [class]="accent() ? 'accent-' + accent() : ''">
      <ng-content select="[icon]" />
      <div class="title">
        @if (crumbs().length > 0) {
          <nav aria-label="Breadcrumb">
            <ol>
              @for (crumb of crumbs(); track crumb.label) {
                <li>
                  <a [routerLink]="crumb.link">{{ crumb.label }}</a>
                </li>
              }
            </ol>
          </nav>
        }
        @if (heading()) {
          <h1 [style.color]="color()">{{ heading() }}</h1>
        }
        <ng-content select="[title]" />
        <div class="badges"><ng-content select="[badges]" /></div>
      </div>
      <div class="actions"><ng-content select="[actions]" /></div>
    </header>
  `,
  styles: `
    :host {
      display: block;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      min-height: 52px;
      padding: 8px 12px;
    }
    .accent-horde {
      background: linear-gradient(100deg, rgba(196, 31, 59, 0.28), transparent 45%), var(--panel);
    }
    .accent-alliance {
      background: linear-gradient(100deg, rgba(34, 85, 221, 0.3), transparent 45%), var(--panel);
    }
    .title {
      display: flex;
      flex: 1 1 260px;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
      min-width: 0;
    }
    ol {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    li::after {
      content: '/';
      padding: 0 2px 0 4px;
    }
    a {
      padding: 2px 6px;
      border-radius: 4px;
      color: var(--text-secondary);
      font-weight: var(--fw-medium);
      text-decoration: none;
      transition:
        background-color 150ms ease,
        color 150ms ease;
    }
    a:hover {
      background: rgba(255, 255, 255, 0.14);
      color: var(--text-primary);
    }
    a:focus-visible {
      outline: 2px solid var(--accent);
    }
    h1 {
      min-width: 0;
      color: var(--text-primary);
      font-size: var(--text-lg);
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    .badges,
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
    }
    .badges:empty,
    .actions:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeaderComponent {
  /** Empty when the page puts its own title in the `[title]` slot. */
  readonly heading = input('');
  readonly crumbs = input<Crumb[]>([]);
  readonly accent = input<string | null>(null);
  readonly color = input<string | null>(null);
}
