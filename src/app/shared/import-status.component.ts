import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BattleNetSync, battleNetError, gameLabel } from '../battlenet.service';
@Component({
  selector: 'rc-import-status',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="import-status" aria-label="Import status">
      @for (item of imports(); track item.id) {
        <li>
          <strong>{{ gameLabel(item.game_version) }}</strong>
          <span role="status">{{ label(item) }}</span>
          @if (item.state === 'succeeded' || item.state === 'partial') {
            <span>{{ item.imported_count }} characters imported</span>
          }
          @if (item.last_success_at) {
            <small>Last successful refresh: {{ item.last_success_at | date: 'medium' }}</small>
          }
          @if (
            item.state === 'failed' ||
            item.state === 'partial' ||
            item.state === 'reconnect_required'
          ) {
            <p>{{ error(item.error_code || '') }}</p>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    .import-status {
      list-style: none;
      padding: 0;
      display: grid;
      gap: 12px;
      margin: 16px 0;
    }
    li {
      display: grid;
      gap: 4px;
      padding: 12px;
      border: 1px solid var(--border-default);
      border-radius: 6px;
    }
    span,
    small,
    p {
      color: var(--text-secondary);
    }
    p {
      margin: 0;
    }
  `,
})
export class ImportStatusComponent {
  readonly imports = input<BattleNetSync[]>([]);
  readonly gameLabel = gameLabel;
  readonly error = battleNetError;
  label(item: BattleNetSync): string {
    return {
      queued: 'Waiting to import…',
      running: 'Importing…',
      succeeded: 'Up to date',
      partial: 'Partially imported',
      failed: 'Import failed',
      reconnect_required: 'Reconnection required',
    }[item.state];
  }
}
