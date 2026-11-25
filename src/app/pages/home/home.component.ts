import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'rc-home',
  imports: [RouterLink],
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './home.component.scss',
})
export class HomeComponent {
  readonly steps = [
    { title: 'Connect Battle.net', text: 'Your EU characters are imported automatically.' },
    { title: 'Import your guild', text: 'The whole roster, kept in sync with the game.' },
    { title: 'Plan the raid', text: 'Place characters, share the result with your guild.' },
  ];
}
