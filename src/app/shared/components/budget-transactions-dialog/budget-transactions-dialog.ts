import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Transaction } from '../../../../lib/types/transaction';
import { DashboardStore } from '../../../core/services/dashboard.store';
import { CategoriesStore } from '../../../core/services/categories.store';
import { AuthStore } from '../../../core/services/auth.store';
import { Button } from '../button/button';
import { Icon } from '../icon/icon';

export interface BudgetTransactionsDialogData {
  year: number;
  month: number; // 0-indexed (0-11)
  subtitle: string;
  totalSpent: number;
}

@Component({
  selector: 'app-budget-transactions-dialog',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatProgressSpinner, Button, Icon],
  templateUrl: './budget-transactions-dialog.html',
  styleUrl: './budget-transactions-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BudgetTransactionsDialog implements OnInit {
  private dialogRef = inject(MatDialogRef<BudgetTransactionsDialog>);
  private dashboardStore = inject(DashboardStore);
  private categoriesStore = inject(CategoriesStore);
  private authStore = inject(AuthStore);
  protected data = inject<BudgetTransactionsDialogData>(MAT_DIALOG_DATA);

  private userCurrency = computed(() => this.authStore.state()?.user.currency || 'EUR');

  protected loading = signal(true);
  protected error = signal<string | null>(null);
  protected transactions = signal<Transaction[]>([]);

  private categoryMap = computed(() => {
    const map = new Map<number, { name: string; icon: string; color: string }>();
    for (const c of this.categoriesStore.state() ?? []) {
      map.set(c.categoryId, {
        name: c.categoryName,
        icon: c.iconName || 'local_offer',
        color: c.colorHex || '#78716c',
      });
    }
    return map;
  });

  async ngOnInit(): Promise<void> {
    try {
      const list = await this.dashboardStore.getBudgetTransactions(this.data.year, this.data.month);
      this.transactions.set(list);
    } catch {
      this.error.set('Impossibile caricare le transazioni del budget.');
    } finally {
      this.loading.set(false);
    }
  }

  protected getCategoryInfo(categoryId: number | null) {
    if (categoryId === null) {
      return { name: 'Senza categoria', icon: 'local_offer', color: '#78716c' };
    }
    return (
      this.categoryMap().get(categoryId) ?? {
        name: 'Senza categoria',
        icon: 'local_offer',
        color: '#78716c',
      }
    );
  }

  protected formatCurrency(value: number): string {
    return value.toLocaleString('it-IT', {
      style: 'currency',
      currency: this.userCurrency(),
    });
  }

  protected formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  protected close() {
    this.dialogRef.close();
  }
}
