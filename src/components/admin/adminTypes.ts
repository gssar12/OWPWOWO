import { TailorShop } from '../../types';
import { WorkshopLiveStats, ShopSubscriptionDetails } from '../../utils/adminStorage';

export type AdminTab =
  | 'dashboard'
  | 'shops'
  | 'subscriptions'
  | 'finance'
  | 'features'
  | 'users'
  | 'admins'
  | 'orders'
  | 'inventory'
  | 'support'
  | 'monitoring'
  | 'analytics'
  | 'alerts'
  | 'logs'
  | 'global_settings'
  | 'settings';

export type AdminNavGroupId =
  | 'command'
  | 'workshops_ops'
  | 'billing_finance'
  | 'identity_access'
  | 'features_support'
  | 'system_governance';

export interface AdminRealOperationalMetrics {
  totalOrders: number;
  totalOrderRevenue: number;
  totalCollectedDeposits: number;
  totalRemainingBalances: number;
  urgentOrdersCount: number;
  inProgressOrdersCount: number;
  deliveredOrdersCount: number;
  totalClientsCount?: number;
  totalFabricsCount: number;
  lowStockFabricsCount?: number;
}

export interface TopWorkshopLeaderboardItem {
  shop: TailorShop;
  stats: WorkshopLiveStats;
  sub: ShopSubscriptionDetails;
}
