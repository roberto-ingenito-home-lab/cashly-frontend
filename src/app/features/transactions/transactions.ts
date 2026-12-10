import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Button } from '../../shared/components/button/button';
import { TransactionsStore } from '../../core/services/transactions.store';
import { TransactionCard } from './components/transaction-card/transaction-card';
import { Icon } from '../../shared/components/icon/icon';
import { AuthStore } from '../../core/services/auth.store';
import { FilterDialog, TransactionFilters } from './components/filter-dialog/filter-dialog';
import {
  TransactionDialog,
  TransactionDialogData,
} from './components/transaction-dialog/transaction-dialog';
import { MonthlyBudgetCard } from '../../shared/components/monthly-budget-card/monthly-budget-card';
import { MonthlyBudgetDialog } from '../../shared/components/monthly-budget-dialog/monthly-budget-dialog';
import {
  BudgetTransactionsDialog,
  BudgetTransactionsDialogData,
} from '../../shared/components/budget-transactions-dialog/budget-transactions-dialog';

@Component({
  selector: 'app-transactions',
  imports: [Button, TransactionCard, Icon, MonthlyBudgetCard],
  templateUrl: './transactions.html',
  styleUrl: './transactions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Transactions {
  transactionsStore = inject(TransactionsStore);
  authStore = inject(AuthStore);
  private dialog = inject(MatDialog);

  userCurrency = computed(() => this.authStore.state()?.user.currency || 'EUR');
  monthlyBudget = computed(() => {
    const authUser = this.authStore.state()?.user;
    if (authUser && authUser.currentMonthBudget !== undefined) {
      return authUser.currentMonthBudget;
    }
    return this.transactionsStore.state()?.currentMonthBudget ?? null;
  });
  currentMonthExpense = computed(() => this.transactionsStore.state()?.currentMonthExpense ?? 0);
  currentMonthLabel = new Intl.DateTimeFormat('it-IT', {
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  filters = signal<TransactionFilters>({
    type: null,
    types: null,
    categoryId: null,
    dateFrom: null,
    dateTo: null,
  });

  page = signal(0);
  pageSize = signal(20);

  /** Stato di espansione della card bilancio/trasferimenti (mostra entrate e uscite) */
  statsExpanded = signal(false);

  toggleStats() {
    this.statsExpanded.update((v) => !v);
  }

  constructor() {
    effect(() => {
      const f = this.filters();
      const p = this.page();
      const ps = this.pageSize();

      const params: Record<string, any> = {
        page: p,
        pageSize: ps,
      };

      if (f.types && f.types.length > 0) {
        params['types'] = f.types;
      } else if (f.type !== null && f.type !== undefined) {
        params['type'] = f.type;
      }

      if (f.categoryId !== null) params['categoryId'] = f.categoryId;
      if (f.dateFrom) params['dateFrom'] = f.dateFrom;
      if (f.dateTo) params['dateTo'] = f.dateTo;

      this.transactionsStore.load(params);
    });
  }

  hasActiveFilters = computed(() => {
    const f = this.filters();
    const hasType = (f.types && f.types.length > 0) || (f.type !== null && f.type !== undefined);
    return hasType || f.categoryId !== null || f.dateFrom !== null || f.dateTo !== null;
  });

  resetFilters() {
    this.page.set(0);
    this.filters.set({
      type: null,
      types: null,
      categoryId: null,
      dateFrom: null,
      dateTo: null,
    });
  }

  transactions = computed(() => this.transactionsStore.state()?.transactions ?? []);
  totalCount = computed(() => this.transactionsStore.state()?.totalCount ?? 0);

  statistics = computed(() => {
    const s = this.transactionsStore.state();
    return {
      income: s?.totalIncome ?? 0,
      expense: s?.totalExpense ?? 0,
      transfers: s?.totalTransfers ?? 0,
      balance: s?.balance ?? 0,
      liquidBalance: s?.liquidBalance ?? 0,
      investmentBalance: s?.investmentBalance ?? 0,
      netWorth: s?.netWorth ?? 0,
    };
  });

  totalPages = computed(() => {
    const total = this.totalCount();
    const size = this.pageSize();
    if (total === 0) return 1;
    return Math.ceil(total / size);
  });

  goToPage(p: number) {
    if (p >= 0 && p < this.totalPages()) {
      this.page.set(p);
      // scorri verso l'alto dolcemente
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  openFilters() {
    const ref = this.dialog.open<FilterDialog, TransactionFilters, TransactionFilters>(
      FilterDialog,
      {
        data: this.filters(),
        width: '420px',
        maxWidth: '95vw',
      },
    );

    ref.afterClosed().subscribe((result) => {
      if (result) {
        this.page.set(0); // Reset to first page when filtering
        this.filters.set(result);
      }
    });
  }

  openTransactionDialog() {
    this.dialog.open<TransactionDialog, TransactionDialogData, boolean>(TransactionDialog, {
      data: {},
      width: '480px',
      maxWidth: '95vw',
    });
  }

  openMonthlyBudgetDialog() {
    this.dialog.open(MonthlyBudgetDialog, {
      width: '420px',
      maxWidth: '95vw',
    });
  }

  openBudgetHistoryDialog() {
    const now = new Date();
    this.dialog.open<BudgetTransactionsDialog, BudgetTransactionsDialogData>(
      BudgetTransactionsDialog,
      {
        data: {
          year: now.getFullYear(),
          month: now.getMonth(),
          subtitle: this.currentMonthLabel,
          totalSpent: this.currentMonthExpense(),
        },
        width: '520px',
        maxWidth: '95vw',
      },
    );
  }
}
