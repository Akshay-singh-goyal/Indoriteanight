import {
  Dashboard as DashboardIcon,
  ShoppingBag as OrdersIcon,
  Kitchen as KdsIcon,
  RestaurantMenu as MenuIcon,
  Inventory2 as InventoryIcon,
  People as CustomersIcon,
  LocalShipping as DeliveryIcon,
  Badge as StaffIcon,
  Storefront as SuppliersIcon,
  LocalOffer as CouponsIcon,
  AccountBalanceWallet as FinanceIcon,
  Assessment as ReportsIcon,
  Hub as IntegrationsIcon,
  NotificationsActive as NotificationsIcon,
  Settings as SettingsIcon,
  NightsStay as NightOpsIcon,
  SupportAgent as MessageSquare,
  Schedule as StoreTimingsIcon,
} from '@mui/icons-material';

export const DRAWER_WIDTH = 264;

export const ORDER_SOURCES = ['Own Website', 'Zomato', 'Swiggy', 'Manual/POS Orders'];

export const ORDER_STATUSES = [
  'New',
  'Accepted',
  'Rejected',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Rider Assigned',
  'Rider Accepted',
  'Rider at Kitchen',
  'Out for Delivery',
  'Rider at Doorstep',
  'Delivered',
  'Cancelled',
  'Refunded',
];

export const ROLES = [
  'Super Admin',
  'Super-Admin',
  'Owner',
  'Manager',
  'Kitchen Manager',
  'Chef',
  'Delivery Staff',
  'Accountant',
];

export const ROLE_ALLOWED_TABS = {
  'Super Admin': 'ALL',
  'Super-Admin': 'ALL',
  Owner: 'ALL',
  Manager: [
    'dashboard',
    'orders',
    'kds',
    'menu',
    'inventory',
    'customers',
    'delivery',
    'coupons',
    'store_settings',
    'notifications',
  ],
  'Kitchen Manager': [
    'dashboard',
    'orders',
    'kds',
    'menu',
    'inventory',
    'night_ops',
    'store_settings',
    'notifications',
  ],
  Chef: ['kds', 'menu', 'inventory', 'notifications'],
  'Delivery Staff': ['orders', 'delivery', 'notifications'],
  Accountant: ['dashboard', 'finance', 'reports', 'suppliers', 'notifications'],
};

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon },
  { id: 'orders', label: 'Live Orders', icon: OrdersIcon },
  { id: 'kds', label: 'Kitchen Display', icon: KdsIcon },
  { id: 'menu', label: 'Menu Management', icon: MenuIcon },
  { id: 'inventory', label: 'Inventory & Recipes', icon: InventoryIcon },
  { id: 'night_ops', label: 'Night Operations', icon: NightOpsIcon },
  { id: 'store_settings', label: 'Admin Store Settings', icon: StoreTimingsIcon },
  { id: 'customers', label: 'Customers (CRM)', icon: CustomersIcon },
  { id: 'delivery', label: 'Delivery Management', icon: DeliveryIcon },
  { id: 'staff', label: 'Staff & RBAC', icon: StaffIcon },
  { id: 'suppliers', label: 'Suppliers', icon: SuppliersIcon },
  { id: 'coupons', label: 'Offers & Coupons', icon: CouponsIcon },
  { id: 'finance', label: 'Finance & Expenses', icon: FinanceIcon },
  { id: 'reports', label: 'Reports & Analytics', icon: ReportsIcon },
  { id: 'integrations', label: 'Platform Integrations', icon: IntegrationsIcon },
  { id: 'notifications', label: 'Notifications', icon: NotificationsIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'support', label: 'Support Chat', icon: MessageSquare },
];

export function normalizeRoleKey(role) {
  return String(role || '')
    .trim()
    .replace(/[-_]+/g, ' ')
    .toLowerCase();
}

export function isSuperAdminRole(role) {
  return normalizeRoleKey(role) === 'super admin';
}

export function canAccessTab(role, tabKey, userPermissions = []) {
  if (isSuperAdminRole(role)) return true;
  if (
    Array.isArray(userPermissions) &&
    (userPermissions.includes('*') || userPermissions.includes('all'))
  ) {
    return true;
  }
  const normalized = normalizeRoleKey(role);
  const matchedEntry = Object.entries(ROLE_ALLOWED_TABS).find(
    ([k]) => normalizeRoleKey(k) === normalized
  );
  const allowed = matchedEntry ? matchedEntry[1] : undefined;
  if (allowed === 'ALL' || allowed === null) return true;
  if (Array.isArray(allowed)) return allowed.includes(tabKey);
  return false;
}

export function isDeliveryRole(role) {
  const r = normalizeRoleKey(role);
  return r.includes('delivery') || r.includes('rider') || r.includes('driver');
}

export function getPartnerOnlineState(partner) {
  if (!partner) return { isOnline: false, label: 'Offline' };
  if (partner.isOnline === true || partner.isOnline === 'true') {
    return { isOnline: true, label: 'Online' };
  }
  if (partner.isOnline === false || partner.isOnline === 'false') {
    return { isOnline: false, label: 'Offline' };
  }
  const raw = String(partner.onlineStatus || partner.status || '').trim().toLowerCase();
  if (raw === 'online') return { isOnline: true, label: 'Online' };
  return { isOnline: false, label: 'Offline' };
}

export function isOrderCod(order) {
  const pm = String(order?.paymentMethod || '').trim().toUpperCase();
  return pm === 'COD' || pm === 'CASH' || pm === 'CASH ON DELIVERY';
}

export function isOrderPaymentVerified(order) {
  if (!order) return false;
  if (isOrderCod(order)) return true;
  const ps = String(order.paymentStatus || '').trim().toLowerCase();
  return ps === 'paid' || ps.startsWith('paid') || ps === 'verified';
}

export function isOrderAcceptedOrBeyond(order) {
  if (!order) return false;
  const st = String(order.status || '').trim().toLowerCase();
  if (!st) return false;
  return !['new', 'pending', 'placed', 'rejected', 'cancelled', 'refunded'].includes(st);
}

export function hasFoodPrepared(order) {
  if (!order) return false;
  if (
    ['Ready for Pickup', 'Out for Delivery', 'Rider at Doorstep', 'Delivered'].includes(
      order.status
    )
  ) {
    return true;
  }
  if (['PickedUp', 'ReachedCustomer', 'Delivered'].includes(order.deliveryStage)) {
    return true;
  }
  if (order.foodPrepared === true || order.kitchenStatus === 'Ready') return true;
  return (order.statusHistory || []).some((h) => h.status === 'Ready for Pickup');
}

export function hasKitchenStartedPrep(order) {
  if (!order) return false;
  if (hasFoodPrepared(order)) return true;
  if (order.status === 'Preparing') return true;
  return (order.statusHistory || []).some((h) => h.status === 'Preparing');
}

export function getOrderAssignedRiderName(order) {
  return order?.rider?.name || order?.delivery?.partnerName || '';
}

export function getOrderAssignedRiderPhone(order) {
  return order?.rider?.phone || order?.delivery?.partnerPhone || '';
}

export function getOrderAssignedRiderId(order) {
  return String(
    order?.assignedPartnerId || order?.rider?.partnerId || order?.delivery?.partnerId || ''
  );
}

export function getLastRejectionLog(order) {
  const logs = Array.isArray(order?.deliveryLogs) ? order.deliveryLogs : [];
  for (let i = logs.length - 1; i >= 0; i -= 1) {
    if (logs[i]?.stage === 'Rejected') {
      return logs[i];
    }
  }
  return null;
}

export function isOrderDeliveryRejected(order) {
  if (!order) return false;
  if (order.deliveryStage === 'Rejected') return true;
  const st = String(order.delivery?.status || order.delivery?.partnerResponse || '')
    .trim()
    .toLowerCase();
  return st === 'rejected' || st === 'declined' || order.delivery?.rejected === true;
}

export function matchesPartnerToIdentity(partner, { id, name, phone } = {}) {
  if (!partner) return false;
  const pId = String(partner._id || partner.id || '');
  const pPhone = String(partner.phone || '').replace(/\D/g, '').slice(-10);
  const pName = String(partner.name || '').trim().toLowerCase();

  const targetId = String(id || '');
  const targetPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  const targetName = String(name || '').trim().toLowerCase();

  if (pId && targetId && pId === targetId) return true;
  if (pPhone && targetPhone && pPhone === targetPhone) return true;
  if (pName && targetName && pName === targetName) return true;
  return false;
}