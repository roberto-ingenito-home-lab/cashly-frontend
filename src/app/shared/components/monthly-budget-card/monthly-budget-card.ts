import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';
import { Button } from '../button/button';

export type BudgetStatus = 'ok' | 'warning' | 'exceeded' | 'unset';

@Component({
  selector: 'app-monthly-budget-card',
  imports: [Icon, Button],
  templateUrl: './monthly-budget-card.html',
  styleUrl: './monthly-budget-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-compact]': 'compact()',
  },
})
export class MonthlyBudgetCard {
  spent = input.required<number>();
  budget = input<number | null>(null);
  currency = input<string>('EUR');
  subtitle = input<string>('');
  showNav = input<boolean>(false);
  canGoBack = input<boolean>(false);
  canGoForward = input<boolean>(false);
  canEdit = input<boolean>(true);
  compact = input<boolean>(false);

  back = output<void>();
  forward = output<void>();
  editBudget = output<void>();
  viewHistory = output<void>();

  percentage = computed(() => {
    const b = this.budget();
    if (b === null || b <= 0) return 0;
    return (this.spent() / b) * 100;
  });

  barWidth = computed(() => Math.min(100, Math.max(0, this.percentage())));

  remaining = computed(() => {
    const b = this.budget();
    if (b === null) return 0;
    return b - this.spent();
  });

  status = computed<BudgetStatus>(() => {
    const b = this.budget();
    if (b === null || b <= 0) return 'unset';
    const pct = this.percentage();
    if (pct > 100) return 'exceeded';
    if (pct >= 80) return 'warning';
    return 'ok';
  });

  formatCurrency(value: number): string {
    return value.toLocaleString('it-IT', {
      style: 'currency',
      currency: this.currency(),
    });
  }
}
