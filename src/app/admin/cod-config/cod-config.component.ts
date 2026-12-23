import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { EcomService } from 'src/app/core/services/ecom.service';
import { NotificationService } from 'src/app/core/services/notificationnew.service';

export interface CodSettings {
  enabled: boolean;
  max_order_amount: number;
  updated_at?: string | null;
  updated_by?: any;
}

@Component({
  selector: 'app-cod-config',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './cod-config.component.html',
  styleUrl: './cod-config.component.scss'
})
export class CodConfigComponent implements OnInit {
  isLoading = false;
  isRefreshing = false;
  isSaving = false;
  loadError = '';

  // Saved server state
  savedSettings: CodSettings = {
    enabled: false,
    max_order_amount: 0,
    updated_at: null,
    updated_by: null
  };

  // Reactive form
  codForm!: FormGroup;

  // Quick limit presets (INR)
  readonly limitPresets: number[] = [500, 1000, 2500, 5000, 10000];

  constructor(
    private fb: FormBuilder,
    private ecomService: EcomService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadCodSettings();
  }

  private initForm(): void {
    this.codForm = this.fb.group({
      enabled: [false],
      max_order_amount: [1000, [Validators.required, Validators.min(1)]]
    });

    this.codForm.get('enabled')?.valueChanges.subscribe((enabled: boolean) => {
      this.applyAmountValidators(Boolean(enabled));
    });
  }

  private applyAmountValidators(enabled: boolean): void {
    const amountControl = this.codForm.get('max_order_amount');
    if (!amountControl) return;

    if (enabled) {
      amountControl.setValidators([Validators.required, Validators.min(1)]);
    } else {
      amountControl.setValidators([Validators.min(0)]);
    }
    amountControl.updateValueAndValidity({ emitEvent: false });
  }

  loadCodSettings(isRefresh = false): void {
    if (isRefresh) {
      this.isRefreshing = true;
    } else {
      this.isLoading = true;
    }
    this.loadError = '';

    this.ecomService.getAdminCodSettings().subscribe({
      next: (res: any) => {
        this.isLoading = false;
        this.isRefreshing = false;
        const mapped = this.extractCodSettings(res);
        this.savedSettings = mapped;
        this.syncFormWithSaved();

        if (isRefresh) {
          this.notificationService.show('COD settings refreshed.', 'info');
        }
      },
      error: (err: any) => {
        this.isLoading = false;
        this.isRefreshing = false;
        const msg = err?.message || err?.error?.message || 'Failed to load COD settings.';
        this.loadError = msg;
        this.notificationService.show(msg, 'error');
      }
    });
  }

  private extractCodSettings(res: any): CodSettings {
    const raw =
      res?.data?.cod_settings ||
      res?.data?.settings ||
      res?.data ||
      res?.cod_settings ||
      res?.settings ||
      res;

    const enabledRaw = raw?.enabled ?? raw?.is_enabled ?? raw?.cod_enabled ?? false;
    const amountRaw = raw?.max_order_amount ?? raw?.max_amount ?? raw?.limit ?? 0;
    const parsedAmount = Number(amountRaw);

    return {
      enabled: enabledRaw === true || enabledRaw === 1 || enabledRaw === '1' || enabledRaw === 'true',
      max_order_amount: Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0,
      updated_at: raw?.updated_at ?? null,
      updated_by: raw?.updated_by ?? null
    };
  }

  private syncFormWithSaved(): void {
    this.codForm.patchValue({
      enabled: this.savedSettings.enabled,
      max_order_amount: this.savedSettings.max_order_amount
    });
    this.applyAmountValidators(this.savedSettings.enabled);
    this.codForm.markAsPristine();
    this.codForm.markAsUntouched();
  }

  get isDirty(): boolean {
    if (!this.codForm) return false;
    const currentEnabled = Boolean(this.codForm.value.enabled);
    const currentAmount = Number(this.codForm.value.max_order_amount ?? 0);
    return (
      currentEnabled !== this.savedSettings.enabled ||
      currentAmount !== this.savedSettings.max_order_amount
    );
  }

  get previewEnabled(): boolean {
    return Boolean(this.codForm?.value?.enabled);
  }

  get previewMaxAmount(): number {
    const val = Number(this.codForm?.value?.max_order_amount);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  }

  get updatedByName(): string {
    const by = this.savedSettings.updated_by;
    if (!by) return '';
    if (typeof by === 'string') return by;
    return by.name || by.full_name || by.email || '';
  }

  toggleEnabled(): void {
    const current = Boolean(this.codForm.get('enabled')?.value);
    this.codForm.patchValue({ enabled: !current });
    this.codForm.markAsDirty();
  }

  applyPreset(amount: number): void {
    this.codForm.patchValue({ max_order_amount: amount });
    this.codForm.get('max_order_amount')?.markAsDirty();
    this.codForm.get('max_order_amount')?.markAsTouched();
  }

  resetChanges(): void {
    this.syncFormWithSaved();
  }

  saveSettings(): void {
    if (this.isSaving) return;

    this.codForm.markAllAsTouched();
    if (this.codForm.invalid) {
      this.notificationService.show('Please enter a valid maximum order amount.', 'error');
      return;
    }

    const enabled = Boolean(this.codForm.value.enabled);
    const rawAmount = this.codForm.value.max_order_amount;
    const maxOrderAmount =
      rawAmount === '' || rawAmount === null || rawAmount === undefined
        ? 0
        : Number(rawAmount);

    if (!Number.isFinite(maxOrderAmount) || maxOrderAmount < 0 || (enabled && maxOrderAmount < 1)) {
      this.notificationService.show(
        enabled
          ? 'Maximum order amount must be at least ₹1 when COD is enabled.'
          : 'Maximum order amount cannot be negative.',
        'error'
      );
      return;
    }

    const payload = {
      enabled,
      max_order_amount: Math.round(maxOrderAmount * 100) / 100
    };

    this.isSaving = true;
    this.ecomService.updateAdminCodSettings(payload).subscribe({
      next: (res: any) => {
        this.isSaving = false;
        const raw = res?.data?.cod_settings || res?.data?.settings || res?.data;
        if (raw && typeof raw === 'object' && ('enabled' in raw || 'max_order_amount' in raw || 'is_enabled' in raw)) {
          this.savedSettings = this.extractCodSettings(res);
        } else {
          this.savedSettings = {
            ...this.savedSettings,
            enabled: payload.enabled,
            max_order_amount: payload.max_order_amount
          };
        }
        this.syncFormWithSaved();
        const msg =
          res?.message ||
          (payload.enabled
            ? `COD enabled with order limit ₹${payload.max_order_amount.toLocaleString('en-IN')}.`
            : 'COD has been disabled.');
        this.notificationService.show(msg, 'success');
      },
      error: () => {
        // Error notification is handled by ApiService.handleError
        this.isSaving = false;
      }
    });
  }

  formatDateTime(dateStr?: string | null): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }
}
