import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { EcomService } from 'src/app/core/services/ecom.service';
import { NotificationService } from 'src/app/core/services/notificationnew.service';

export type SettlementStatus = 'hold' | 'eligible' | 'processing' | 'settled' | 'held' | 'disputed' | string;

export interface SettlementCounts {
  hold: number;
  eligible: number;
  processing: number;
  settled: number;
}

export interface SettlementProduct {
  product_id?: number | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  gst_percent: number;
}

export interface SettlementSummary {
  total_amount: number;
  product_amount: number;
  gst_amount: number;
  product_total: number;
  delivery_fee: number;
  platform_fee: number;
  seller_commission: number;
  platform_earning: number;
  commissions: any[];
  seller_payout_amount: number;
  refunded_amount: number;
  payable_amount: number;
}

export interface SettlementBreakdownItem {
  key: string;
  label: string;
  amount: number;
  type: 'total' | 'deduct' | 'result' | string;
}

export interface SellerSettlement {
  id: number;
  settlementNumber: string;
  orderId: number;
  orderNumber: string;
  orderDate: string;
  deliveredAt?: string;
  sellerId: number;
  sellerName: string;
  businessName: string;
  workshopName: string;
  customerId: number;
  customerName: string;
  sellerPhone: string;
  sellerBank: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    upiId: string;
  };
  productName: string;
  product?: SettlementProduct;
  summary?: SettlementSummary;
  breakdown?: SettlementBreakdownItem[];
  finalAmount: number;
  sellerPayoutAmount: number;
  refundedAmount: number;
  payableAmount: number;
  productTotal: number;
  platformFeeDeducted: number;
  payoutAmount: number;
  status: SettlementStatus;
  canSettle: boolean;
  holdReason?: string | null;
  eligibleAt?: string;
  settledAt?: string;
  settlement?: any;
  payoutDetails?: {
    payoutMode: 'IMPS/NEFT' | 'UPI' | 'Razorpay Route' | 'Bank Transfer' | string;
    utrNumber: string;
    amount?: number;
    processedBy: string;
    notes?: string;
    processedAt: string;
    attachments?: any[];
  };
}

@Component({
  selector: 'app-settlements',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './settlements.component.html',
  styleUrl: './settlements.component.scss'
})
export class SettlementsComponent implements OnInit {
  isLoading = false;
  isRefreshing = false;

  settlements: SellerSettlement[] = [];
  filteredSettlements: SellerSettlement[] = [];
  pagedSettlements: SellerSettlement[] = [];

  // Search & Filter State
  settlementSearchQuery = '';
  appliedSearchQuery = '';
  isSearchApplied = false;
  settlementStatusFilter = 'all';

  // Counts from API
  statusCounts: SettlementCounts = {
    hold: 0,
    eligible: 0,
    processing: 0,
    settled: 0
  };

  // Server-side Pagination State
  settlementCurrentPage = 1;
  settlementPageSize = 20;
  settlementTotalPages = 1;
  settlementTotalRecords = 0;

  // Detail View Modal (GET /ecom/admin/settlements/:orderId)
  isDetailsModalOpen = false;
  isLoadingDetails = false;
  selectedSettlement: SellerSettlement | null = null;

  // Payout Release / Record Settlement Modal (POST /ecom/admin/settlements/:orderId/settle)
  isPayoutModalOpen = false;
  isLoadingPayoutDetails = false;
  isSubmittingSettlement = false;
  settlementToPayout: SellerSettlement | null = null;
  payoutReferenceInput = '';
  payoutAmountInput: number | string = '';
  payoutRemarksInput = '';
  selectedAttachments: File[] = [];

  // Receipt Slip Modal
  isReceiptModalOpen = false;
  isLoadingReceipt = false;
  selectedReceipt: SellerSettlement | null = null;

  constructor(
    private ecomService: EcomService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadSettlements();
  }

  loadSettlements(isRefresh = false): void {
    if (isRefresh) {
      this.isRefreshing = true;
    } else {
      this.isLoading = true;
    }

    const params: any = {
      page: this.settlementCurrentPage,
      per_page: this.settlementPageSize
    };

    if (this.settlementStatusFilter && this.settlementStatusFilter !== 'all') {
      params.status = this.settlementStatusFilter;
    }

    if (this.appliedSearchQuery && this.appliedSearchQuery.trim()) {
      params.search = this.appliedSearchQuery.trim();
    }

    this.ecomService.getAdminSettlements(params).subscribe({
      next: (res: any) => {
        this.isLoading = false;
        this.isRefreshing = false;

        const rawItems = res?.data?.items || (Array.isArray(res?.data) ? res.data : []);
        if (Array.isArray(rawItems)) {
          this.settlements = rawItems.map((item: any) => this.mapApiSettlement(item));
        } else {
          this.settlements = [];
        }

        const counts = res?.data?.counts;
        if (counts) {
          this.statusCounts = {
            hold: Number(counts.hold || 0),
            eligible: Number(counts.eligible || 0),
            processing: Number(counts.processing || 0),
            settled: Number(counts.settled || 0)
          };
        }

        const pagination = res?.data?.pagination;
        if (pagination) {
          this.settlementCurrentPage = Number(pagination.current_page || this.settlementCurrentPage);
          this.settlementPageSize = Number(pagination.per_page || this.settlementPageSize);
          this.settlementTotalRecords = Number(pagination.total ?? this.settlements.length);
          this.settlementTotalPages = Math.max(
            1,
            Number(pagination.last_page || Math.ceil(this.settlementTotalRecords / this.settlementPageSize))
          );
        } else {
          this.settlementTotalRecords = this.settlements.length;
          this.settlementTotalPages = 1;
        }

        this.filteredSettlements = [...this.settlements];
        this.pagedSettlements = [...this.settlements];

        if (isRefresh) {
          this.notificationService.show('Settlements data refreshed.', 'info');
        }
      },
      error: (err: any) => {
        this.isLoading = false;
        this.isRefreshing = false;
        const msg = err?.error?.message || err?.message || 'Failed to load settlements list.';
        this.notificationService.show(msg, 'error');
        this.settlements = [];
        this.filteredSettlements = [];
        this.pagedSettlements = [];
        this.settlementTotalRecords = 0;
        this.settlementTotalPages = 1;
      }
    });
  }

  private mapApiSettlement(item: any): SellerSettlement {
    const settlementObj = item.settlement || null;
    const finalAmount = Number(item.final_amount ?? 0);
    const sellerPayoutAmount = Number(item.seller_payout_amount ?? 0);
    const refundedAmount = Number(item.refunded_amount ?? 0);
    const payableAmount = Number(item.payable_amount ?? sellerPayoutAmount ?? 0);
    const status = (item.settlement_status || item.status || 'hold').toString().toLowerCase();
    const businessName = item.business_name || item.seller_name || '—';

    const product: SettlementProduct | undefined = item.product
      ? {
          product_id: item.product.product_id ?? null,
          product_name: item.product.product_name || '—',
          quantity: Number(item.product.quantity ?? 1),
          unit_price: Number(item.product.unit_price ?? 0),
          gst_percent: Number(item.product.gst_percent ?? 0)
        }
      : undefined;

    const summary: SettlementSummary | undefined = item.summary
      ? {
          total_amount: Number(item.summary.total_amount ?? 0),
          product_amount: Number(item.summary.product_amount ?? 0),
          gst_amount: Number(item.summary.gst_amount ?? 0),
          product_total: Number(item.summary.product_total ?? 0),
          delivery_fee: Number(item.summary.delivery_fee ?? 0),
          platform_fee: Number(item.summary.platform_fee ?? 0),
          seller_commission: Number(item.summary.seller_commission ?? 0),
          platform_earning: Number(item.summary.platform_earning ?? 0),
          commissions: Array.isArray(item.summary.commissions) ? item.summary.commissions : [],
          seller_payout_amount: Number(item.summary.seller_payout_amount ?? 0),
          refunded_amount: Number(item.summary.refunded_amount ?? 0),
          payable_amount: Number(item.summary.payable_amount ?? 0)
        }
      : undefined;

    const breakdown: SettlementBreakdownItem[] | undefined = Array.isArray(item.breakdown)
      ? item.breakdown.map((b: any) => ({
          key: b.key || '',
          label: b.label || '',
          amount: Number(b.amount ?? 0),
          type: b.type || 'deduct'
        }))
      : undefined;

    return {
      id: Number(settlementObj?.id || item.order_id || item.id || 0),
      settlementNumber:
        settlementObj?.settlement_number ||
        settlementObj?.reference ||
        `SET-${item.order_id || item.id || ''}`,
      orderId: Number(item.order_id || 0),
      orderNumber: item.order_number || '—',
      orderDate: item.delivered_at ? this.formatDateTime(item.delivered_at) : '—',
      deliveredAt: item.delivered_at ? this.formatDateTime(item.delivered_at) : undefined,
      sellerId: Number(item.seller_id || 0),
      sellerName: item.seller_name || '—',
      businessName,
      workshopName: businessName,
      customerId: Number(item.customer_id || 0),
      customerName: item.customer_name || '—',
      sellerPhone: item.seller_phone || '',
      sellerBank: {
        bankName: item.seller_bank?.bank_name || settlementObj?.bank_name || '—',
        accountNumber: item.seller_bank?.account_number || settlementObj?.account_number || '—',
        ifsc: item.seller_bank?.ifsc || settlementObj?.ifsc || '—',
        upiId: item.seller_bank?.upi_id || settlementObj?.upi_id || ''
      },
      productName: product?.product_name || item.product_name || '',
      product,
      summary,
      breakdown,
      finalAmount,
      sellerPayoutAmount,
      refundedAmount,
      payableAmount,
      productTotal: finalAmount,
      platformFeeDeducted: Math.max(0, finalAmount - sellerPayoutAmount),
      payoutAmount: payableAmount,
      status,
      canSettle: Boolean(item.can_settle),
      holdReason: item.hold_reason || null,
      eligibleAt: item.settlement_eligible_at ? this.formatDateTime(item.settlement_eligible_at) : undefined,
      settledAt: item.settled_at
        ? this.formatDateTime(item.settled_at)
        : settlementObj?.settled_at
          ? this.formatDateTime(settlementObj.settled_at)
          : undefined,
      settlement: settlementObj,
      payoutDetails: settlementObj
        ? {
            payoutMode: settlementObj.payout_mode || settlementObj.payment_mode || 'Bank Transfer / UTR',
            utrNumber: settlementObj.reference || settlementObj.utr_number || '—',
            amount: Number(settlementObj.amount ?? payableAmount),
            processedBy: settlementObj.processed_by || settlementObj.settled_by?.name || 'Admin',
            notes: settlementObj.remarks || settlementObj.notes || '',
            processedAt: item.settled_at
              ? this.formatDateTime(item.settled_at)
              : settlementObj.settled_at
                ? this.formatDateTime(settlementObj.settled_at)
                : '—',
            attachments: Array.isArray(settlementObj.attachments) ? settlementObj.attachments : []
          }
        : undefined
    };
  }

  private updateItemInList(updated: SellerSettlement): void {
    const idx = this.settlements.findIndex(s => s.orderId === updated.orderId);
    if (idx !== -1) {
      this.settlements[idx] = updated;
      this.filteredSettlements = [...this.settlements];
      this.pagedSettlements = [...this.settlements];
    }
  }

  // ==========================================================
  // METRICS & COUNTS
  // ==========================================================
  get totalAllCount(): number {
    const sum =
      (this.statusCounts.hold || 0) +
      (this.statusCounts.eligible || 0) +
      (this.statusCounts.processing || 0) +
      (this.statusCounts.settled || 0);
    return sum > 0 ? sum : this.settlementTotalRecords;
  }

  get pendingSettlementsCount(): number {
    return this.statusCounts.eligible;
  }

  get pendingSettlementsAmount(): number {
    return this.settlements
      .filter(s => s.status === 'eligible')
      .reduce((acc, s) => acc + (s.payoutAmount || 0), 0);
  }

  get totalSettledAmount(): number {
    return this.settlements
      .filter(s => s.status === 'settled')
      .reduce((acc, s) => acc + (s.payoutAmount || 0), 0);
  }

  get totalHeldAmount(): number {
    return this.settlements
      .filter(s => s.status === 'hold' || s.status === 'held')
      .reduce((acc, s) => acc + (s.payoutAmount || 0), 0);
  }

  // ==========================================================
  // FILTERING, SEARCH & SERVER PAGINATION
  // ==========================================================
  setSettlementStatusFilter(status: string): void {
    if (this.settlementStatusFilter === status) return;
    this.settlementStatusFilter = status;
    this.settlementCurrentPage = 1;
    this.loadSettlements();
  }

  onSearch(): void {
    this.appliedSearchQuery = this.settlementSearchQuery ? this.settlementSearchQuery.trim() : '';
    this.isSearchApplied = !!this.appliedSearchQuery;
    this.settlementCurrentPage = 1;
    this.loadSettlements();
  }

  onResetFilters(): void {
    this.settlementSearchQuery = '';
    this.appliedSearchQuery = '';
    this.isSearchApplied = false;
    this.settlementStatusFilter = 'all';
    this.settlementCurrentPage = 1;
    this.loadSettlements();
  }

  onPageSizeChange(newSize: any): void {
    this.settlementPageSize = Number(newSize);
    this.settlementCurrentPage = 1;
    this.loadSettlements();
  }

  get paginationFrom(): number {
    if (this.settlementTotalRecords === 0) return 0;
    return (this.settlementCurrentPage - 1) * this.settlementPageSize + 1;
  }

  get paginationTo(): number {
    return Math.min(this.settlementCurrentPage * this.settlementPageSize, this.settlementTotalRecords);
  }

  goToSettlementPage(page: number): void {
    if (page < 1 || page > this.settlementTotalPages || page === this.settlementCurrentPage) return;
    this.settlementCurrentPage = page;
    this.loadSettlements();
  }

  getSettlementPageNumbers(): (number | string)[] {
    const pages: (number | string)[] = [];
    const total = this.settlementTotalPages;
    const current = this.settlementCurrentPage;

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      pages.push(1);
      if (current > 3) pages.push('...');

      const start = Math.max(2, current - 1);
      const end = Math.min(total - 1, current + 1);
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (current < total - 2) pages.push('...');
      pages.push(total);
    }
    return pages;
  }

  // ==========================================================
  // MODAL ACTIONS: VIEW SETTLEMENT DETAILS (GET /settlements/:id)
  // ==========================================================
  openDetailsModal(settlement: SellerSettlement, event?: Event): void {
    if (event) event.stopPropagation();
    this.selectedSettlement = settlement;
    this.isDetailsModalOpen = true;
    this.isLoadingDetails = true;

    this.ecomService.getAdminSettlementDetails(settlement.orderId).subscribe({
      next: (res: any) => {
        this.isLoadingDetails = false;
        const data = res?.data?.item || res?.data || res;
        if (data && typeof data === 'object') {
          const mapped = this.mapApiSettlement(data);
          this.selectedSettlement = mapped;
          this.updateItemInList(mapped);
        }
      },
      error: (err: any) => {
        this.isLoadingDetails = false;
        const msg = err?.error?.message || err?.message || 'Failed to fetch settlement details.';
        this.notificationService.show(msg, 'error');
      }
    });
  }

  closeDetailsModal(): void {
    this.isDetailsModalOpen = false;
    this.selectedSettlement = null;
  }

  openSettleFromDetails(): void {
    if (!this.selectedSettlement) return;
    const target = this.selectedSettlement;
    this.closeDetailsModal();
    this.openPayoutModal(target);
  }

  // ==========================================================
  // MODAL ACTIONS: RECORD SETTLEMENT (POST /settlements/:id/settle)
  // ==========================================================
  openPayoutModal(settlement: SellerSettlement, event?: Event): void {
    if (event) event.stopPropagation();
    this.settlementToPayout = settlement;
    this.payoutReferenceInput = '';
    this.payoutAmountInput = settlement.payableAmount;
    this.payoutRemarksInput = '';
    this.selectedAttachments = [];
    this.isPayoutModalOpen = true;

    // Load latest detailed breakdown (product, summary, breakdown, seller_phone)
    this.isLoadingPayoutDetails = true;
    this.ecomService.getAdminSettlementDetails(settlement.orderId).subscribe({
      next: (res: any) => {
        this.isLoadingPayoutDetails = false;
        const data = res?.data?.item || res?.data || res;
        if (data && typeof data === 'object') {
          const mapped = this.mapApiSettlement(data);
          this.settlementToPayout = mapped;
          this.payoutAmountInput = mapped.payableAmount;
          this.updateItemInList(mapped);
        }
      },
      error: () => {
        this.isLoadingPayoutDetails = false;
      }
    });
  }

  closePayoutModal(): void {
    if (this.isSubmittingSettlement) return;
    this.isPayoutModalOpen = false;
    this.settlementToPayout = null;
    this.selectedAttachments = [];
  }

  onAttachmentFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    this.selectedAttachments = [...this.selectedAttachments, ...files];
    input.value = '';
  }

  removeAttachment(index: number): void {
    this.selectedAttachments.splice(index, 1);
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  confirmPayoutRelease(): void {
    if (!this.settlementToPayout || this.isSubmittingSettlement) return;

    const reference = this.payoutReferenceInput.trim();
    const amountNum = Number(this.payoutAmountInput);
    const remarks = this.payoutRemarksInput.trim();

    if (!reference) {
      this.notificationService.show('Please provide a UTR / Transaction reference number.', 'error');
      return;
    }

    if (!amountNum || isNaN(amountNum) || amountNum <= 0) {
      this.notificationService.show('Please enter a valid settlement amount greater than 0.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('reference', reference);
    formData.append('amount', String(amountNum));
    if (remarks) {
      formData.append('remarks', remarks);
    }
    this.selectedAttachments.forEach(file => {
      formData.append('attachments[]', file, file.name);
    });

    const orderId = this.settlementToPayout.orderId;
    this.isSubmittingSettlement = true;

    this.ecomService.settleAdminSettlement(orderId, formData).subscribe({
      next: (res: any) => {
        this.isSubmittingSettlement = false;
        const msg =
          res?.message ||
          `Settlement of ₹${amountNum.toFixed(2)} recorded for ${this.settlementToPayout?.orderNumber}!`;
        this.notificationService.show(msg, 'success');
        this.isPayoutModalOpen = false;
        this.settlementToPayout = null;
        this.selectedAttachments = [];
        this.loadSettlements();
      },
      error: (err: any) => {
        this.isSubmittingSettlement = false;
        let msg = err?.error?.message || err?.message || 'Failed to record settlement.';
        const errorsObj = err?.errors || err?.error?.errors;
        if (errorsObj && typeof errorsObj === 'object') {
          const firstKey = Object.keys(errorsObj)[0];
          const firstVal = firstKey ? errorsObj[firstKey] : null;
          if (Array.isArray(firstVal) && firstVal.length > 0) {
            msg = firstVal[0];
          } else if (typeof firstVal === 'string') {
            msg = firstVal;
          }
        }
        this.notificationService.show(msg, 'error');
      }
    });
  }

  // ==========================================================
  // MODAL ACTIONS: SETTLEMENT RECEIPT
  // ==========================================================
  openReceiptModal(settlement: SellerSettlement, event?: Event): void {
    if (event) event.stopPropagation();
    this.selectedReceipt = settlement;
    this.isReceiptModalOpen = true;
    this.isLoadingReceipt = true;

    this.ecomService.getAdminSettlementDetails(settlement.orderId).subscribe({
      next: (res: any) => {
        this.isLoadingReceipt = false;
        const data = res?.data?.item || res?.data || res;
        if (data && typeof data === 'object') {
          const mapped = this.mapApiSettlement(data);
          this.selectedReceipt = mapped;
          this.updateItemInList(mapped);
        }
      },
      error: () => {
        this.isLoadingReceipt = false;
      }
    });
  }

  closeReceiptModal(): void {
    this.isReceiptModalOpen = false;
    this.selectedReceipt = null;
  }

  printReceipt(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  getSettlementStatusBadgeClass(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'eligible':
        return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
      case 'settled':
        return 'bg-indigo-100 text-indigo-800 border border-indigo-200';
      case 'processing':
        return 'bg-sky-100 text-sky-800 border border-sky-200';
      case 'hold':
      case 'held':
        return 'bg-amber-100 text-amber-800 border border-amber-200';
      case 'disputed':
        return 'bg-rose-100 text-rose-800 border border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  }

  formatDateTime(dateStr?: string | null): string {
    if (!dateStr) return '—';
    try {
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
    } catch {
      return dateStr;
    }
  }

  private formatCurrentDateTime(): string {
    const d = new Date();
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
