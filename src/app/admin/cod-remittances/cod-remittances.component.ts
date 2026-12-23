import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { EcomService } from 'src/app/core/services/ecom.service';
import { NotificationService } from 'src/app/core/services/notificationnew.service';

export interface CodRemittanceOrder {
  orderId?: number | string | null;
  orderNumber: string;
  awb: string;
  sellerName: string;
  codAmount: number | null;
  remittedAmount: number | null;
  difference: number | null;
  status: string;
  collectedAt?: string | null;
}

export interface CodRemittanceItem {
  id: number | string;
  utr: string;
  awb: string;
  courierName: string;
  orderNumber: string;
  orderId?: number | string | null;
  remittedOn: string | null;
  amount: number;
  expectedAmount: number | null;
  shortAmount: number | null;
  isShort: boolean;
  status: string;
  ordersCount: number | null;
  paymentMode: string;
  bankAccount: string;
  remarks: string;
  createdAt: string | null;
  updatedAt: string | null;
  orders: CodRemittanceOrder[];
  attachments: any[];
  raw: any;
}

export interface PendingCodRemittanceItem {
  id: number | string;
  orderId: number | string | null;
  orderNumber: string;
  awb: string;
  courierName: string;
  sellerId: number | string | null;
  sellerName: string;
  businessName: string;
  customerName: string;
  codCollectedAt: string | null;
  expectedRemitAt: string | null;
  codAmount: number;
  isOverdue: boolean;
  daysPending: number | null;
  daysOverdue: number | null;
  status: string;
  raw: any;
}

export interface PaginationMeta {
  currentPage: number;
  perPage: number;
  total: number;
  lastPage: number;
}

@Component({
  selector: 'app-cod-remittances',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './cod-remittances.component.html',
  styleUrl: './cod-remittances.component.scss'
})
export class CodRemittancesComponent implements OnInit {
  activeTab: 'all' | 'pending' = 'all';

  // Tab 1: All Remittances (GET /ecom/admin/cod-remittances)
  isLoadingAll = false;
  isRefreshingAll = false;
  allError = '';
  remittances: CodRemittanceItem[] = [];
  allSummary: any = null;

  allShortFilter = ''; // '' | '1' | '0'
  allSearchQuery = '';
  allAppliedSearch = '';
  allFromDate = '';
  allToDate = '';
  allSort = 'remitted_on'; // 'remitted_on' | 'amount' | 'created_at'
  allDirection: 'asc' | 'desc' = 'desc';
  allPagination: PaginationMeta = {
    currentPage: 1,
    perPage: 20,
    total: 0,
    lastPage: 1
  };

  // Tab 2: Pending Remittances (GET /ecom/admin/cod-remittances/pending)
  isLoadingPending = false;
  isRefreshingPending = false;
  pendingError = '';
  hasLoadedPending = false;
  pendingItems: PendingCodRemittanceItem[] = [];
  pendingSummary: any = null;

  pendingOverdueFilter = ''; // '' | '1' | '0'
  pendingSellerId = '';
  pendingSearchQuery = '';
  pendingAppliedSearch = '';
  pendingFromDate = '';
  pendingToDate = '';
  pendingSort = 'cod_collected_at'; // 'cod_collected_at' | 'cod_amount' | 'order_number'
  pendingDirection: 'asc' | 'desc' = 'asc';
  pendingPagination: PaginationMeta = {
    currentPage: 1,
    perPage: 20,
    total: 0,
    lastPage: 1
  };

  // Detail Modal (GET /ecom/admin/cod-remittances/:id)
  isDetailsModalOpen = false;
  isLoadingDetails = false;
  detailsError = '';
  selectedRemittance: CodRemittanceItem | null = null;

  constructor(
    private ecomService: EcomService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadAllRemittances();
    // Pre-fetch pending total badge count
    this.loadPendingRemittances(false, true);
  }

  switchTab(tab: 'all' | 'pending'): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    if (tab === 'pending' && !this.hasLoadedPending) {
      this.loadPendingRemittances();
    }
  }

  refreshActiveTab(): void {
    if (this.activeTab === 'all') {
      this.loadAllRemittances(true);
    } else {
      this.loadPendingRemittances(true);
    }
  }

  // ==========================================================
  // API 1: GET /ecom/admin/cod-remittances
  // ==========================================================
  loadAllRemittances(isRefresh = false): void {
    if (isRefresh) {
      this.isRefreshingAll = true;
    } else {
      this.isLoadingAll = true;
    }
    this.allError = '';

    const params: any = {
      sort: this.allSort,
      direction: this.allDirection,
      per_page: this.allPagination.perPage,
      page: this.allPagination.currentPage
    };

    if (this.allShortFilter !== '') {
      params.short = this.allShortFilter;
    }
    if (this.allAppliedSearch) {
      params.q = this.allAppliedSearch;
    }
    if (this.allFromDate) {
      params.from = this.allFromDate;
    }
    if (this.allToDate) {
      params.to = this.allToDate;
    }

    this.ecomService.getAdminCodRemittances(params).subscribe({
      next: (res: any) => {
        this.isLoadingAll = false;
        this.isRefreshingAll = false;

        const { list, pagination, summary } = this.extractListResponse(
          res,
          this.allPagination.currentPage,
          this.allPagination.perPage
        );
        this.remittances = list.map((item: any) => this.mapRemittanceItem(item));
        this.allPagination = pagination;
        this.allSummary = summary;

        if (isRefresh) {
          this.notificationService.show('COD remittances refreshed.', 'info');
        }
      },
      error: (err: any) => {
        this.isLoadingAll = false;
        this.isRefreshingAll = false;
        const msg = err?.message || err?.error?.message || 'Failed to load COD remittances.';
        this.allError = msg;
        this.remittances = [];
        this.notificationService.show(msg, 'error');
      }
    });
  }

  setAllShortFilter(val: string): void {
    if (this.allShortFilter === val) return;
    this.allShortFilter = val;
    this.allPagination.currentPage = 1;
    this.loadAllRemittances();
  }

  onAllSearch(): void {
    this.allAppliedSearch = this.allSearchQuery.trim();
    this.allPagination.currentPage = 1;
    this.loadAllRemittances();
  }

  onAllDateOrSortChange(): void {
    this.allPagination.currentPage = 1;
    this.loadAllRemittances();
  }

  toggleAllDirection(): void {
    this.allDirection = this.allDirection === 'desc' ? 'asc' : 'desc';
    this.allPagination.currentPage = 1;
    this.loadAllRemittances();
  }

  resetAllFilters(): void {
    this.allShortFilter = '';
    this.allSearchQuery = '';
    this.allAppliedSearch = '';
    this.allFromDate = '';
    this.allToDate = '';
    this.allSort = 'remitted_on';
    this.allDirection = 'desc';
    this.allPagination.currentPage = 1;
    this.loadAllRemittances();
  }

  get hasAllFilters(): boolean {
    return Boolean(
      this.allShortFilter !== '' ||
      this.allAppliedSearch ||
      this.allSearchQuery ||
      this.allFromDate ||
      this.allToDate ||
      this.allSort !== 'remitted_on' ||
      this.allDirection !== 'desc'
    );
  }

  onAllPageSizeChange(size: any): void {
    this.allPagination.perPage = Number(size);
    this.allPagination.currentPage = 1;
    this.loadAllRemittances();
  }

  goToAllPage(page: number): void {
    if (page < 1 || page > this.allPagination.lastPage || page === this.allPagination.currentPage) return;
    this.allPagination.currentPage = page;
    this.loadAllRemittances();
  }

  // ==========================================================
  // API 2: GET /ecom/admin/cod-remittances/pending
  // ==========================================================
  loadPendingRemittances(isRefresh = false, silent = false): void {
    if (!silent) {
      if (isRefresh) {
        this.isRefreshingPending = true;
      } else {
        this.isLoadingPending = true;
      }
      this.pendingError = '';
    }

    const params: any = {
      sort: this.pendingSort,
      direction: this.pendingDirection,
      per_page: this.pendingPagination.perPage,
      page: this.pendingPagination.currentPage
    };

    if (this.pendingOverdueFilter !== '') {
      params.overdue = this.pendingOverdueFilter;
    }
    if (this.pendingSellerId && String(this.pendingSellerId).trim()) {
      params.seller_id = String(this.pendingSellerId).trim();
    }
    if (this.pendingAppliedSearch) {
      params.q = this.pendingAppliedSearch;
    }
    if (this.pendingFromDate) {
      params.from = this.pendingFromDate;
    }
    if (this.pendingToDate) {
      params.to = this.pendingToDate;
    }

    this.ecomService.getAdminPendingCodRemittances(params).subscribe({
      next: (res: any) => {
        this.isLoadingPending = false;
        this.isRefreshingPending = false;
        this.hasLoadedPending = true;

        const { list, pagination, summary } = this.extractListResponse(
          res,
          this.pendingPagination.currentPage,
          this.pendingPagination.perPage
        );
        this.pendingItems = list.map((item: any) => this.mapPendingItem(item));
        this.pendingPagination = pagination;
        this.pendingSummary = summary;

        if (isRefresh && !silent) {
          this.notificationService.show('Pending COD remittances refreshed.', 'info');
        }
      },
      error: (err: any) => {
        this.isLoadingPending = false;
        this.isRefreshingPending = false;
        if (!silent) {
          const msg = err?.message || err?.error?.message || 'Failed to load pending COD remittances.';
          this.pendingError = msg;
          this.pendingItems = [];
          this.notificationService.show(msg, 'error');
        }
      }
    });
  }

  setPendingOverdueFilter(val: string): void {
    if (this.pendingOverdueFilter === val) return;
    this.pendingOverdueFilter = val;
    this.pendingPagination.currentPage = 1;
    this.loadPendingRemittances();
  }

  onPendingSearch(): void {
    this.pendingAppliedSearch = this.pendingSearchQuery.trim();
    this.pendingPagination.currentPage = 1;
    this.loadPendingRemittances();
  }

  onPendingDateOrSortChange(): void {
    this.pendingPagination.currentPage = 1;
    this.loadPendingRemittances();
  }

  togglePendingDirection(): void {
    this.pendingDirection = this.pendingDirection === 'asc' ? 'desc' : 'asc';
    this.pendingPagination.currentPage = 1;
    this.loadPendingRemittances();
  }

  resetPendingFilters(): void {
    this.pendingOverdueFilter = '';
    this.pendingSellerId = '';
    this.pendingSearchQuery = '';
    this.pendingAppliedSearch = '';
    this.pendingFromDate = '';
    this.pendingToDate = '';
    this.pendingSort = 'cod_collected_at';
    this.pendingDirection = 'asc';
    this.pendingPagination.currentPage = 1;
    this.loadPendingRemittances();
  }

  get hasPendingFilters(): boolean {
    return Boolean(
      this.pendingOverdueFilter !== '' ||
      String(this.pendingSellerId || '').trim() ||
      this.pendingAppliedSearch ||
      this.pendingSearchQuery ||
      this.pendingFromDate ||
      this.pendingToDate ||
      this.pendingSort !== 'cod_collected_at' ||
      this.pendingDirection !== 'asc'
    );
  }

  onPendingPageSizeChange(size: any): void {
    this.pendingPagination.perPage = Number(size);
    this.pendingPagination.currentPage = 1;
    this.loadPendingRemittances();
  }

  goToPendingPage(page: number): void {
    if (page < 1 || page > this.pendingPagination.lastPage || page === this.pendingPagination.currentPage) return;
    this.pendingPagination.currentPage = page;
    this.loadPendingRemittances();
  }

  // ==========================================================
  // API 3: GET /ecom/admin/cod-remittances/:id (Detail Modal)
  // ==========================================================
  openDetailsModal(item: CodRemittanceItem, event?: Event): void {
    if (event) event.stopPropagation();
    this.selectedRemittance = item;
    this.detailsError = '';
    this.isDetailsModalOpen = true;
    this.isLoadingDetails = true;

    this.ecomService.getAdminCodRemittanceDetails(item.id).subscribe({
      next: (res: any) => {
        this.isLoadingDetails = false;
        const data =
          res?.data?.remittance ||
          res?.data?.cod_remittance ||
          res?.data?.item ||
          res?.data ||
          res;
        if (data && typeof data === 'object') {
          const detailed = this.mapRemittanceItem(data);
          this.selectedRemittance = detailed;
        }
      },
      error: (err: any) => {
        this.isLoadingDetails = false;
        const msg = err?.message || err?.error?.message || 'Failed to load remittance details.';
        this.detailsError = msg;
        this.notificationService.show(msg, 'error');
      }
    });
  }

  closeDetailsModal(): void {
    this.isDetailsModalOpen = false;
    this.selectedRemittance = null;
    this.detailsError = '';
  }

  // ==========================================================
  // COMPUTED METRICS (from API summary or loaded page)
  // ==========================================================
  get totalRemittedAmount(): number {
    const fromSummary =
      this.allSummary?.total_amount ??
      this.allSummary?.total_remitted ??
      this.allSummary?.remitted_amount;
    if (fromSummary !== undefined && fromSummary !== null && !isNaN(Number(fromSummary))) {
      return Number(fromSummary);
    }
    return this.remittances.reduce((sum, r) => sum + (r.amount || 0), 0);
  }

  get shortRemittancesCount(): number {
    const fromSummary =
      this.allSummary?.short_count ??
      this.allSummary?.short_payments_count ??
      this.allSummary?.total_short;
    if (fromSummary !== undefined && fromSummary !== null && !isNaN(Number(fromSummary))) {
      return Number(fromSummary);
    }
    return this.remittances.filter(r => r.isShort).length;
  }

  get totalPendingAmount(): number {
    const fromSummary =
      this.pendingSummary?.total_amount ??
      this.pendingSummary?.total_cod_amount ??
      this.pendingSummary?.pending_amount;
    if (fromSummary !== undefined && fromSummary !== null && !isNaN(Number(fromSummary))) {
      return Number(fromSummary);
    }
    return this.pendingItems.reduce((sum, p) => sum + (p.codAmount || 0), 0);
  }

  get overduePendingCount(): number {
    const fromSummary =
      this.pendingSummary?.overdue_count ??
      this.pendingSummary?.total_overdue;
    if (fromSummary !== undefined && fromSummary !== null && !isNaN(Number(fromSummary))) {
      return Number(fromSummary);
    }
    return this.pendingItems.filter(p => p.isOverdue).length;
  }

  get hasAllSummaryTotal(): boolean {
    return (
      this.allSummary?.total_amount !== undefined ||
      this.allSummary?.total_remitted !== undefined ||
      this.allSummary?.remitted_amount !== undefined
    );
  }

  get hasPendingSummaryTotal(): boolean {
    return (
      this.pendingSummary?.total_amount !== undefined ||
      this.pendingSummary?.total_cod_amount !== undefined ||
      this.pendingSummary?.pending_amount !== undefined
    );
  }

  // ==========================================================
  // RESPONSE EXTRACTION & MAPPING
  // ==========================================================
  private extractListResponse(
    res: any,
    fallbackPage: number,
    fallbackPerPage: number
  ): { list: any[]; pagination: PaginationMeta; summary: any } {
    const data = res?.data;
    let list: any[] = [];

    if (Array.isArray(data?.items)) {
      list = data.items;
    } else if (Array.isArray(data?.remittances)) {
      list = data.remittances;
    } else if (Array.isArray(data?.pending)) {
      list = data.pending;
    } else if (Array.isArray(data?.data)) {
      list = data.data;
    } else if (Array.isArray(data)) {
      list = data;
    } else if (Array.isArray(res?.items)) {
      list = res.items;
    } else if (Array.isArray(res)) {
      list = res;
    }

    const pg = data?.pagination || data?.meta || res?.pagination || res?.meta || (Array.isArray(data?.data) ? data : null);
    const total = Number(pg?.total ?? list.length);
    const perPage = Number(pg?.per_page ?? fallbackPerPage);
    const currentPage = Number(pg?.current_page ?? fallbackPage);
    const lastPage = Math.max(1, Number(pg?.last_page ?? Math.ceil(total / Math.max(1, perPage))));

    const summary = data?.summary || data?.counts || res?.summary || res?.counts || null;

    return {
      list,
      pagination: { currentPage, perPage, total, lastPage },
      summary
    };
  }

  private mapRemittanceItem(item: any): CodRemittanceItem {
    const amount = Number(item?.amount ?? item?.remitted_amount ?? 0);
    const expectedRaw = item?.expected_amount ?? item?.cod_amount ?? item?.order_amount ?? null;
    const expectedAmount = expectedRaw !== null && expectedRaw !== undefined && expectedRaw !== '' ? Number(expectedRaw) : null;

    const shortRaw = item?.short_amount ?? item?.shortfall ?? item?.discrepancy_amount ?? item?.difference ?? null;
    let shortAmount = shortRaw !== null && shortRaw !== undefined && shortRaw !== '' ? Number(shortRaw) : null;
    if (shortAmount === null && expectedAmount !== null && !isNaN(expectedAmount)) {
      const diff = expectedAmount - amount;
      shortAmount = diff > 0 ? diff : 0;
    }

    const isShortFlag = item?.is_short ?? item?.short ?? item?.short_payment ?? item?.has_discrepancy;
    const isShort =
      isShortFlag === true ||
      isShortFlag === 1 ||
      isShortFlag === '1' ||
      isShortFlag === 'true' ||
      (isShortFlag === undefined && shortAmount !== null && shortAmount > 0);

    const rawOrders = Array.isArray(item?.orders)
      ? item.orders
      : Array.isArray(item?.items)
        ? item.items
        : Array.isArray(item?.allocations)
          ? item.allocations
          : Array.isArray(item?.order_items)
            ? item.order_items
            : [];

    const orders: CodRemittanceOrder[] = rawOrders.map((o: any) => ({
      orderId: o?.order_id ?? o?.id ?? null,
      orderNumber: o?.order_number || o?.order?.order_number || (o?.order_id ? `#${o.order_id}` : '—'),
      awb: o?.awb || o?.awb_number || o?.tracking_number || o?.order?.awb || '—',
      sellerName: o?.seller_name || o?.seller?.name || o?.business_name || '—',
      codAmount: this.toNullableNumber(o?.cod_amount ?? o?.expected_amount ?? o?.order_amount),
      remittedAmount: this.toNullableNumber(o?.remitted_amount ?? o?.amount),
      difference: this.toNullableNumber(o?.difference ?? o?.short_amount ?? o?.discrepancy_amount),
      status: o?.status || '',
      collectedAt: o?.cod_collected_at ?? null
    }));

    return {
      id: item?.id ?? item?.cod_remittance_id ?? item?.remittance_id ?? '',
      utr: item?.utr || item?.utr_number || item?.reference || item?.reference_number || '—',
      awb: item?.awb || item?.awb_number || item?.tracking_number || item?.order?.awb || '—',
      courierName: item?.courier_name || item?.courier || item?.carrier || item?.provider || '',
      orderNumber: item?.order_number || item?.order?.order_number || '',
      orderId: item?.order_id ?? item?.order?.id ?? null,
      remittedOn: item?.remitted_on || item?.remitted_at || null,
      amount: Number.isFinite(amount) ? amount : 0,
      expectedAmount: expectedAmount !== null && Number.isFinite(expectedAmount) ? expectedAmount : null,
      shortAmount: shortAmount !== null && Number.isFinite(shortAmount) ? shortAmount : null,
      isShort,
      status: (item?.status || (isShort ? 'short' : 'full')).toString(),
      ordersCount: this.toNullableNumber(item?.orders_count ?? (orders.length > 0 ? orders.length : null)),
      paymentMode: item?.payment_mode || item?.mode || '',
      bankAccount: item?.bank_account || item?.account_number || '',
      remarks: item?.remarks || item?.notes || item?.note || '',
      createdAt: item?.created_at || null,
      updatedAt: item?.updated_at || null,
      orders,
      attachments: Array.isArray(item?.attachments) ? item.attachments : [],
      raw: item
    };
  }

  private mapPendingItem(item: any): PendingCodRemittanceItem {
    const codAmount = Number(item?.cod_amount ?? item?.amount ?? item?.expected_amount ?? item?.final_amount ?? 0);
    const overdueRaw = item?.is_overdue ?? item?.overdue;
    const daysOverdue = this.toNullableNumber(item?.days_overdue ?? item?.overdue_days);
    const isOverdue =
      overdueRaw === true ||
      overdueRaw === 1 ||
      overdueRaw === '1' ||
      overdueRaw === 'true' ||
      (overdueRaw === undefined && daysOverdue !== null && daysOverdue > 0);

    return {
      id: item?.id ?? item?.order_id ?? item?.shipment_id ?? '',
      orderId: item?.order_id ?? item?.order?.id ?? item?.id ?? null,
      orderNumber: item?.order_number || item?.order?.order_number || (item?.order_id ? `#${item.order_id}` : '—'),
      awb: item?.awb || item?.awb_number || item?.tracking_number || '—',
      courierName: item?.courier_name || item?.courier || item?.carrier || item?.provider || '',
      sellerId: item?.seller_id ?? item?.seller?.id ?? null,
      sellerName: item?.seller_name || item?.seller?.name || '—',
      businessName: item?.business_name || item?.seller?.business_name || '',
      customerName: item?.customer_name || item?.customer?.name || '',
      codCollectedAt: item?.cod_collected_at || item?.collected_at || item?.delivered_at || null,
      expectedRemitAt: item?.expected_remit_at || item?.due_at || item?.due_date || null,
      codAmount: Number.isFinite(codAmount) ? codAmount : 0,
      isOverdue,
      daysPending: this.toNullableNumber(item?.days_pending ?? item?.age_days ?? item?.pending_days),
      daysOverdue,
      status: (item?.status || (isOverdue ? 'overdue' : 'pending')).toString(),
      raw: item
    };
  }

  private toNullableNumber(val: any): number | null {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  // ==========================================================
  // PAGINATION & FORMATTING HELPERS
  // ==========================================================
  getFrom(pg: PaginationMeta): number {
    if (pg.total === 0) return 0;
    return (pg.currentPage - 1) * pg.perPage + 1;
  }

  getTo(pg: PaginationMeta): number {
    return Math.min(pg.currentPage * pg.perPage, pg.total);
  }

  getPageNumbers(pg: PaginationMeta): (number | string)[] {
    const pages: (number | string)[] = [];
    const total = pg.lastPage;
    const current = pg.currentPage;

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      pages.push(1);
      if (current > 3) pages.push('...');
      const start = Math.max(2, current - 1);
      const end = Math.min(total - 1, current + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (current < total - 2) pages.push('...');
      pages.push(total);
    }
    return pages;
  }

  formatDate(dateStr?: string | null): string {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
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

  getExtraRawEntries(item: CodRemittanceItem): { key: string; value: string }[] {
    if (!item?.raw || typeof item.raw !== 'object') return [];
    const hiddenKeys = new Set([
      'id', 'cod_remittance_id', 'remittance_id',
      'utr', 'utr_number', 'reference', 'reference_number',
      'awb', 'awb_number', 'tracking_number',
      'courier_name', 'courier', 'carrier', 'provider',
      'order_number', 'order_id', 'order',
      'remitted_on', 'remitted_at',
      'amount', 'remitted_amount', 'expected_amount', 'cod_amount', 'order_amount',
      'short_amount', 'shortfall', 'discrepancy_amount', 'difference',
      'is_short', 'short', 'short_payment', 'has_discrepancy',
      'status', 'orders_count', 'orders', 'items', 'allocations', 'order_items',
      'payment_mode', 'mode', 'bank_account', 'account_number',
      'remarks', 'notes', 'note', 'attachments',
      'created_at', 'updated_at'
    ]);

    return Object.keys(item.raw)
      .filter(k => !hiddenKeys.has(k))
      .map(k => ({ key: k, value: item.raw[k] }))
      .filter(e => e.value !== null && e.value !== undefined && e.value !== '' && typeof e.value !== 'object')
      .map(e => ({
        key: e.key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        value: String(e.value)
      }));
  }
}
