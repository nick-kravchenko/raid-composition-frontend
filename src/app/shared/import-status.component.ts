import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BattleNetSync, battleNetError, gameLabel } from '../battlenet.service';

const STATES: Record<BattleNetSync['state'], { label: string; tone: string }> = {
  queued: { label: 'Waiting to import…', tone: 'busy' },
  running: { label: 'Importing…', tone: 'busy' },
  succeeded: { label: 'Up to date', tone: 'ok' },
  partial: { label: 'Partially imported', tone: 'warn' },
  failed: { label: 'Import failed', tone: 'error' },
  reconnect_required: { label: 'Reconnection required', tone: 'error' },
};

@Component({
  selector: 'rc-import-status',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul aria-label="Import status">
      @for (item of imports(); track item.id) {
        <li>
          <div class="head">
            <strong>{{ gameLabel(item.game_version) }}</strong>
            <span class="rc-badge" role="status">
              <span class="rc-dot rc-dot--{{ state(item).tone }}"></span>{{ state(item).label }}
            </span>
          </div>
          @if (item.state === 'succeeded' || item.state === 'partial') {
            <p>
              {{ item.imported_count }} characters imported
              @if (item.last_finished_at) {
                · {{ item.last_finished_at | date: 'd MMM, HH:mm' }}
              }
            </p>
          }
          @if (item.state === 'partial') {
            <p>
              {{ item.failed_count }} incomplete: no public profile yet, or a conflict with an
              existing record. Retries automatically.
            </p>
          } @else if (item.state === 'failed' || item.state === 'reconnect_required') {
            <p>{{ error(item.error_code || '') }}</p>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
      gap: 10px;
      list-style: none;
    }
    li {
      padding: 12px 14px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      background: rgba(0, 0, 0, 0.22);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    p {
      margin-top: 6px;
      color: var(--text-secondary);
      font-size: var(--text-sm);
      line-height: 1.45;
    }
  `,
})
export class ImportStatusComponent {
  readonly imports = input<BattleNetSync[]>([]);
  readonly gameLabel = gameLabel;
  readonly error = battleNetError;
  state(item: BattleNetSync): { label: string; tone: string } {
    return STATES[item.state];
  }
}
