import type { AppTab, FabricSeason } from '../types';
import type { ThobeStockMovementType } from './thobeInventoryStorage';

export interface DashboardTabViewState {
  activeFilter: 'all' | 'stage_1' | 'stage_2' | 'stage_3' | 'ready' | 'today' | 'urgent' | 'unpaid';
  searchQuery: string;
}

export interface OrdersTabViewState {
  searchTerm: string;
  productFilter: 'all' | 'thobe' | 'yalak' | 'suit' | 'shirt' | 'pants' | 'necktie';
  stageFilter: 'all' | 'active' | 'new' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';
  paymentFilter: 'all' | 'due_balance' | 'partial_deposit' | 'paid';
  overdueOnly: boolean;
  dueAttentionOnly: boolean;
  urgentOnly: boolean;
  showFiltersPanel: boolean;
  collapsedGroupIds: Record<string, boolean>;
}

export interface ClientsTabViewState {
  searchTerm: string;
  categoryFilter: string;
  segmentFilter: 'all' | 'active_orders' | 'has_due' | 'vip' | 'missing_measurements';
  sortBy: 'newest' | 'most_orders' | 'highest_spent' | 'highest_due' | 'name_asc';
}

export interface InventoryTabViewState {
  activeTab: 'fabrics' | 'movements';
  viewMode: 'cards' | 'racks' | 'table';
  searchTerm: string;
  filterLowOnly: boolean;
  statusFilter: 'all' | 'available' | 'low' | 'out';
  categoryFilter: string;
  colorFilter?: string;
  seasonFilter: 'all' | FabricSeason;
  locationFilter: string;
  supplierFilter: string;
  qtyMin?: string;
  qtyMax?: string;
  priceMin?: string;
  priceMax?: string;
  showAtelierFilters: boolean;
  movementTypeFilter: ThobeStockMovementType | 'all';
  sortBy:
    | 'quantity_desc'
    | 'quantity_asc'
    | 'value_desc'
    | 'price_desc'
    | 'price_asc'
    | 'orders_desc'
    | 'name'
    | 'recent';
}

interface WorkshopTabMemory {
  scrollPositions: Partial<Record<AppTab, number>>;
  dashboard?: DashboardTabViewState;
  orders?: OrdersTabViewState;
  clients?: ClientsTabViewState;
  inventory?: InventoryTabViewState;
}

const memoryByWorkshop = new Map<string, WorkshopTabMemory>();

function getScopeKey(workshopId?: string): string {
  return workshopId?.trim() || 'default';
}

function getOrCreateScope(workshopId?: string): WorkshopTabMemory {
  const key = getScopeKey(workshopId);
  let scope = memoryByWorkshop.get(key);
  if (!scope) {
    scope = { scrollPositions: {} };
    memoryByWorkshop.set(key, scope);
  }
  return scope;
}

export function getSavedTabScrollPosition(tab: AppTab, workshopId?: string): number {
  return getOrCreateScope(workshopId).scrollPositions[tab] ?? 0;
}

export function saveTabScrollPosition(tab: AppTab, scrollY: number, workshopId?: string): void {
  getOrCreateScope(workshopId).scrollPositions[tab] = Math.max(0, Math.round(scrollY));
}

export function getDashboardTabState(workshopId?: string): DashboardTabViewState | undefined {
  return getOrCreateScope(workshopId).dashboard;
}

export function setDashboardTabState(state: DashboardTabViewState, workshopId?: string): void {
  getOrCreateScope(workshopId).dashboard = state;
}

export function getOrdersTabState(workshopId?: string): OrdersTabViewState | undefined {
  return getOrCreateScope(workshopId).orders;
}

export function setOrdersTabState(state: OrdersTabViewState, workshopId?: string): void {
  getOrCreateScope(workshopId).orders = state;
}

export function applyOrdersQuickFilter(
  preset: Partial<
    Pick<
      OrdersTabViewState,
      | 'searchTerm'
      | 'stageFilter'
      | 'paymentFilter'
      | 'overdueOnly'
      | 'dueAttentionOnly'
      | 'urgentOnly'
      | 'showFiltersPanel'
    >
  >,
  workshopId?: string
): void {
  const scope = getOrCreateScope(workshopId);
  scope.orders = {
    searchTerm: preset.searchTerm ?? '',
    productFilter: 'all',
    stageFilter: preset.stageFilter ?? 'all',
    paymentFilter: preset.paymentFilter ?? 'all',
    overdueOnly: preset.overdueOnly ?? false,
    dueAttentionOnly: preset.dueAttentionOnly ?? false,
    urgentOnly: preset.urgentOnly ?? false,
    showFiltersPanel: preset.showFiltersPanel ?? false,
    collapsedGroupIds: {},
  };
}

export function getClientsTabState(workshopId?: string): ClientsTabViewState | undefined {
  return getOrCreateScope(workshopId).clients;
}

export function setClientsTabState(state: ClientsTabViewState, workshopId?: string): void {
  getOrCreateScope(workshopId).clients = state;
}

export function getInventoryTabState(workshopId?: string): InventoryTabViewState | undefined {
  return getOrCreateScope(workshopId).inventory;
}

export function setInventoryTabState(state: InventoryTabViewState, workshopId?: string): void {
  getOrCreateScope(workshopId).inventory = state;
}

export function applyInventoryLowStockFilter(workshopId?: string): void {
  const scope = getOrCreateScope(workshopId);
  const existing = scope.inventory;
  scope.inventory = {
    activeTab: 'fabrics',
    viewMode: existing?.viewMode === 'racks' ? 'racks' : 'cards',
    searchTerm: '',
    filterLowOnly: true,
    statusFilter: 'all',
    categoryFilter: 'all',
    colorFilter: 'all',
    seasonFilter: 'all',
    locationFilter: 'all',
    supplierFilter: 'all',
    qtyMin: '',
    qtyMax: '',
    priceMin: '',
    priceMax: '',
    showAtelierFilters: false,
    movementTypeFilter: existing?.movementTypeFilter ?? 'all',
    sortBy: 'quantity_asc',
  };
}

export function applyInventorySearchFilter(searchTerm: string, workshopId?: string): void {
  const scope = getOrCreateScope(workshopId);
  const existing = scope.inventory;
  scope.inventory = {
    activeTab: 'fabrics',
    viewMode: existing?.viewMode === 'racks' ? 'racks' : 'cards',
    searchTerm: searchTerm.trim(),
    filterLowOnly: false,
    statusFilter: 'all',
    categoryFilter: 'all',
    colorFilter: 'all',
    seasonFilter: 'all',
    locationFilter: 'all',
    supplierFilter: 'all',
    qtyMin: '',
    qtyMax: '',
    priceMin: '',
    priceMax: '',
    showAtelierFilters: false,
    movementTypeFilter: existing?.movementTypeFilter ?? 'all',
    sortBy: 'quantity_desc',
  };
}

export function clearWorkshopTabMemory(workshopId?: string): void {
  if (!workshopId) {
    memoryByWorkshop.clear();
  } else {
    memoryByWorkshop.delete(getScopeKey(workshopId));
  }
}
