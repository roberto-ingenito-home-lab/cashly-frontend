import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { toast } from 'ngx-sonner';
import { ApiClient } from '../../../../lib/api/client';
import { ApiError } from '../../../../lib/types/api';
import { User } from '../../../../lib/types/user';
import { AuthStore } from '../../../core/services/auth.store';
import { Button } from '../button/button';
import { Input } from '../input/input';

export interface MonthlyBudgetDialogData {
  year?: number;
  month?: number;
  currentBudget?: number | null;
}

@Component({
  selector: 'app-monthly-budget-dialog',
  imports: [ReactiveFormsModule, MatDialogTitle, MatDialogContent, MatDialogActions, Button, Input],
  templateUrl: './monthly-budget-dialog.html',
  styleUrl: './monthly-budget-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthlyBudgetDialog {
  private dialogRef = inject(MatDialogRef<MonthlyBudgetDialog, boolean>);
  private data = inject<MonthlyBudgetDialogData | null>(MAT_DIALOG_DATA, { optional: true });
  private client = inject(ApiClient);
  private authStore = inject(AuthStore);

  private now = new Date();
  private targetYear = this.data?.year ?? this.now.getFullYear();
  private targetMonth = this.data?.month ?? this.now.getMonth() + 1;

  protected currentBudget = computed(() =>
    this.data?.currentBudget !== undefined
      ? this.data.currentBudget
      : (this.authStore.state()?.user.currentMonthBudget ?? null),
  );
  protected userCurrency = computed(() => this.authStore.state()?.user.currency || 'EUR');
  protected submitting = signal(false);
  protected error = signal<string | null>(null);

  protected form = new FormGroup({
    monthlyBudget: new FormControl<string>(
      this.currentBudget() != null ? String(this.currentBudget()) : '',
      {
        nonNullable: true,
        validators: [Validators.required, Validators.min(0.01)],
      },
    ),
  });

  protected cancel() {
    this.dialogRef.close(false);
  }

  protected async submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const parsed = Number(this.form.controls.monthlyBudget.value);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      this.form.controls.monthlyBudget.setErrors({ min: true });
      return;
    }

    await this.saveBudget(parsed, 'Budget mensile aggiornato.');
  }

  protected async removeBudget() {
    if (this.submitting()) return;
    await this.saveBudget(null, 'Budget mensile rimosso.');
  }

  private async saveBudget(monthlyBudget: number | null, successMessage: string) {
    this.submitting.set(true);
    this.error.set(null);

    try {
      const updatedUser = await this.client.put<Omit<User, 'password'>>('/Users/monthly-budget', {
        year: this.targetYear,
        month: this.targetMonth,
        monthlyBudget,
      });
      this.authStore.updateUser(updatedUser);
      toast.success(successMessage);
      this.dialogRef.close(true);
    } catch (err) {
      const apiErr = err as ApiError;
      this.error.set(apiErr.message || 'Errore durante il salvataggio del budget.');
    } finally {
      this.submitting.set(false);
    }
  }
}
