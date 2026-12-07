import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Button,
  Chip,
  Paper,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Switch,
  FormControlLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  Badge,
  LinearProgress,
  Tabs,
  Tab,
  Stack,
  Divider,
} from '@mui/material';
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
  Menu as MenuBurgerIcon,
  Refresh,
  Logout,
  Add,
  Delete,
  Edit,
  VolumeUp,
  VolumeOff,
  FileDownload,
  PictureAsPdf,
  OpenInNew,
  WarningAmber,
  CheckCircleOutline,
  SupportAgent as MessageSquare,
} from '@mui/icons-material';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { erpApi, socket, connectSocket, setToken, setStoredUser } from '../services/api';
import { playOrderAlertSound } from '../utils/soundAlert';
import ConfirmDialog from '../components/ConfirmDialog';
import { exportRowsToCsv, exportPrintablePdf } from '../utils/exportReports';
import AdminSupportChatPanel from './AdminSupportChatPanel';

const DRAWER_WIDTH = 264;

const ORDER_SOURCES = ['Own Website', 'Zomato', 'Swiggy', 'Manual/POS Orders'];
const ORDER_STATUSES = [
  'New',
  'Accepted',
  'Rejected',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Refunded',
];

const ROLES = [
  'Super Admin',
  'Super-Admin',
  'Owner',
  'Manager',
  'Kitchen Manager',
  'Chef',
  'Delivery Staff',
  'Accountant',
];

const ROLE_ALLOWED_TABS = {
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
    'notifications',
  ],
  'Kitchen Manager': [
    'dashboard',
    'orders',
    'kds',
    'menu',
    'inventory',
    'night_ops',
    'notifications',
  ],
  Chef: ['kds', 'menu', 'inventory', 'notifications'],
  'Delivery Staff': ['orders', 'delivery', 'notifications'],
  Accountant: ['dashboard', 'finance', 'reports', 'suppliers', 'notifications'],
};

function normalizeRoleKey(role) {
  return String(role || '')
    .trim()
    .replace(/[-_]+/g, ' ')
    .toLowerCase();
}

function isSuperAdminRole(role) {
  return normalizeRoleKey(role) === 'super admin';
}

function canAccessTab(role, tabKey, userPermissions = []) {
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

function isDeliveryRole(role) {
  const r = normalizeRoleKey(role);
  return r.includes('delivery') || r.includes('rider') || r.includes('driver');
}

function getPartnerOnlineState(partner) {
  if (!partner) return { isOnline: false, label: 'Offline' };
  if (
    partner.isOnline === true ||
    partner.online === true ||
    String(partner.availability || '').toLowerCase() === 'online' ||
    String(partner.status || '').toLowerCase() === 'online'
  ) {
    return { isOnline: true, label: 'Online' };
  }
  if (
    partner.isOnline === false ||
    partner.online === false ||
    String(partner.availability || '').toLowerCase() === 'offline' ||
    String(partner.status || '').toLowerCase() === 'offline'
  ) {
    return { isOnline: false, label: 'Offline' };
  }
  if (partner.isActive !== false) {
    return { isOnline: true, label: 'Online / Available' };
  }
  return { isOnline: false, label: 'Offline' };
}

function isOrderDeliveryRejected(order) {
  if (!order?.delivery) return false;
  const st = String(
    order.delivery.status ||
      order.delivery.partnerResponse ||
      order.delivery.assignmentStatus ||
      ''
  )
    .trim()
    .toLowerCase();
  return st === 'rejected' || st === 'declined' || order.delivery.rejected === true;
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon },
  { id: 'orders', label: 'Live Orders', icon: OrdersIcon },
  { id: 'kds', label: 'Kitchen Display', icon: KdsIcon },
  { id: 'menu', label: 'Menu Management', icon: MenuIcon },
  { id: 'inventory', label: 'Inventory & Recipes', icon: InventoryIcon },
  { id: 'night_ops', label: 'Night Operations', icon: NightOpsIcon },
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

export default function AdminDashboardPanel({ adminUser, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowTick, setNowTick] = useState(Date.now());

  // Date & Order Filters
  const [dateFilter, setDateFilter] = useState('today');
  const [customRange, setCustomRange] = useState({ startDate: '', endDate: '' });
  const [orderSourceFilter, setOrderSourceFilter] = useState('All');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPage, setOrderPage] = useState(1);

  // Core Database State
  const [dashboardData, setDashboardData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [liveDeliveryPartners, setLiveDeliveryPartners] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [financeData, setFinanceData] = useState(null);
  const [reportsData, setReportsData] = useState(null);
  const [integrations, setIntegrations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [settings, setSettings] = useState({
    businessName: 'Indori Night Tea',
    city: 'Indore',
    address: 'Indore, Madhya Pradesh',
    phone: '+91 98260 00000',
    operatingHoursText: '10:00 PM - 7:30 AM',
    isOpen: true,
    temporaryPause: false,
    freeDeliveryThreshold: 199,
    deliveryFee: 35,
    taxPercentage: 5,
    nightOps: {
      enabled: true,
      startTime: '20:00',
      endTime: '05:00',
      staffNotes: 'Night shift kitchen & delivery crew',
    },
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: 'info', message: '' });
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    message: '',
    onConfirm: null,
  });

  // Order detail & action modals
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [rejectModal, setRejectModal] = useState({ open: false, order: null, reason: '' });
  const [deliveryModal, setDeliveryModal] = useState({
    open: false,
    order: null,
    mode: 'Self Delivery',
    partnerId: '',
    partnerName: '',
    partnerPhone: '',
    deliveryCharge: 35,
    rejectionInfo: '',
  });
  const [autoReassignOnReject, setAutoReassignOnReject] = useState(true);
  const [rejectedRidersByOrder, setRejectedRidersByOrder] = useState({});

  // Product / Category modal & bulk price state
  const [productModal, setProductModal] = useState({
    open: false,
    editingId: null,
    name: '',
    image: '',
    description: '',
    category: 'Biryanis & Bowls',
    subcategory: 'Main',
    isVeg: true,
    price: '',
    originalPrice: '',
    prepTimeMins: 15,
    portionSize: '1 Bowl',
    sku: '',
    stockQty: 25,
    foodCost: '',
    mealSlots: ['Lunch', 'Dinner'],
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    startTime: '00:00',
    endTime: '23:59',
    isCombo: false,
    inStock: true,
    variantsText: 'Regular:0,Large:60',
    addOnsText: 'Extra Raita:25,Salan:30',
  });
  const [newCategoryName, setNewCategoryName] = useState('');
  const [bulkPricePct, setBulkPricePct] = useState(5);
  const [bulkCategory, setBulkCategory] = useState('All');

  // Inventory, Recipe, CRM, Staff, Supplier, Coupon, Expense forms
  const [invSubTab, setInvSubTab] = useState(0);
  const [ingredientForm, setIngredientForm] = useState({
    name: '',
    category: 'Vegetables',
    unit: 'g',
    currentStock: '',
    minStockThreshold: '',
    costPerUnit: '',
    expiryDate: '',
  });
  const [purchaseForm, setPurchaseForm] = useState({
    ingredientId: '',
    supplierId: '',
    quantity: '',
    totalCost: '',
    invoiceNo: '',
  });
  const [adjustForm, setAdjustForm] = useState({
    ingredientId: '',
    type: 'Wastage',
    quantity: '',
    reason: '',
  });
  const [recipeForm, setRecipeForm] = useState({
    productId: '',
    lines: [{ ingredientId: '', quantityPerServing: '' }],
  });

  const [customerForm, setCustomerForm] = useState({
    name: '',
    phone: '',
    email: '',
    area: '',
    notes: '',
  });
  const [employeeForm, setEmployeeForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Chef',
    shift: 'Evening',
    salaryMonthly: 18000,
    pin: '1122',
  });
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    category: 'Raw Materials',
    paymentTerms: 'Net 7',
  });
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'PERCENTAGE',
    discountValue: 20,
    minOrderValue: 199,
    maxDiscount: 100,
    firstOrderOnly: false,
    usageLimit: 100,
    expiryDate: '',
  });
  const [expenseForm, setExpenseForm] = useState({
    category: 'Packaging',
    title: '',
    amount: '',
    paymentMethod: 'UPI',
    notes: '',
  });

  const showToast = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  const effectiveRole = adminUser?.role || 'Super-Admin';
  const effectivePermissions = adminUser?.permissions || [];

  const visibleNavItems = useMemo(() => {
    return NAV_ITEMS.filter((item) => canAccessTab(effectiveRole, item.id, effectivePermissions));
  }, [effectiveRole, effectivePermissions]);

  const assignableRoles = useMemo(() => {
    const canAssignSuper = isSuperAdminRole(effectiveRole);
    return ROLES.filter((r) => (isSuperAdminRole(r) ? canAssignSuper : true));
  }, [effectiveRole]);

  // Combined list of Delivery Partners (from dedicated delivery partners endpoint + Delivery Staff in employees)
  const deliveryPartners = useMemo(() => {
    const map = new Map();

    (employees || [])
      .filter((emp) => isDeliveryRole(emp.role))
      .forEach((emp) => {
        const key = String(emp._id || emp.phone || emp.name);
        map.set(key, {
          ...emp,
          id: emp._id || key,
          name: emp.name || 'Delivery Rider',
          phone: emp.phone || '',
          shift: emp.shift || 'Night',
        });
      });

    (liveDeliveryPartners || []).forEach((p) => {
      const pid = String(p._id || p.id || p.partnerId || '');
      const cleanPhone = String(p.phone || '').replace(/\D/g, '');
      let existingKey = pid && map.has(pid) ? pid : '';
      if (!existingKey && cleanPhone) {
        for (const [k, v] of map.entries()) {
          if (String(v.phone || '').replace(/\D/g, '') === cleanPhone) {
            existingKey = k;
            break;
          }
        }
      }
      const key = existingKey || pid || p.phone || p.name;
      const prev = map.get(key) || {};
      map.set(key, {
        ...prev,
        ...p,
        id: p._id || p.id || p.partnerId || prev._id || key,
        name: p.name || prev.name || 'Delivery Rider',
        phone: p.phone || prev.phone || '',
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      const aOnline = getPartnerOnlineState(a).isOnline ? 1 : 0;
      const bOnline = getPartnerOnlineState(b).isOnline ? 1 : 0;
      return bOnline - aOnline;
    });
  }, [employees, liveDeliveryPartners]);

  const onlineDeliveryPartners = useMemo(
    () => deliveryPartners.filter((p) => getPartnerOnlineState(p).isOnline),
    [deliveryPartners]
  );

  // Refs for latest state inside socket listeners
  const deliveryPartnersRef = useRef(deliveryPartners);
  const rejectedRidersByOrderRef = useRef(rejectedRidersByOrder);
  const autoReassignOnRejectRef = useRef(autoReassignOnReject);
  const ordersRef = useRef(orders);
  const handledRejectionKeysRef = useRef(new Set());

  useEffect(() => {
    deliveryPartnersRef.current = deliveryPartners;
  }, [deliveryPartners]);

  useEffect(() => {
    rejectedRidersByOrderRef.current = rejectedRidersByOrder;
  }, [rejectedRidersByOrder]);

  useEffect(() => {
    autoReassignOnRejectRef.current = autoReassignOnReject;
  }, [autoReassignOnReject]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const fetchAllData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const rangeParams = {
          range: dateFilter,
          ...(dateFilter === 'custom'
            ? { startDate: customRange.startDate, endDate: customRange.endDate }
            : {}),
        };

        const [
          dashRes,
          ordersRes,
          menuRes,
          invRes,
          custRes,
          staffRes,
          deliveryPartnersRes,
          suppRes,
          coupRes,
          finRes,
          repRes,
          intRes,
          notifRes,
          setRes,
        ] = await Promise.all([
          erpApi?.getDashboard?.(rangeParams).catch(() => null),
          erpApi?.getOrders?.({ limit: 150 }).catch(() => null),
          erpApi?.getMenu?.({ includeUnavailable: true }).catch(() => null),
          erpApi?.getInventory?.().catch(() => null),
          erpApi?.getCustomers?.().catch(() => null),
          erpApi?.getStaff?.().catch(() => null),
          erpApi?.getDeliveryPartners?.().catch(() => null),
          erpApi?.getSuppliers?.().catch(() => null),
          erpApi?.getCoupons?.().catch(() => null),
          erpApi?.getFinance?.(rangeParams).catch(() => null),
          erpApi?.getReports?.(rangeParams).catch(() => null),
          erpApi?.getIntegrations?.().catch(() => null),
          erpApi?.getNotifications?.().catch(() => null),
          erpApi?.getStoreSettings?.().catch(() => null),
        ]);

        if (dashRes) setDashboardData(dashRes);
        if (ordersRes?.orders) setOrders(ordersRes.orders);
        if (menuRes) {
          setCategories(menuRes.categories || []);
          setProducts(menuRes.products || []);
        }
        if (invRes) {
          setIngredients(invRes.ingredients || []);
          setRecipes(invRes.recipes || []);
          setPurchases(invRes.purchases || []);
        }
        if (custRes?.customers) setCustomers(custRes.customers);
        if (staffRes) {
          setEmployees(staffRes.employees || []);
          setAttendance(staffRes.attendance || []);
          setActivityLogs(staffRes.activityLogs || []);
        }
        if (deliveryPartnersRes) {
          const list = Array.isArray(deliveryPartnersRes)
            ? deliveryPartnersRes
            : deliveryPartnersRes.partners || deliveryPartnersRes.riders || [];
          if (Array.isArray(list)) setLiveDeliveryPartners(list);
        }
        if (suppRes?.suppliers) setSuppliers(suppRes.suppliers);
        if (coupRes?.coupons) setCoupons(coupRes.coupons);
        if (finRes) setFinanceData(finRes);
        if (repRes) setReportsData(repRes);
        if (intRes?.integrations) setIntegrations(intRes.integrations);
        if (notifRes?.notifications) setNotifications(notifRes.notifications);
        if (setRes?.settings) {
          setSettings((prev) => ({
            ...prev,
            ...setRes.settings,
            nightOps: { ...(prev.nightOps || {}), ...(setRes.settings.nightOps || {}) },
          }));
        }
      } catch (err) {
        showToast('error', err?.message || 'Failed to sync ERP data.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [dateFilter, customRange, showToast]
  );

  useEffect(() => {
    fetchAllData(false);
  }, [fetchAllData]);

  const openDeliveryAssignModal = useCallback((ord, rejectionInfo = '') => {
    if (!ord) return;
    const prevRejected = [
      ...(rejectedRidersByOrderRef.current[ord._id] || []),
      ...(Array.isArray(ord.delivery?.rejectedPartners) ? ord.delivery.rejectedPartners : []),
      ...(isOrderDeliveryRejected(ord) && ord.delivery?.partnerName
        ? [
            {
              id: String(ord.delivery?.partnerId || ''),
              name: ord.delivery?.partnerName || '',
              phone: ord.delivery?.partnerPhone || '',
            },
          ]
        : []),
    ];

    const nextCandidate = deliveryPartnersRef.current.find((p) => {
      const online = getPartnerOnlineState(p).isOnline;
      const pKey = String(p.id || p._id || '');
      const alreadyRejected = prevRejected.some(
        (r) =>
          (r.id && pKey && r.id === pKey) ||
          (r.phone && p.phone && r.phone === p.phone) ||
          (r.name && p.name && r.name.toLowerCase() === p.name.toLowerCase())
      );
      return online && !alreadyRejected;
    });

    setDeliveryModal({
      open: true,
      order: ord,
      mode: ord.delivery?.mode || 'Self Delivery',
      partnerId: rejectionInfo
        ? nextCandidate?.id || ''
        : ord.delivery?.partnerId || nextCandidate?.id || '',
      partnerName: rejectionInfo
        ? nextCandidate?.name || ''
        : ord.delivery?.partnerName || nextCandidate?.name || '',
      partnerPhone: rejectionInfo
        ? nextCandidate?.phone || ''
        : ord.delivery?.partnerPhone || nextCandidate?.phone || '',
      deliveryCharge: ord.deliveryFee || 35,
      rejectionInfo,
    });
  }, []);

  const handleDeliveryRejectedFallback = useCallback(
    async (ord, rejectedPartnerName, rejectedPartnerPhone, rejectedPartnerId, reason) => {
      if (!ord?._id) return;

      const rejectionKey = `${ord._id}::${rejectedPartnerId || rejectedPartnerName || 'rider'}::${
        ord.delivery?.rejectedAt || ord.updatedAt || reason || ''
      }`;
      if (handledRejectionKeysRef.current.has(rejectionKey)) return;
      handledRejectionKeysRef.current.add(rejectionKey);

      const currentRejected = rejectedRidersByOrderRef.current[ord._id] || [];
      const updatedRejectedForOrder = [
        ...currentRejected,
        {
          id: rejectedPartnerId ? String(rejectedPartnerId) : '',
          name: rejectedPartnerName || ord.delivery?.partnerName || 'Previous Rider',
          phone: rejectedPartnerPhone || ord.delivery?.partnerPhone || '',
          reason: reason || 'Delivery partner rejected order',
        },
      ];

      setRejectedRidersByOrder((prev) => ({
        ...prev,
        [ord._id]: updatedRejectedForOrder,
      }));

      if (soundEnabled && typeof playOrderAlertSound === 'function') {
        playOrderAlertSound('warning');
      }

      const nextOnlinePartner = deliveryPartnersRef.current.find((p) => {
        const online = getPartnerOnlineState(p).isOnline;
        if (!online) return false;
        const pId = String(p.id || p._id || '');
        const pPhone = String(p.phone || '');
        const pName = String(p.name || '').toLowerCase();
        return !updatedRejectedForOrder.some(
          (rej) =>
            (rej.id && pId && rej.id === pId) ||
            (rej.phone && pPhone && rej.phone === pPhone) ||
            (rej.name && pName && rej.name.toLowerCase() === pName)
        );
      });

      const rejectSummary = `${rejectedPartnerName || 'Delivery partner'} ne Order ${
        ord.orderNumber
      } reject kar diya${reason ? ` (${reason})` : ''}.`;

      if (autoReassignOnRejectRef.current && nextOnlinePartner) {
        try {
          const payload = {
            mode: 'Self Delivery',
            partnerId: nextOnlinePartner.id || nextOnlinePartner._id,
            partnerName: nextOnlinePartner.name,
            partnerPhone: nextOnlinePartner.phone || '',
            deliveryCharge: Number(ord.deliveryFee) || 35,
            partnerStatus: 'Assigned',
            reassignedFrom: rejectedPartnerName || '',
          };
          await erpApi?.assignDelivery?.(ord._id, payload);
          setOrders((prev) =>
            prev.map((o) =>
              o._id === ord._id
                ? {
                    ...o,
                    delivery: {
                      ...(o.delivery || {}),
                      ...payload,
                      status: 'Assigned',
                      partnerResponse: 'Assigned',
                      rejected: false,
                    },
                  }
                : o
            )
          );
          showToast(
            'warning',
            `${rejectSummary} Dusra online partner "${nextOnlinePartner.name}" auto-assign kar diya gaya!`
          );
          await fetchAllData(true);
          return;
        } catch (err) {
          showToast('error', `Auto-reassign fail hua: ${err?.message || 'Manual assign karein'}`);
        }
      } else {
        showToast('error', `${rejectSummary} Kripya dusra delivery partner assign karein.`);
      }

      openDeliveryAssignModal(ord, rejectSummary);
    },
    [soundEnabled, fetchAllData, openDeliveryAssignModal, showToast]
  );

  useEffect(() => {
    if (!socket || !connectSocket) return;
    connectSocket();

    const onOrderCreated = (newOrder) => {
      if (!newOrder) return;
      setOrders((prev) => (prev.some((o) => o._id === newOrder._id) ? prev : [newOrder, ...prev]));
      if (soundEnabled && typeof playOrderAlertSound === 'function') {
        playOrderAlertSound('new_order');
      }
      showToast('info', `New order ${newOrder.orderNumber} from ${newOrder.source}!`);
      fetchAllData(true);
    };

    const onOrderUpdated = (updated) => {
      if (!updated) return;
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
      if (isOrderDeliveryRejected(updated)) {
        handleDeliveryRejectedFallback(
          updated,
          updated.delivery?.rejectedByName || updated.delivery?.partnerName,
          updated.delivery?.partnerPhone,
          updated.delivery?.partnerId,
          updated.delivery?.rejectionReason || updated.delivery?.reason
        );
      }
      fetchAllData(true);
    };

    const onDeliveryRejected = (payload) => {
      if (!payload) return;
      const targetOrder =
        payload.order ||
        ordersRef.current.find(
          (o) =>
            (payload.orderId && o._id === payload.orderId) ||
            (payload.orderNumber && o.orderNumber === payload.orderNumber)
        );
      if (targetOrder) {
        handleDeliveryRejectedFallback(
          targetOrder,
          payload.partnerName || targetOrder.delivery?.partnerName,
          payload.partnerPhone || targetOrder.delivery?.partnerPhone,
          payload.partnerId || targetOrder.delivery?.partnerId,
          payload.reason || payload.rejectionReason
        );
      }
    };

    const onDeliveryPartnersUpdate = (payload) => {
      const list = Array.isArray(payload) ? payload : payload?.partners || payload?.riders;
      if (Array.isArray(list)) {
        setLiveDeliveryPartners(list);
      }
    };

    const onPartnerStatusUpdate = (partnerUpdate) => {
      if (!partnerUpdate) return;
      const pid = String(partnerUpdate.partnerId || partnerUpdate._id || partnerUpdate.id || '');
      const cleanPhone = String(partnerUpdate.phone || '').replace(/\D/g, '');
      const isOnline =
        partnerUpdate.isOnline ??
        (String(partnerUpdate.status || '').toLowerCase() === 'online');

      if (pid || cleanPhone) {
        setEmployees((prev) =>
          prev.map((emp) => {
            const matchId = pid && String(emp._id) === pid;
            const matchPhone =
              cleanPhone && String(emp.phone || '').replace(/\D/g, '') === cleanPhone;
            return matchId || matchPhone
              ? { ...emp, isOnline, status: isOnline ? 'Online' : 'Offline' }
              : emp;
          })
        );
        setLiveDeliveryPartners((prev) => {
          const exists = prev.some(
            (p) =>
              (pid && String(p._id || p.id || p.partnerId) === pid) ||
              (cleanPhone && String(p.phone || '').replace(/\D/g, '') === cleanPhone)
          );
          if (exists) {
            return prev.map((p) => {
              const matchId = pid && String(p._id || p.id || p.partnerId) === pid;
              const matchPhone =
                cleanPhone && String(p.phone || '').replace(/\D/g, '') === cleanPhone;
              return matchId || matchPhone
                ? { ...p, ...partnerUpdate, isOnline, status: isOnline ? 'Online' : 'Offline' }
                : p;
            });
          }
          return [
            ...prev,
            {
              ...partnerUpdate,
              id: pid || cleanPhone,
              isOnline,
              status: isOnline ? 'Online' : 'Offline',
            },
          ];
        });
      }
    };

    const onNotificationNew = (notif) => {
      if (!notif) return;
      setNotifications((prev) => [notif, ...prev]);
      if ((notif.severity === 'warning' || notif.severity === 'error') && soundEnabled) {
        playOrderAlertSound?.('warning');
      }
    };

    const onStoreUpdated = (updatedSettings) => {
      if (updatedSettings) {
        setSettings((prev) => ({ ...prev, ...updatedSettings }));
      }
    };

    socket.on('order:created', onOrderCreated);
    socket.on('order:updated', onOrderUpdated);
    socket.on('delivery:rejected', onDeliveryRejected);
    socket.on('delivery:partners', onDeliveryPartnersUpdate);
    socket.on('delivery:partner_status', onPartnerStatusUpdate);
    socket.on('notification:new', onNotificationNew);
    socket.on('store:updated', onStoreUpdated);

    return () => {
      socket.off('order:created', onOrderCreated);
      socket.off('order:updated', onOrderUpdated);
      socket.off('delivery:rejected', onDeliveryRejected);
      socket.off('delivery:partners', onDeliveryPartnersUpdate);
      socket.off('delivery:partner_status', onPartnerStatusUpdate);
      socket.off('notification:new', onNotificationNew);
      socket.off('store:updated', onStoreUpdated);
    };
  }, [soundEnabled, fetchAllData, showToast, handleDeliveryRejectedFallback]);

  const handleVerifyOrderPayment = async (ord) => {
    if (!ord?._id) return;
    try {
      await erpApi?.confirmUpiPayment?.(ord._id, {
        status: 'Paid',
        paymentRef: ord.paymentMeta?.paymentRef || '',
        customerUpiId: ord.paymentMeta?.customerUpiId || '',
      });
      showToast('success', `Payment verified for ${ord.orderNumber}.`);
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Payment verification failed.');
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus, extra = {}) => {
    try {
      await erpApi?.updateOrderStatus?.(orderId, {
        status: nextStatus,
        updatedBy: adminUser?.name || effectiveRole,
        ...extra,
      });
      showToast('success', `Order moved to ${nextStatus}.`);
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Order update failed.');
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectModal.order) return;
    await handleOrderStatusChange(rejectModal.order._id, 'Rejected', {
      cancellationReason: rejectModal.reason.trim() || 'Kitchen capacity / item unavailable',
    });
    setRejectModal({ open: false, order: null, reason: '' });
  };

  const handleQuickAssignPartner = async (partner) => {
    if (!deliveryModal.order || !partner) return;
    const targetOrder = deliveryModal.order;
    const payload = {
      mode: 'Self Delivery',
      partnerId: partner.id || partner._id,
      partnerName: partner.name,
      partnerPhone: partner.phone || '',
      deliveryCharge: Number(deliveryModal.deliveryCharge) || 35,
      partnerStatus: 'Assigned',
    };
    try {
      await erpApi?.assignDelivery?.(targetOrder._id, payload);
      setOrders((prev) =>
        prev.map((o) =>
          o._id === targetOrder._id
            ? {
                ...o,
                delivery: {
                  ...(o.delivery || {}),
                  ...payload,
                  status: 'Assigned',
                  partnerResponse: 'Assigned',
                  rejected: false,
                },
              }
            : o
        )
      );
      showToast('success', `${partner.name} ko order ${targetOrder.orderNumber} assign ho gaya!`);
      setDeliveryModal({
        open: false,
        order: null,
        mode: 'Self Delivery',
        partnerId: '',
        partnerName: '',
        partnerPhone: '',
        deliveryCharge: 35,
        rejectionInfo: '',
      });
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Failed to assign delivery partner.');
    }
  };

  const handleAssignDelivery = async (e) => {
    e.preventDefault();
    if (!deliveryModal.order) return;
    const targetOrder = deliveryModal.order;
    const payload = {
      mode: deliveryModal.mode,
      partnerId: deliveryModal.partnerId || undefined,
      partnerName: deliveryModal.partnerName.trim() || 'Self Rider',
      partnerPhone: deliveryModal.partnerPhone.trim(),
      deliveryCharge: Number(deliveryModal.deliveryCharge) || 0,
      partnerStatus: 'Assigned',
    };
    try {
      await erpApi?.assignDelivery?.(targetOrder._id, payload);
      setOrders((prev) =>
        prev.map((o) =>
          o._id === targetOrder._id
            ? {
                ...o,
                delivery: {
                  ...(o.delivery || {}),
                  ...payload,
                  status: 'Assigned',
                  partnerResponse: 'Assigned',
                  rejected: false,
                },
              }
            : o
        )
      );
      showToast('success', 'Delivery assignment saved.');
      setDeliveryModal({
        open: false,
        order: null,
        mode: 'Self Delivery',
        partnerId: '',
        partnerName: '',
        partnerPhone: '',
        deliveryCharge: 35,
        rejectionInfo: '',
      });
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Failed to assign delivery.');
    }
  };

  const handleRefundOrder = async (order) => {
    try {
      await erpApi?.processRefund?.(order._id, {
        amount: order.totalAmount,
        reason: 'Customer / Kitchen refund adjustment',
      });
      showToast('success', `Refund recorded for ${order.orderNumber}.`);
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Refund failed.');
    }
  };

  const openProductModal = (prod = null) => {
    if (!prod) {
      setProductModal({
        open: true,
        editingId: null,
        name: '',
        image: '',
        description: '',
        category: categories[0]?.name || 'Biryanis & Bowls',
        subcategory: 'Main',
        isVeg: true,
        price: '',
        originalPrice: '',
        prepTimeMins: 15,
        portionSize: '1 Bowl',
        sku: '',
        stockQty: 25,
        foodCost: '',
        mealSlots: ['Lunch', 'Dinner'],
        availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        startTime: '00:00',
        endTime: '23:59',
        isCombo: false,
        inStock: true,
        variantsText: 'Regular:0,Large:60',
        addOnsText: 'Extra Raita:25,Salan:30',
      });
    } else {
      setProductModal({
        open: true,
        editingId: prod._id,
        name: prod.name || '',
        image: prod.image || '',
        description: prod.description || '',
        category: prod.category || 'Biryanis & Bowls',
        subcategory: prod.subcategory || 'Main',
        isVeg: prod.isVeg !== false,
        price: prod.price ?? '',
        originalPrice: prod.originalPrice ?? '',
        prepTimeMins: prod.prepTimeMins ?? 15,
        portionSize: prod.portionSize || '1 Bowl',
        sku: prod.sku || '',
        stockQty: prod.stockQty ?? 25,
        foodCost: prod.foodCost ?? 0,
        mealSlots: prod.mealSlots?.length ? prod.mealSlots : ['Lunch', 'Dinner'],
        availableDays: prod.availableDays?.length
          ? prod.availableDays
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        startTime: prod.startTime || '00:00',
        endTime: prod.endTime || '23:59',
        isCombo: Boolean(prod.isCombo),
        inStock: prod.inStock !== false,
        variantsText: (prod.variants || []).map((v) => `${v.name}:${v.priceDelta}`).join(','),
        addOnsText: (prod.addOns || []).map((a) => `${a.name}:${a.price}`).join(','),
      });
    }
  };

  const parseKeyValList = (txt, secondKey) =>
    String(txt || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((pair) => {
        const [k, v] = pair.split(':');
        return { name: (k || '').trim(), [secondKey]: Number(v) || 0 };
      })
      .filter((x) => x.name);

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const payload = {
      name: productModal.name.trim(),
      image: productModal.image.trim(),
      description: productModal.description.trim(),
      category: productModal.category,
      subcategory: productModal.subcategory.trim(),
      isVeg: productModal.isVeg,
      price: Number(productModal.price) || 0,
      originalPrice: Number(productModal.originalPrice) || Number(productModal.price) || 0,
      prepTimeMins: Number(productModal.prepTimeMins) || 15,
      portionSize: productModal.portionSize.trim(),
      sku: productModal.sku.trim(),
      stockQty: Number(productModal.stockQty) || 0,
      foodCost: Number(productModal.foodCost) || 0,
      mealSlots: productModal.mealSlots,
      availableDays: productModal.availableDays,
      startTime: productModal.startTime,
      endTime: productModal.endTime,
      isCombo: productModal.isCombo,
      inStock: productModal.inStock,
      variants: parseKeyValList(productModal.variantsText, 'priceDelta'),
      addOns: parseKeyValList(productModal.addOnsText, 'price'),
    };

    try {
      if (productModal.editingId) {
        await erpApi?.updateProduct?.(productModal.editingId, payload);
        showToast('success', 'Menu item updated.');
      } else {
        await erpApi?.createProduct?.(payload);
        showToast('success', 'New menu item added.');
      }
      setProductModal((p) => ({ ...p, open: false }));
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Failed to save menu item.');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings || savingSettings) return;
    setSavingSettings(true);
    try {
      const payload = {
        ...settings,
        taxPercentage: Number(settings.taxPercentage ?? 5),
        freeDeliveryThreshold: Number(settings.freeDeliveryThreshold ?? 199),
        deliveryFee: Number(settings.deliveryFee ?? 35),
      };
      const res = await erpApi?.updateStoreSettings?.(payload);
      if (res?.settings) {
        setSettings((prev) => ({ ...prev, ...res.settings }));
      }
      showToast('success', 'Kitchen settings saved to database.');
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Failed to save kitchen settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderSourceFilter !== 'All' && o.source !== orderSourceFilter) return false;
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        String(o.customerSnapshot?.name || '').toLowerCase().includes(q) ||
        String(o.customerSnapshot?.phone || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSourceFilter, orderStatusFilter, orderSearch]);

  const PAGE_SIZE = 10;
  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const paginatedOrders = filteredOrders.slice((orderPage - 1) * PAGE_SIZE, orderPage * PAGE_SIZE);

  const kdsData = useMemo(() => {
    const active = orders.filter(
      (o) => !['Delivered', 'Cancelled', 'Rejected', 'Refunded'].includes(o.status)
    );
    return {
      newOrders: active.filter((o) => ['New', 'Accepted', 'Confirmed'].includes(o.status)),
      preparing: active.filter((o) => o.status === 'Preparing'),
      ready: active.filter((o) => ['Ready for Pickup', 'Out for Delivery'].includes(o.status)),
    };
  }, [orders]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleLogout = () => {
    setToken?.('');
    setStoredUser?.(null);
    onLogout?.();
  };

  const kpis = dashboardData?.kpis || {
    todayRevenue: 0,
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === 'New').length,
    preparingOrders: orders.filter((o) => o.status === 'Preparing').length,
    completedOrders: orders.filter((o) => o.status === 'Delivered').length,
    cancelledOrders: orders.filter((o) => ['Cancelled', 'Rejected'].includes(o.status)).length,
    avgOrderValue: 0,
    estimatedNetProfit: 0,
    totalCustomers: customers.length,
    repeatCustomers: 0,
  };

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ffffff' }}>
      <Box
        sx={{
          p: 2.2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2,
            background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
          }}
        >
          CK
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={800} noWrap>
            {settings?.businessName || 'Indori Night Tea'}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap display="block">
            {adminUser?.name || 'Admin'} • {effectiveRole}
          </Typography>
        </Box>
      </Box>

      <List sx={{ flex: 1, overflowY: 'auto', px: 1.25, py: 1.5 }}>
        {visibleNavItems.map((item) => {
          const IconComp = item.icon;
          const selected = activeTab === item.id;
          const badgeVal =
            item.id === 'orders'
              ? orders.filter((o) => o.status === 'New').length || null
              : item.id === 'notifications'
              ? unreadNotificationsCount || null
              : item.id === 'delivery'
              ? orders.filter((o) => isOrderDeliveryRejected(o)).length || null
              : null;

          return (
            <ListItemButton
              key={item.id}
              selected={selected}
              onClick={() => {
                setActiveTab(item.id);
                setMobileOpen(false);
              }}
              sx={{
                borderRadius: 2.5,
                mb: 0.5,
                '&.Mui-selected': {
                  bgcolor: '#fef2f2',
                  color: '#dc2626',
                  fontWeight: 700,
                  '& .MuiListItemIcon-root': { color: '#dc2626' },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: '#6b7280' }}>
                {badgeVal ? (
                  <Badge badgeContent={badgeVal} color="error">
                    <IconComp fontSize="small" />
                  </Badge>
                ) : (
                  <IconComp fontSize="small" />
                )}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{ fontSize: 13.5, fontWeight: selected ? 700 : 500 }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box
        sx={{
          p: 1.5,
          borderTop: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <Button
          component={Link}
          to="/"
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<OpenInNew />}
        >
          Customer Storefront (/)
        </Button>
        <Button
          variant="text"
          color="error"
          size="small"
          startIcon={<Logout />}
          onClick={handleLogout}
        >
          Sign Out
        </Button>
      </Box>
    </Box>
  );

  const modalOrderRejectedList = useMemo(() => {
    if (!deliveryModal.order) return [];
    const fromState = rejectedRidersByOrder[deliveryModal.order._id] || [];
    const fromOrder = Array.isArray(deliveryModal.order.delivery?.rejectedPartners)
      ? deliveryModal.order.delivery.rejectedPartners
      : [];
    const currentRejected =
      isOrderDeliveryRejected(deliveryModal.order) && deliveryModal.order.delivery?.partnerName
        ? [
            {
              id: String(deliveryModal.order.delivery?.partnerId || ''),
              name: deliveryModal.order.delivery?.partnerName || '',
              phone: deliveryModal.order.delivery?.partnerPhone || '',
            },
          ]
        : [];
    return [...fromState, ...fromOrder, ...currentRejected];
  }, [deliveryModal.order, rejectedRidersByOrder]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f8f9fb' }}>
      {/* Top Bar */}
      <AppBar
        position="fixed"
        elevation={0}
        className="no-print"
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(8px)',
          color: '#111827',
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton
              color="inherit"
              edge="start"
              onClick={() => setMobileOpen(!mobileOpen)}
              sx={{ display: { md: 'none' } }}
            >
              <MenuBurgerIcon />
            </IconButton>
            <Typography variant="h6" fontWeight={800}>
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Dashboard'}
            </Typography>
            <Chip
              size="small"
              label={settings?.isOpen && !settings?.temporaryPause ? 'Kitchen Live' : 'Kitchen Paused/Closed'}
              color={settings?.isOpen && !settings?.temporaryPause ? 'success' : 'warning'}
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              variant="outlined"
              color={onlineDeliveryPartners.length > 0 ? 'success' : 'default'}
              label={`${onlineDeliveryPartners.length} Riders Online`}
              sx={{ fontWeight: 700 }}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton
              size="small"
              onClick={() => setSoundEnabled((s) => !s)}
              title={soundEnabled ? 'Sound alerts ON' : 'Sound alerts OFF'}
              color={soundEnabled ? 'secondary' : 'default'}
            >
              {soundEnabled ? <VolumeUp /> : <VolumeOff />}
            </IconButton>
            <IconButton size="small" onClick={() => fetchAllData(false)} title="Sync database">
              <Refresh />
            </IconButton>
          </Box>
        </Toolbar>
        {loading && <LinearProgress color="primary" sx={{ height: 2 }} />}
      </AppBar>

      {/* Sidebar Drawer */}
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }} className="no-print">
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, borderRight: '1px solid #e5e7eb' },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* Main Workspace */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          p: { xs: 2, md: 3 },
          pt: { xs: 9.5, md: 10.5 },
        }}
      >
        {/* Global Date Range Filter Bar for Analytics Tabs */}
        {['dashboard', 'finance', 'reports'].includes(activeTab) && (
          <Paper
            className="ck-card no-print"
            sx={{ p: 1.5, mb: 2.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}
          >
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {[
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: '7d', label: 'Last 7 Days' },
                { key: '30d', label: 'Last 30 Days' },
                { key: 'custom', label: 'Custom Range' },
              ].map((d) => (
                <Chip
                  key={d.key}
                  label={d.label}
                  clickable
                  color={dateFilter === d.key ? 'primary' : 'default'}
                  onClick={() => setDateFilter(d.key)}
                  sx={{ fontWeight: 600 }}
                />
              ))}
            </Box>

            {dateFilter === 'custom' && (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <TextField
                  type="date"
                  size="small"
                  label="Start Date"
                  InputLabelProps={{ shrink: true }}
                  value={customRange.startDate}
                  onChange={(e) => setCustomRange({ ...customRange, startDate: e.target.value })}
                />
                <TextField
                  type="date"
                  size="small"
                  label="End Date"
                  InputLabelProps={{ shrink: true }}
                  value={customRange.endDate}
                  onChange={(e) => setCustomRange({ ...customRange, endDate: e.target.value })}
                />
              </Box>
            )}
          </Paper>
        )}

        {/* ==================== 1. DASHBOARD ==================== */}
        {activeTab === 'dashboard' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' },
                gap: 2,
              }}
            >
              {[
                { label: "Today's Revenue", val: `₹${Number(kpis.todayRevenue || 0).toLocaleString('en-IN')}`, color: '#dc2626' },
                { label: 'Total Orders', val: kpis.totalOrders, color: '#111827' },
                { label: 'Pending Orders', val: kpis.pendingOrders, color: '#d97706' },
                { label: 'Preparing Orders', val: kpis.preparingOrders, color: '#ea580c' },
                { label: 'Completed Orders', val: kpis.completedOrders, color: '#16a34a' },
                { label: 'Cancelled Orders', val: kpis.cancelledOrders, color: '#dc2626' },
                { label: 'Avg Order Value', val: `₹${Math.round(kpis.avgOrderValue || 0)}`, color: '#111827' },
                { label: 'Est. Net Profit', val: `₹${Number(kpis.estimatedNetProfit || 0).toLocaleString('en-IN')}`, color: kpis.estimatedNetProfit >= 0 ? '#16a34a' : '#dc2626' },
                { label: 'Total Customers', val: kpis.totalCustomers, color: '#111827' },
                { label: 'Repeat Customers', val: kpis.repeatCustomers, color: '#ea580c' },
              ].map((card) => (
                <Paper key={card.label} className="ck-card" sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {card.label}
                  </Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ color: card.color, mt: 0.5 }}>
                    {card.val}
                  </Typography>
                </Paper>
              ))}
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' }, gap: 2.5 }}>
              <Paper className="ck-card" sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Revenue &amp; Hourly Sales Performance (₹)
                </Typography>
                <Box sx={{ height: 270 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dashboardData?.hourlyPerformance || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="hour" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip />
                      <Area type="monotone" dataKey="revenue" stroke="#dc2626" fill="#fecaca" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </Box>
              </Paper>

              <Paper className="ck-card" sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Orders Volume by Hour &amp; Peak Windows
                </Typography>
                <Box sx={{ height: 270 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboardData?.hourlyPerformance || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="hour" fontSize={12} />
                      <YAxis fontSize={12} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="orders" fill="#ea580c" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </Paper>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2.5 }}>
              <Paper className="ck-card" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Top-Selling Food Items
                </Typography>
                {(dashboardData?.topItems || []).length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No item sales in selected period.</Typography>
                ) : (
                  (dashboardData.topItems || []).map((t, i) => (
                    <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: '1px solid #f3f4f6' }}>
                      <Typography variant="body2" fontWeight={600}>{t.name}</Typography>
                      <Typography variant="body2" color="primary" fontWeight={700}>{t.qty} sold • ₹{t.revenue}</Typography>
                    </Box>
                  ))
                )}
              </Paper>

              <Paper className="ck-card" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Low-Stock Ingredient Alerts
                </Typography>
                {(dashboardData?.lowStockAlerts || []).length === 0 ? (
                  <Typography variant="body2" color="success.main">All tracked ingredients above minimum threshold.</Typography>
                ) : (
                  (dashboardData.lowStockAlerts || []).map((ing) => (
                    <Box key={ing._id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: '1px solid #f3f4f6' }}>
                      <Typography variant="body2" fontWeight={600}>{ing.name}</Typography>
                      <Typography variant="body2" color="error" fontWeight={700}>
                        {ing.currentStock} / min {ing.minStockThreshold} {ing.unit}
                      </Typography>
                    </Box>
                  ))
                )}
              </Paper>

              <Paper className="ck-card" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Kitchen SLA &amp; Recent Orders
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Avg Prep Time: <strong>{dashboardData?.kitchenPerformance?.avgPrepMins ?? 16} mins</strong> • On-Time SLA: <strong>{dashboardData?.kitchenPerformance?.onTimeRate ?? 94}%</strong>
                </Typography>
                {orders.slice(0, 4).map((o) => (
                  <Box key={o._id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.6, borderBottom: '1px solid #f3f4f6' }}>
                    <Typography variant="body2" fontWeight={600}>{o.orderNumber} ({o.source})</Typography>
                    <Chip size="small" label={o.status} variant="outlined" />
                  </Box>
                ))}
              </Paper>
            </Box>
          </Box>
        )}

        {/* ==================== 2. LIVE ORDERS ==================== */}
        {activeTab === 'orders' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Paper
              className="ck-card"
              sx={{
                p: 2,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1.5,
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                <FormControl size="small" sx={{ minWidth: 165 }}>
                  <InputLabel>Source</InputLabel>
                  <Select
                    label="Source"
                    value={orderSourceFilter}
                    onChange={(e) => {
                      setOrderSourceFilter(e.target.value);
                      setOrderPage(1);
                    }}
                  >
                    <MenuItem value="All">All Sources</MenuItem>
                    {ORDER_SOURCES.map((s) => (
                      <MenuItem key={s} value={s}>
                        {s}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl size="small" sx={{ minWidth: 165 }}>
                  <InputLabel>Status</InputLabel>
                  <Select
                    label="Status"
                    value={orderStatusFilter}
                    onChange={(e) => {
                      setOrderStatusFilter(e.target.value);
                      setOrderPage(1);
                    }}
                  >
                    <MenuItem value="All">All Statuses</MenuItem>
                    {ORDER_STATUSES.map((st) => (
                      <MenuItem key={st} value={st}>
                        {st}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              <TextField
                size="small"
                placeholder="Search Order ID, Customer, Phone..."
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                sx={{ minWidth: 250 }}
              />
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Order ID</TableCell>
                    <TableCell>Source</TableCell>
                    <TableCell>Customer</TableCell>
                    <TableCell>Items</TableCell>
                    <TableCell>Amount &amp; Payment Check</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedOrders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                        No orders match the active filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedOrders.map((ord) => {
                      const isCod = ['COD', 'Cash'].includes(String(ord.paymentMethod || '').trim());
                      const isPaymentVerified = isCod || ord.paymentStatus === 'Paid';
                      const tipVal = Number(ord.tipAmount ?? ord.delivery?.tipAmount ?? 0) || 0;
                      const riderRejected = isOrderDeliveryRejected(ord);
                      const canAssignRider =
                        ['Accepted', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery'].includes(
                          ord.status
                        ) || riderRejected;

                      return (
                        <TableRow key={ord._id} hover>
                          <TableCell sx={{ fontWeight: 700 }}>{ord.orderNumber}</TableCell>
                          <TableCell>
                            <Chip size="small" label={ord.source} variant="outlined" />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600}>
                              {ord.customerSnapshot?.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {ord.customerSnapshot?.phone}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            {(ord.items || []).map((i, idx) => (
                              <Typography key={idx} variant="caption" display="block">
                                {i.qty}× {i.name} {i.variant ? `(${i.variant})` : ''}
                              </Typography>
                            ))}
                            {ord.cookingInstructions && (
                              <Typography variant="caption" color="warning.main" display="block">
                                Note: {ord.cookingInstructions}
                              </Typography>
                            )}
                          </TableCell>

                          {/* Amount, Tip & Payment Verification Details */}
                          <TableCell>
                            <Typography variant="body2" fontWeight={700}>
                              ₹{ord.totalAmount}
                              {tipVal > 0 && (
                                <Typography
                                  component="span"
                                  variant="caption"
                                  color="warning.dark"
                                  fontWeight={700}
                                  sx={{ ml: 0.75 }}
                                >
                                  (Tip ₹{tipVal})
                                </Typography>
                              )}
                            </Typography>

                            <Box sx={{ mt: 0.4, display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                              <Typography variant="caption" color="text.secondary">
                                {ord.paymentMethod} •
                              </Typography>
                              <Chip
                                size="small"
                                label={ord.paymentStatus || 'Pending'}
                                color={
                                  ord.paymentStatus === 'Paid'
                                    ? 'success'
                                    : ord.paymentStatus === 'Failed'
                                    ? 'error'
                                    : 'warning'
                                }
                                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                              />
                            </Box>

                            {(ord.paymentMeta?.paymentRef || ord.paymentMeta?.customerUpiId) && (
                              <Typography variant="caption" color="primary.main" display="block" sx={{ mt: 0.35, fontWeight: 600 }}>
                                {ord.paymentMeta?.paymentRef ? `UTR: ${ord.paymentMeta.paymentRef}` : ''}
                                {ord.paymentMeta?.paymentRef && ord.paymentMeta?.customerUpiId ? ' • ' : ''}
                                {ord.paymentMeta?.customerUpiId ? `UPI: ${ord.paymentMeta.customerUpiId}` : ''}
                              </Typography>
                            )}

                            {ord.refundStatus && ord.refundStatus !== 'None' && (
                              <Typography variant="caption" color="error.main" display="block">
                                Refund: {ord.refundStatus}
                              </Typography>
                            )}
                          </TableCell>

                          <TableCell>
                            <Chip
                              size="small"
                              label={ord.status}
                              color={
                                ord.status === 'Delivered'
                                  ? 'success'
                                  : ['Cancelled', 'Rejected', 'Refunded'].includes(ord.status)
                                  ? 'error'
                                  : 'warning'
                              }
                            />
                            {riderRejected && (
                              <Chip
                                size="small"
                                color="error"
                                label="Rider Rejected"
                                sx={{ mt: 0.5, display: 'flex', width: 'fit-content', fontWeight: 700 }}
                              />
                            )}
                            {ord.delivery?.partnerName && !riderRejected && (
                              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.4 }}>
                                Rider: {ord.delivery.partnerName}
                              </Typography>
                            )}
                            {ord.cancellationReason && (
                              <Typography variant="caption" color="error.main" display="block" sx={{ mt: 0.4 }}>
                                Reason: {ord.cancellationReason}
                              </Typography>
                            )}
                          </TableCell>

                          <TableCell align="right">
                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.75, flexWrap: 'wrap' }}>
                              <Button size="small" variant="outlined" onClick={() => setSelectedOrder(ord)}>
                                Details
                              </Button>

                              {/* Step 1: Verify UPI/Online Payment BEFORE Accepting Order */}
                              {ord.status === 'New' && !isCod && ord.paymentStatus !== 'Paid' && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="info"
                                  onClick={() => handleVerifyOrderPayment(ord)}
                                  sx={{ fontWeight: 700 }}
                                >
                                  Verify Payment
                                </Button>
                              )}

                              {/* Step 2: Accept (enabled once COD or Payment Verified) or Reject with Reason */}
                              {ord.status === 'New' && (
                                <>
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    disabled={!isPaymentVerified}
                                    title={!isPaymentVerified ? 'Verify UPI payment first before accepting' : 'Accept Order'}
                                    onClick={() => handleOrderStatusChange(ord._id, 'Accepted')}
                                  >
                                    Accept
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    onClick={() =>
                                      setRejectModal({
                                        open: true,
                                        order: ord,
                                        reason: !isPaymentVerified
                                          ? 'Payment not received / could not be verified.'
                                          : '',
                                      })
                                    }
                                  >
                                    Reject
                                  </Button>
                                </>
                              )}

                              {['Accepted', 'Confirmed'].includes(ord.status) && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="secondary"
                                  onClick={() => handleOrderStatusChange(ord._id, 'Preparing')}
                                >
                                  Prep
                                </Button>
                              )}
                              {ord.status === 'Preparing' && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  onClick={() => handleOrderStatusChange(ord._id, 'Ready for Pickup')}
                                >
                                  Ready
                                </Button>
                              )}
                              {canAssignRider &&
                                !['Delivered', 'Cancelled', 'Rejected', 'Refunded'].includes(ord.status) && (
                                  <Button
                                    size="small"
                                    variant={riderRejected ? 'contained' : 'outlined'}
                                    color={riderRejected ? 'error' : 'primary'}
                                    onClick={() =>
                                      openDeliveryAssignModal(
                                        ord,
                                        riderRejected
                                          ? `Previous rider (${ord.delivery?.partnerName || 'Rider'}) ne order reject kiya. Dusra online partner chunein.`
                                          : ''
                                      )
                                    }
                                  >
                                    {riderRejected
                                      ? 'Assign Another Rider'
                                      : ord.delivery?.partnerName
                                      ? 'Change Rider'
                                      : 'Assign Rider'}
                                  </Button>
                                )}
                              {ord.status === 'Ready for Pickup' && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  onClick={() => handleOrderStatusChange(ord._id, 'Out for Delivery')}
                                >
                                  Dispatch
                                </Button>
                              )}
                              {ord.status === 'Out for Delivery' && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="success"
                                  onClick={() => handleOrderStatusChange(ord._id, 'Delivered')}
                                >
                                  Mark Delivered
                                </Button>
                              )}
                              {['Cancelled', 'Rejected'].includes(ord.status) &&
                                ord.refundStatus !== 'Processed' &&
                                ord.paymentStatus === 'Paid' && (
                                  <Button size="small" color="warning" onClick={() => handleRefundOrder(ord)}>
                                    Refund
                                  </Button>
                                )}
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                Showing {paginatedOrders.length} of {filteredOrders.length} orders (Page {orderPage} of {totalOrderPages})
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button size="small" disabled={orderPage <= 1} onClick={() => setOrderPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button size="small" disabled={orderPage >= totalOrderPages} onClick={() => setOrderPage((p) => p + 1)}>
                  Next
                </Button>
              </Box>
            </Box>
          </Box>
        )}

        {/* ==================== 3. KITCHEN DISPLAY SYSTEM (KDS) ==================== */}
        {activeTab === 'kds' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2.5 }}>
            {[
              { title: 'New Orders', items: kdsData.newOrders, nextAction: 'Start Preparing', nextStatus: 'Preparing', color: 'primary' },
              { title: 'Preparing', items: kdsData.preparing, nextAction: 'Mark Ready', nextStatus: 'Ready for Pickup', color: 'secondary' },
              { title: 'Ready', items: kdsData.ready, nextAction: 'Mark Delivered', nextStatus: 'Delivered', color: 'success' },
            ].map((col) => (
              <Paper key={col.title} className="ck-card" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1, borderBottom: '1px solid #e5e7eb' }}>
                  <Typography variant="subtitle1" fontWeight={800}>{col.title}</Typography>
                  <Chip size="small" label={col.items.length} color={col.color} />
                </Box>

                {col.items.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
                    No kitchen tickets in this column.
                  </Typography>
                ) : (
                  col.items.map((ticket) => {
                    const elapsedMins = Math.max(0, Math.floor((nowTick - new Date(ticket.createdAt || nowTick).getTime()) / 60000));
                    const targetMins = ticket.estimatedPrepMins || 15;
                    const isDelayed = elapsedMins > targetMins && ticket.status !== 'Ready for Pickup';

                    return (
                      <Paper
                        key={ticket._id}
                        variant="outlined"
                        className={isDelayed ? 'ck-delayed-pulse' : ''}
                        sx={{ p: 2, borderRadius: 2.5 }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Typography variant="subtitle2" fontWeight={800}>
                            {ticket.orderNumber} • {ticket.source}
                          </Typography>
                          <Chip
                            size="small"
                            icon={isDelayed ? <WarningAmber fontSize="small" /> : undefined}
                            label={`${elapsedMins}m / ${targetMins}m`}
                            color={isDelayed ? 'error' : 'default'}
                          />
                        </Box>

                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                          Received: {ticket.createdAt ? new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}
                          {ticket.priority === 'High' ? ' • HIGH PRIORITY' : ''}
                        </Typography>

                        {(ticket.items || []).map((item, idx) => (
                          <Box key={idx} sx={{ py: 0.4, borderTop: '1px dashed #e5e7eb' }}>
                            <Typography variant="body2" fontWeight={700}>
                              {item.qty}× {item.name}
                            </Typography>
                            {(item.variant || item.addOns?.length > 0 || item.note) && (
                              <Typography variant="caption" color="text.secondary">
                                {[item.variant, ...(item.addOns || []).map((a) => a.name), item.note].filter(Boolean).join(' • ')}
                              </Typography>
                            )}
                          </Box>
                        ))}

                        {ticket.cookingInstructions && (
                          <Alert severity="warning" sx={{ mt: 1, py: 0.25, fontSize: 12 }}>
                            {ticket.cookingInstructions}
                          </Alert>
                        )}

                        <Button
                          fullWidth
                          size="small"
                          variant="contained"
                          color={col.color}
                          sx={{ mt: 1.5 }}
                          onClick={() => handleOrderStatusChange(ticket._id, col.nextStatus)}
                        >
                          {col.nextAction}
                        </Button>
                      </Paper>
                    );
                  })
                )}
              </Paper>
            ))}
          </Box>
        )}

        {/* ==================== 4. MENU MANAGEMENT ==================== */}
        {activeTab === 'menu' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Paper className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                <Button variant="contained" color="primary" startIcon={<Add />} onClick={() => openProductModal(null)}>
                  Add Food Item
                </Button>
                <TextField
                  size="small"
                  placeholder="New Category Name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                />
                <Button
                  variant="outlined"
                  onClick={async () => {
                    if (!newCategoryName.trim()) return;
                    await erpApi.createCategory({ name: newCategoryName.trim() });
                    setNewCategoryName('');
                    showToast('success', 'Category added.');
                    fetchAllData(true);
                  }}
                >
                  + Category
                </Button>
              </Box>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                <FormControl size="small" sx={{ minWidth: 130 }}>
                  <InputLabel>Bulk Scope</InputLabel>
                  <Select label="Bulk Scope" value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)}>
                    <MenuItem value="All">All Items</MenuItem>
                    {categories.map((c) => <MenuItem key={c._id} value={c.name}>{c.name}</MenuItem>)}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  type="number"
                  label="Price %"
                  sx={{ width: 95 }}
                  value={bulkPricePct}
                  onChange={(e) => setBulkPricePct(e.target.value)}
                />
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  onClick={async () => {
                    await erpApi.bulkUpdatePrices({ category: bulkCategory, percentChange: Number(bulkPricePct) });
                    showToast('success', `Updated prices by ${bulkPricePct}%.`);
                    fetchAllData(true);
                  }}
                >
                  Bulk Price
                </Button>
              </Box>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Dish &amp; SKU</TableCell>
                    <TableCell>Category &amp; Slots</TableCell>
                    <TableCell>Pricing &amp; Margin</TableCell>
                    <TableCell>Prep &amp; Stock</TableCell>
                    <TableCell>Availability</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {products.map((p) => {
                    const price = Number(p.price || 0);
                    const cost = Number(p.foodCost || 0);
                    const marginPct = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
                    return (
                      <TableRow key={p._id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {p.name} {p.isCombo ? '(Combo)' : ''}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.isVeg !== false ? 'Veg' : 'Non-Veg'} • SKU: {p.sku || '—'} • {p.portionSize}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{p.category}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {(p.mealSlots || []).join(', ')} ({p.startTime}–{p.endTime})
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>₹{price}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Cost ₹{cost} • Margin {marginPct}%
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{p.prepTimeMins}m • Qty: {p.stockQty}</Typography>
                        </TableCell>
                        <TableCell>
                          <Switch
                            size="small"
                            checked={p.inStock !== false}
                            onChange={async () => {
                              await erpApi.updateProduct(p._id, { inStock: p.inStock === false });
                              fetchAllData(true);
                            }}
                          />
                          <Typography variant="caption" sx={{ ml: 0.5 }}>
                            {p.inStock !== false ? 'In Stock' : 'Out'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <IconButton size="small" onClick={() => openProductModal(p)}><Edit fontSize="small" /></IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: 'Delete Food Item?',
                                message: `Remove "${p.name}" from menu?`,
                                onConfirm: async () => {
                                  await erpApi.deleteProduct(p._id);
                                  setConfirmState((s) => ({ ...s, open: false }));
                                  fetchAllData(true);
                                },
                              })
                            }
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 5. INVENTORY & RECIPES ==================== */}
        {activeTab === 'inventory' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Paper className="ck-card" sx={{ px: 2 }}>
              <Tabs value={invSubTab} onChange={(_, v) => setInvSubTab(v)}>
                <Tab label="Ingredients & Stock" />
                <Tab label="Recipes (Auto Stock Deduction)" />
                <Tab label="Purchase History" />
              </Tabs>
            </Paper>

            {invSubTab === 0 && (
              <>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
                  <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await erpApi.createIngredient({
                        ...ingredientForm,
                        currentStock: Number(ingredientForm.currentStock) || 0,
                        minStockThreshold: Number(ingredientForm.minStockThreshold) || 0,
                        costPerUnit: Number(ingredientForm.costPerUnit) || 0,
                      });
                      setIngredientForm({ name: '', category: 'Vegetables', unit: 'g', currentStock: '', minStockThreshold: '', costPerUnit: '', expiryDate: '' });
                      showToast('success', 'Ingredient added.');
                      fetchAllData(true);
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight={700}>Add Raw Ingredient</Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                      <TextField size="small" required label="Name (Rice, Milk...)" value={ingredientForm.name} onChange={(e) => setIngredientForm({ ...ingredientForm, name: e.target.value })} />
                      <TextField size="small" label="Category" value={ingredientForm.category} onChange={(e) => setIngredientForm({ ...ingredientForm, category: e.target.value })} />
                      <TextField size="small" label="Unit (g, ml, pcs)" value={ingredientForm.unit} onChange={(e) => setIngredientForm({ ...ingredientForm, unit: e.target.value })} />
                      <TextField size="small" type="number" label="Opening Stock" value={ingredientForm.currentStock} onChange={(e) => setIngredientForm({ ...ingredientForm, currentStock: e.target.value })} />
                      <TextField size="small" type="number" label="Min Alert Level" value={ingredientForm.minStockThreshold} onChange={(e) => setIngredientForm({ ...ingredientForm, minStockThreshold: e.target.value })} />
                      <TextField size="small" type="number" step="0.01" label="Cost / Unit (₹)" value={ingredientForm.costPerUnit} onChange={(e) => setIngredientForm({ ...ingredientForm, costPerUnit: e.target.value })} />
                    </Box>
                    <Button type="submit" variant="contained" size="small" startIcon={<Add />}>Save Ingredient</Button>
                  </Paper>

                  <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await erpApi.purchaseStock({
                        ...purchaseForm,
                        quantity: Number(purchaseForm.quantity),
                        totalCost: Number(purchaseForm.totalCost),
                      });
                      setPurchaseForm({ ingredientId: '', supplierId: '', quantity: '', totalCost: '', invoiceNo: '' });
                      showToast('success', 'Stock purchased & inventory updated.');
                      fetchAllData(true);
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight={700}>Purchase Stock from Supplier</Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                      <FormControl size="small" required>
                        <InputLabel>Ingredient</InputLabel>
                        <Select label="Ingredient" value={purchaseForm.ingredientId} onChange={(e) => setPurchaseForm({ ...purchaseForm, ingredientId: e.target.value })}>
                          {ingredients.map((i) => <MenuItem key={i._id} value={i._id}>{i.name} ({i.unit})</MenuItem>)}
                        </Select>
                      </FormControl>
                      <FormControl size="small">
                        <InputLabel>Supplier</InputLabel>
                        <Select label="Supplier" value={purchaseForm.supplierId} onChange={(e) => setPurchaseForm({ ...purchaseForm, supplierId: e.target.value })}>
                          <MenuItem value="">Direct Market</MenuItem>
                          {suppliers.map((s) => <MenuItem key={s._id} value={s._id}>{s.name}</MenuItem>)}
                        </Select>
                      </FormControl>
                      <TextField size="small" required type="number" label="Quantity Added" value={purchaseForm.quantity} onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })} />
                      <TextField size="small" required type="number" label="Total Bill (₹)" value={purchaseForm.totalCost} onChange={(e) => setPurchaseForm({ ...purchaseForm, totalCost: e.target.value })} />
                    </Box>
                    <Button type="submit" variant="contained" color="secondary" size="small">Record Stock Purchase</Button>
                  </Paper>
                </Box>

                <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await erpApi.adjustStock({
                      ...adjustForm,
                      quantity: Number(adjustForm.quantity),
                    });
                    setAdjustForm({ ingredientId: '', type: 'Wastage', quantity: '', reason: '' });
                    showToast('success', 'Stock adjustment / wastage recorded.');
                    fetchAllData(true);
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mr: 1 }}>Wastage / Adjustment:</Typography>
                  <FormControl size="small" sx={{ minWidth: 160 }}>
                    <InputLabel>Ingredient</InputLabel>
                    <Select required label="Ingredient" value={adjustForm.ingredientId} onChange={(e) => setAdjustForm({ ...adjustForm, ingredientId: e.target.value })}>
                      {ingredients.map((i) => <MenuItem key={i._id} value={i._id}>{i.name}</MenuItem>)}
                    </Select>
                  </FormControl>
                  <Select size="small" value={adjustForm.type} onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}>
                    <MenuItem value="Wastage">Wastage (-)</MenuItem>
                    <MenuItem value="Adjustment">Manual Adj (-)</MenuItem>
                  </Select>
                  <TextField size="small" required type="number" label="Qty" sx={{ width: 100 }} value={adjustForm.quantity} onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })} />
                  <TextField size="small" label="Reason" sx={{ minWidth: 180 }} value={adjustForm.reason} onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })} />
                  <Button type="submit" size="small" variant="outlined" color="error">Apply</Button>
                </Paper>

                <TableContainer component={Paper} className="ck-card">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Ingredient</TableCell>
                        <TableCell>Category</TableCell>
                        <TableCell>Current Stock</TableCell>
                        <TableCell>Min Alert</TableCell>
                        <TableCell>Wastage</TableCell>
                        <TableCell>Valuation</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {ingredients.map((ing) => {
                        const low = Number(ing.currentStock) <= Number(ing.minStockThreshold);
                        return (
                          <TableRow key={ing._id} hover>
                            <TableCell sx={{ fontWeight: 700 }}>{ing.name}</TableCell>
                            <TableCell>{ing.category}</TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={700} color={low ? 'error.main' : 'success.main'}>
                                {ing.currentStock} {ing.unit}
                              </Typography>
                            </TableCell>
                            <TableCell>{ing.minStockThreshold} {ing.unit}</TableCell>
                            <TableCell>{ing.wastageQty || 0} {ing.unit}</TableCell>
                            <TableCell>₹{Math.round(Number(ing.currentStock || 0) * Number(ing.costPerUnit || 0))}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            )}

            {invSubTab === 1 && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1.2fr' }, gap: 2 }}>
                <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await erpApi.saveRecipe({
                      productId: recipeForm.productId,
                      ingredients: recipeForm.lines
                        .filter((l) => l.ingredientId && Number(l.quantityPerServing) > 0)
                        .map((l) => ({ ingredientId: l.ingredientId, quantityPerServing: Number(l.quantityPerServing) })),
                    });
                    showToast('success', 'Recipe saved. Completing orders will auto-deduct these ingredients.');
                    fetchAllData(true);
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700}>Link Dish Recipe to Ingredients</Typography>
                  <FormControl size="small" required>
                    <InputLabel>Food Item</InputLabel>
                    <Select label="Food Item" value={recipeForm.productId} onChange={(e) => setRecipeForm({ ...recipeForm, productId: e.target.value })}>
                      {products.map((p) => <MenuItem key={p._id} value={p._id}>{p.name}</MenuItem>)}
                    </Select>
                  </FormControl>

                  {recipeForm.lines.map((line, idx) => (
                    <Box key={idx} sx={{ display: 'flex', gap: 1 }}>
                      <FormControl size="small" fullWidth>
                        <InputLabel>Ingredient</InputLabel>
                        <Select
                          label="Ingredient"
                          value={line.ingredientId}
                          onChange={(e) => {
                            const copy = [...recipeForm.lines];
                            copy[idx].ingredientId = e.target.value;
                            setRecipeForm({ ...recipeForm, lines: copy });
                          }}
                        >
                          {ingredients.map((i) => <MenuItem key={i._id} value={i._id}>{i.name} ({i.unit})</MenuItem>)}
                        </Select>
                      </FormControl>
                      <TextField
                        size="small"
                        type="number"
                        label="Qty/Serving"
                        sx={{ width: 130 }}
                        value={line.quantityPerServing}
                        onChange={(e) => {
                          const copy = [...recipeForm.lines];
                          copy[idx].quantityPerServing = e.target.value;
                          setRecipeForm({ ...recipeForm, lines: copy });
                        }}
                      />
                    </Box>
                  ))}

                  <Button
                    size="small"
                    variant="text"
                    onClick={() => setRecipeForm((r) => ({ ...r, lines: [...r.lines, { ingredientId: '', quantityPerServing: '' }] }))}
                  >
                    + Add Another Ingredient Line
                  </Button>
                  <Button type="submit" variant="contained" size="small">Save Recipe</Button>
                </Paper>

                <Paper className="ck-card" sx={{ p: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>Configured Recipes</Typography>
                  {recipes.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No recipes linked yet.</Typography>
                  ) : (
                    recipes.map((r) => (
                      <Box key={r._id} sx={{ py: 1, borderBottom: '1px solid #f3f4f6' }}>
                        <Typography variant="body2" fontWeight={700}>{r.productName || r.productId}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {(r.ingredients || []).map((x) => `${x.ingredientName || x.ingredientId}: ${x.quantityPerServing}`).join(' • ')}
                        </Typography>
                      </Box>
                    ))
                  )}
                </Paper>
              </Box>
            )}

            {invSubTab === 2 && (
              <TableContainer component={Paper} className="ck-card">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Ingredient</TableCell>
                      <TableCell>Supplier</TableCell>
                      <TableCell>Quantity</TableCell>
                      <TableCell>Cost (₹)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {purchases.map((pur) => (
                      <TableRow key={pur._id}>
                        <TableCell>{pur.createdAt ? new Date(pur.createdAt).toLocaleDateString() : '—'}</TableCell>
                        <TableCell>{pur.ingredientName || pur.ingredientId}</TableCell>
                        <TableCell>{pur.supplierName || 'Direct'}</TableCell>
                        <TableCell>{pur.quantity}</TableCell>
                        <TableCell>₹{pur.totalCost}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        )}

        {/* ==================== 6. NIGHT OPERATIONS ==================== */}
        {activeTab === 'night_ops' && settings && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.2fr 1fr' }, gap: 2.5 }}>
            <Paper
              component="form"
              className="ck-card"
              sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.updateStoreSettings(settings);
                showToast('success', 'Night Operations schedule saved.');
                fetchAllData(true);
              }}
            >
              <Typography variant="h6" fontWeight={700}>Night Shift &amp; Auto-Close Controls</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(settings.isOpen)}
                      onChange={(e) => setSettings({ ...settings, isOpen: e.target.checked })}
                    />
                  }
                  label="Kitchen Open"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(settings.temporaryPause)}
                      onChange={(e) => setSettings({ ...settings, temporaryPause: e.target.checked })}
                    />
                  }
                  label="Temporary Kitchen Pause"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(settings.nightOps?.enabled)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          nightOps: { ...(settings.nightOps || {}), enabled: e.target.checked },
                        })
                      }
                    />
                  }
                  label="Night Menu Active"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(settings.nightOps?.autoCloseEnabled)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          nightOps: { ...(settings.nightOps || {}), autoCloseEnabled: e.target.checked },
                        })
                      }
                    />
                  }
                  label="Auto-Close at Closing Time"
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                <TextField
                  size="small"
                  label="Day / Standard Hours"
                  value={settings.operatingHoursText || ''}
                  onChange={(e) => setSettings({ ...settings, operatingHoursText: e.target.value })}
                />
                <TextField
                  size="small"
                  label="Rush-Hour Prep Buffer (mins)"
                  type="number"
                  value={settings.nightOps?.rushHourBufferMins ?? 10}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      nightOps: { ...(settings.nightOps || {}), rushHourBufferMins: Number(e.target.value) },
                    })
                  }
                />
                <TextField
                  size="small"
                  label="Night Shift Start (e.g. 20:00)"
                  value={settings.nightOps?.startTime || '20:00'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      nightOps: { ...(settings.nightOps || {}), startTime: e.target.value },
                    })
                  }
                />
                <TextField
                  size="small"
                  label="Night Shift End / Auto-Close (e.g. 05:00)"
                  value={settings.nightOps?.endTime || '05:00'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      nightOps: { ...(settings.nightOps || {}), endTime: e.target.value },
                    })
                  }
                />
              </Box>

              <TextField
                size="small"
                label="Night Shift Staff Notes / Roster"
                value={settings.nightOps?.staffNotes || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    nightOps: { ...(settings.nightOps || {}), staffNotes: e.target.value },
                  })
                }
              />

              <Button type="submit" variant="contained" color="primary">
                Save Night Operations Rules
              </Button>
            </Paper>

            <Paper className="ck-card" sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                Night-Wise Orders &amp; Sales Summary
              </Typography>
              <Typography variant="h4" fontWeight={800} color="secondary">
                ₹{Number(dashboardData?.nightOpsSummary?.nightRevenue || 0).toLocaleString('en-IN')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Night Orders Count: <strong>{dashboardData?.nightOpsSummary?.nightOrdersCount || 0}</strong>
              </Typography>
              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>Night Shift Staff</Typography>
              {employees.filter((em) => em.shift === 'Night').length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Assign employees to "Night" shift under Staff Management to list them here.
                </Typography>
              ) : (
                employees
                  .filter((em) => em.shift === 'Night')
                  .map((em) => (
                    <Typography key={em._id} variant="body2">
                      • {em.name} ({em.role}) — {em.phone}
                    </Typography>
                  ))
              )}
            </Paper>
          </Box>
        )}

        {/* ==================== 7. CUSTOMERS (CRM) ==================== */}
        {activeTab === 'customers' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.createCustomer(customerForm);
                setCustomerForm({ name: '', phone: '', email: '', area: '', notes: '' });
                showToast('success', 'Customer saved.');
                fetchAllData(true);
              }}
            >
              <TextField size="small" required label="Customer Name" value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} />
              <TextField size="small" required label="Mobile" value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} />
              <TextField size="small" label="Area / Zone" value={customerForm.area} onChange={(e) => setCustomerForm({ ...customerForm, area: e.target.value })} />
              <TextField size="small" label="Notes" value={customerForm.notes} onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })} />
              <Button type="submit" variant="contained" size="small" startIcon={<Add />}>Add Customer</Button>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Customer</TableCell>
                    <TableCell>Mobile &amp; Area</TableCell>
                    <TableCell>Orders</TableCell>
                    <TableCell>Total Spent</TableCell>
                    <TableCell>Loyalty Pts</TableCell>
                    <TableCell>Segment</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c._id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{c.name}</TableCell>
                      <TableCell>{c.phone} • {c.area || '—'}</TableCell>
                      <TableCell>{c.ordersCount || 0}</TableCell>
                      <TableCell>₹{Number(c.totalSpent || 0).toLocaleString('en-IN')}</TableCell>
                      <TableCell>{c.loyaltyPoints || 0} pts</TableCell>
                      <TableCell>
                        <Chip size="small" label={c.ordersCount > 2 ? 'Repeat VIP' : 'Regular'} color={c.ordersCount > 2 ? 'secondary' : 'default'} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 8. DELIVERY MANAGEMENT ==================== */}
        {activeTab === 'delivery' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Live Online Delivery Partners Strip */}
            <Paper className="ck-card" sx={{ p: 2 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                gap={1.5}
              >
                <Box>
                  <Typography variant="subtitle1" fontWeight={800}>
                    Online Delivery Partners ({onlineDeliveryPartners.length} / {deliveryPartners.length})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Agar koi delivery partner apne page se order reject karta hai, toh dusra online rider automatic/1-click assign ho sakta hai.
                  </Typography>
                </Box>
                <FormControlLabel
                  control={
                    <Switch
                      checked={autoReassignOnReject}
                      onChange={(e) => setAutoReassignOnReject(e.target.checked)}
                    />
                  }
                  label="Auto-Assign Next Rider on Reject"
                />
              </Stack>

              <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 1.5, gap: 1 }}>
                {deliveryPartners.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Staff &amp; RBAC mein "Delivery Staff" add karein ya Delivery Partner app online karein.
                  </Typography>
                ) : (
                  deliveryPartners.map((partner) => {
                    const st = getPartnerOnlineState(partner);
                    return (
                      <Chip
                        key={partner.id || partner._id || partner.name}
                        color={st.isOnline ? 'success' : 'default'}
                        variant={st.isOnline ? 'filled' : 'outlined'}
                        label={`${partner.name}${partner.phone ? ` (${partner.phone})` : ''} • ${st.label}`}
                        sx={{ fontWeight: 700 }}
                      />
                    );
                  })
                )}
              </Stack>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Order</TableCell>
                    <TableCell>Delivery Mode</TableCell>
                    <TableCell>Rider / Partner</TableCell>
                    <TableCell>Partner Response</TableCell>
                    <TableCell>Charge</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Assign</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orders
                    .filter((o) => !['Rejected', 'Cancelled'].includes(o.status))
                    .map((o) => {
                      const riderRejected = isOrderDeliveryRejected(o);
                      const partnerResp =
                        o.delivery?.status ||
                        o.delivery?.partnerResponse ||
                        (o.delivery?.partnerName ? 'Assigned' : 'Pending');

                      return (
                        <TableRow key={o._id} hover>
                          <TableCell sx={{ fontWeight: 700 }}>{o.orderNumber}</TableCell>
                          <TableCell>{o.delivery?.mode || 'Self Delivery'}</TableCell>
                          <TableCell>
                            {o.delivery?.partnerName || 'Unassigned'}{' '}
                            {o.delivery?.partnerPhone ? `(${o.delivery.partnerPhone})` : ''}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={riderRejected ? 'Rejected by Rider' : partnerResp}
                              color={
                                riderRejected
                                  ? 'error'
                                  : partnerResp === 'Accepted'
                                  ? 'success'
                                  : 'default'
                              }
                            />
                          </TableCell>
                          <TableCell>₹{o.deliveryFee || 0}</TableCell>
                          <TableCell><Chip size="small" label={o.status} /></TableCell>
                          <TableCell align="right">
                            <Button
                              size="small"
                              variant={riderRejected ? 'contained' : 'outlined'}
                              color={riderRejected ? 'error' : 'primary'}
                              onClick={() =>
                                openDeliveryAssignModal(
                                  o,
                                  riderRejected
                                    ? `Previous rider (${o.delivery?.partnerName || 'Rider'}) ne order reject kar diya. Dusra online partner assign karein.`
                                    : ''
                                )
                              }
                            >
                              {riderRejected ? 'Assign Another' : 'Manage Delivery'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 9. STAFF & RBAC ==================== */}
        {activeTab === 'staff' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.createEmployee({ ...employeeForm, salaryMonthly: Number(employeeForm.salaryMonthly) || 0 });
                setEmployeeForm({ name: '', email: '', phone: '', role: 'Chef', shift: 'Evening', salaryMonthly: 18000, pin: '1122' });
                showToast('success', 'Employee added.');
                fetchAllData(true);
              }}
            >
              <TextField size="small" required label="Name" value={employeeForm.name} onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })} />
              <TextField size="small" label="Phone" value={employeeForm.phone} onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })} />
              <Select size="small" value={employeeForm.role} onChange={(e) => setEmployeeForm({ ...employeeForm, role: e.target.value })}>
                {assignableRoles.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
              </Select>
              <Select size="small" value={employeeForm.shift} onChange={(e) => setEmployeeForm({ ...employeeForm, shift: e.target.value })}>
                <MenuItem value="Morning">Morning</MenuItem>
                <MenuItem value="Evening">Evening</MenuItem>
                <MenuItem value="Night">Night</MenuItem>
              </Select>
              <TextField size="small" type="number" label="Monthly Salary (₹)" value={employeeForm.salaryMonthly} onChange={(e) => setEmployeeForm({ ...employeeForm, salaryMonthly: e.target.value })} />
              <Button type="submit" variant="contained" size="small" startIcon={<Add />}>Add Staff</Button>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Employee</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Shift</TableCell>
                    <TableCell>Salary</TableCell>
                    <TableCell align="right">Attendance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {employees.map((emp) => (
                    <TableRow key={emp._id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{emp.name}</TableCell>
                      <TableCell><Chip size="small" label={emp.role} /></TableCell>
                      <TableCell>{emp.shift || 'Evening'}</TableCell>
                      <TableCell>₹{Number(emp.salaryMonthly || 0).toLocaleString('en-IN')}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="outlined"
                          color="success"
                          onClick={async () => {
                            await erpApi.markAttendance({ employeeId: emp._id, status: 'Present' });
                            showToast('success', `${emp.name} marked Present.`);
                            fetchAllData(true);
                          }}
                        >
                          Mark Present
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Paper className="ck-card" sx={{ p: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Audit &amp; Activity Logs ({activityLogs.length})
              </Typography>
              {activityLogs.slice(0, 12).map((log) => (
                <Typography key={log._id} variant="caption" color="text.secondary" display="block" sx={{ py: 0.4 }}>
                  [{log.createdAt ? new Date(log.createdAt).toLocaleTimeString() : ''}] <strong>{log.actor || 'System'}</strong> ({log.role || 'Admin'}): {log.action} — {log.details || ''}
                </Typography>
              ))}
            </Paper>
          </Box>
        )}

        {/* ==================== 10. SUPPLIERS ==================== */}
        {activeTab === 'suppliers' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.createSupplier(supplierForm);
                setSupplierForm({ name: '', contactPerson: '', phone: '', category: 'Raw Materials', paymentTerms: 'Net 7' });
                showToast('success', 'Supplier added.');
                fetchAllData(true);
              }}
            >
              <TextField size="small" required label="Supplier Name" value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
              <TextField size="small" label="Contact Person" value={supplierForm.contactPerson} onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })} />
              <TextField size="small" label="Phone" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
              <TextField size="small" label="Terms" value={supplierForm.paymentTerms} onChange={(e) => setSupplierForm({ ...supplierForm, paymentTerms: e.target.value })} />
              <Button type="submit" variant="contained" size="small" startIcon={<Add />}>Add Supplier</Button>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Supplier</TableCell>
                    <TableCell>Contact</TableCell>
                    <TableCell>Category</TableCell>
                    <TableCell>Payment Terms</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {suppliers.map((s) => (
                    <TableRow key={s._id}>
                      <TableCell sx={{ fontWeight: 700 }}>{s.name}</TableCell>
                      <TableCell>{s.contactPerson || '—'} • {s.phone || '—'}</TableCell>
                      <TableCell>{s.category}</TableCell>
                      <TableCell>{s.paymentTerms}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 11. OFFERS & COUPONS ==================== */}
        {activeTab === 'coupons' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.createCoupon({
                  ...couponForm,
                  code: couponForm.code.trim().toUpperCase(),
                  discountValue: Number(couponForm.discountValue),
                  minOrderValue: Number(couponForm.minOrderValue),
                  maxDiscount: Number(couponForm.maxDiscount),
                  usageLimit: Number(couponForm.usageLimit),
                });
                setCouponForm({ code: '', discountType: 'PERCENTAGE', discountValue: 20, minOrderValue: 199, maxDiscount: 100, firstOrderOnly: false, usageLimit: 100, expiryDate: '' });
                showToast('success', 'Coupon created.');
                fetchAllData(true);
              }}
            >
              <TextField size="small" required label="Coupon Code" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} />
              <Select size="small" value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}>
                <MenuItem value="PERCENTAGE">Percentage (%)</MenuItem>
                <MenuItem value="FLAT">Flat (₹)</MenuItem>
                <MenuItem value="BOGO">BOGO</MenuItem>
                <MenuItem value="COMBO">Combo Offer</MenuItem>
              </Select>
              <TextField size="small" type="number" label="Value" sx={{ width: 95 }} value={couponForm.discountValue} onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })} />
              <TextField size="small" type="number" label="Min Order ₹" sx={{ width: 115 }} value={couponForm.minOrderValue} onChange={(e) => setCouponForm({ ...couponForm, minOrderValue: e.target.value })} />
              <TextField size="small" type="number" label="Max Disc ₹" sx={{ width: 115 }} value={couponForm.maxDiscount} onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })} />
              <TextField size="small" type="date" label="Expiry" InputLabelProps={{ shrink: true }} value={couponForm.expiryDate} onChange={(e) => setCouponForm({ ...couponForm, expiryDate: e.target.value })} />
              <Button type="submit" variant="contained" size="small" startIcon={<Add />}>Create Coupon</Button>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Code</TableCell>
                    <TableCell>Type &amp; Value</TableCell>
                    <TableCell>Min Order / Cap</TableCell>
                    <TableCell>Usage</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Delete</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {coupons.map((cp) => (
                    <TableRow key={cp._id}>
                      <TableCell sx={{ fontWeight: 800 }}>{cp.code}</TableCell>
                      <TableCell>{cp.discountType} ({cp.discountValue})</TableCell>
                      <TableCell>Min ₹{cp.minOrderValue} • Max ₹{cp.maxDiscount}</TableCell>
                      <TableCell>{cp.usedCount || 0} / {cp.usageLimit || '∞'}</TableCell>
                      <TableCell>
                        <Switch
                          size="small"
                          checked={cp.isActive !== false}
                          onChange={async () => {
                            await erpApi.toggleCoupon(cp._id, cp.isActive === false);
                            fetchAllData(true);
                          }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <IconButton size="small" color="error" onClick={async () => { await erpApi.deleteCoupon(cp._id); fetchAllData(true); }}>
                          <Delete fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 12. FINANCE & EXPENSES ==================== */}
        {activeTab === 'finance' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 2 }}>
              {[
                { label: 'Gross Sales', val: `₹${Number(financeData?.grossSales || 0).toLocaleString('en-IN')}` },
                { label: 'Net Sales (After Disc/Refunds)', val: `₹${Number(financeData?.netSales || 0).toLocaleString('en-IN')}` },
                { label: 'Total Expenses & Commissions', val: `₹${Number(financeData?.totalExpenses || 0).toLocaleString('en-IN')}` },
                { label: 'Net Profit', val: `₹${Number(financeData?.netProfit || 0).toLocaleString('en-IN')}` },
              ].map((m) => (
                <Paper key={m.label} className="ck-card" sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary">{m.label}</Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>{m.val}</Typography>
                </Paper>
              ))}
            </Box>

            <Paper component="form" className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.createExpense({ ...expenseForm, amount: Number(expenseForm.amount) });
                setExpenseForm({ category: 'Packaging', title: '', amount: '', paymentMethod: 'UPI', notes: '' });
                showToast('success', 'Expense recorded.');
                fetchAllData(true);
              }}
            >
              <Select size="small" value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}>
                {['Food Cost', 'Packaging', 'Delivery Expense', 'Platform Commission', 'Staff Salaries', 'Rent', 'Electricity', 'Marketing', 'Refunds', 'Taxes', 'Other'].map((c) => (
                  <MenuItem key={c} value={c}>{c}</MenuItem>
                ))}
              </Select>
              <TextField size="small" required label="Expense Title" value={expenseForm.title} onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })} />
              <TextField size="small" required type="number" label="Amount (₹)" sx={{ width: 130 }} value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} />
              <Button type="submit" variant="contained" color="primary" size="small" startIcon={<Add />}>Log Expense</Button>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Category</TableCell>
                    <TableCell>Title</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell align="right">Delete</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(financeData?.expenses || []).map((ex) => (
                    <TableRow key={ex._id}>
                      <TableCell>{ex.createdAt ? new Date(ex.createdAt).toLocaleDateString() : '—'}</TableCell>
                      <TableCell>{ex.category}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{ex.title}</TableCell>
                      <TableCell>₹{Number(ex.amount || 0).toLocaleString('en-IN')}</TableCell>
                      <TableCell align="right">
                        <IconButton size="small" color="error" onClick={async () => { await erpApi.deleteExpense(ex._id); fetchAllData(true); }}>
                          <Delete fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 13. REPORTS & ANALYTICS ==================== */}
        {activeTab === 'reports' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Paper className="ck-card" sx={{ p: 2, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Item-Wise Sales, Profit &amp; Operations Report
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<FileDownload />}
                  onClick={() => exportRowsToCsv('cloud_kitchen_report.csv', reportsData?.itemPerformance || [])}
                >
                  Export Excel/CSV
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  startIcon={<PictureAsPdf />}
                  onClick={() =>
                    exportPrintablePdf(
                      'Indori Night Tea & Profit Report',
                      `Period: ${dateFilter}`,
                      [
                        { label: 'Gross Sales', value: `₹${financeData?.grossSales || 0}` },
                        { label: 'Net Profit', value: `₹${financeData?.netProfit || 0}` },
                        { label: 'Total Orders', value: kpis.totalOrders || 0 },
                      ],
                      reportsData?.itemPerformance || []
                    )
                  }
                >
                  Export PDF
                </Button>
              </Box>
            </Paper>

            <TableContainer component={Paper} className="ck-card">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Dish Name</TableCell>
                    <TableCell>Qty Sold</TableCell>
                    <TableCell>Revenue (₹)</TableCell>
                    <TableCell>Food Cost (₹)</TableCell>
                    <TableCell>Est. Profit (₹)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(reportsData?.itemPerformance || []).map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell sx={{ fontWeight: 700 }}>{row.name}</TableCell>
                      <TableCell>{row.qty}</TableCell>
                      <TableCell>₹{row.revenue}</TableCell>
                      <TableCell>₹{row.foodCost}</TableCell>
                      <TableCell sx={{ fontWeight: 700, color: row.profit >= 0 ? '#16a34a' : '#dc2626' }}>
                        ₹{row.profit}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* ==================== 14. PLATFORM INTEGRATIONS ==================== */}
        {activeTab === 'integrations' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
            {integrations.map((integ) => (
              <Paper key={integ.key} className="ck-card" sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle1" fontWeight={800}>{integ.name}</Typography>
                  <Chip
                    size="small"
                    label={integ.connected ? 'Configured / Active' : 'Not Connected'}
                    color={integ.connected ? 'success' : 'default'}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary">
                  API Config: {integ.apiConfigured ? 'Keys Present' : 'Awaiting Authorized API Credentials'} • Last Sync: {integ.lastSyncAt ? new Date(integ.lastSyncAt).toLocaleString() : 'Never'}
                </Typography>
                {integ.lastError && (
                  <Alert severity="warning" sx={{ py: 0.25, fontSize: 12 }}>
                    {integ.lastError}
                  </Alert>
                )}
                <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={async () => {
                      await erpApi.updateIntegration(integ.key, {
                        apiConfigured: !integ.apiConfigured,
                        connected: !integ.apiConfigured,
                      });
                      fetchAllData(true);
                    }}
                  >
                    {integ.apiConfigured ? 'Mark Unconfigured' : 'Mark API Configured'}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={async () => {
                      try {
                        await erpApi.syncIntegration(integ.key);
                        showToast('success', `${integ.name} adapter sync ran.`);
                        fetchAllData(true);
                      } catch (err) {
                        showToast('warning', err.message);
                        fetchAllData(true);
                      }
                    }}
                  >
                    Run Sync
                  </Button>
                </Box>
              </Paper>
            ))}
          </Box>
        )}

        {/* ==================== 15. NOTIFICATIONS ==================== */}
        {activeTab === 'notifications' && (
          <Paper className="ck-card" sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                System &amp; Kitchen Alerts ({unreadNotificationsCount} unread)
              </Typography>
              <Button
                size="small"
                onClick={async () => {
                  await erpApi.markAllNotificationsRead();
                  fetchAllData(true);
                }}
              >
                Mark All Read
              </Button>
            </Box>
            {notifications.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No notifications recorded.</Typography>
            ) : (
              notifications.map((n) => (
                <Box
                  key={n._id}
                  sx={{
                    py: 1.25,
                    borderBottom: '1px solid #f3f4f6',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    opacity: n.read ? 0.65 : 1,
                  }}
                >
                  <Box>
                    <Typography variant="body2" fontWeight={700}>{n.title}</Typography>
                    <Typography variant="caption" color="text.secondary">{n.message}</Typography>
                  </Box>
                  {!n.read && (
                    <Button
                      size="small"
                      startIcon={<CheckCircleOutline />}
                      onClick={async () => {
                        await erpApi.markNotificationRead(n._id);
                        fetchAllData(true);
                      }}
                    >
                      Read
                    </Button>
                  )}
                </Box>
              ))
            )}
          </Paper>
        )}

        {/* ==================== 16. SUPPORT ==================== */}
        {activeTab === 'support' && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              width: '100%',
            }}
          >
            <Paper
              elevation={0}
              className="ck-card"
              sx={{
                p: { xs: 1.75, sm: 2.25 },
                borderRadius: 3.5,
                bgcolor: '#FFF7ED',
                border: '1.5px solid #EAD7C0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1.5,
              }}
            >
              <Box>
                <Typography variant="h6" fontWeight={800} sx={{ color: '#29150A' }}>
                  Customer Support &amp; Live Chat Desk
                </Typography>
                <Typography variant="body2" sx={{ color: '#6F4E37' }}>
                  Active tickets dekhein, support agent assign karein, aur real-time mein customer ko reply bhejein.
                </Typography>
              </Box>

              <Chip
                label={
                  typeof socket !== 'undefined' && socket?.connected
                    ? 'Live Socket Connected'
                    : 'Realtime Sync Ready'
                }
                size="small"
                sx={{
                  fontWeight: 800,
                  bgcolor:
                    typeof socket !== 'undefined' && socket?.connected ? '#DCFCE7' : '#FEF3C7',
                  color:
                    typeof socket !== 'undefined' && socket?.connected ? '#166534' : '#92400E',
                  border: '1px solid #EAD7C0',
                }}
              />
            </Paper>

            <AdminSupportChatPanel
              socket={typeof socket !== 'undefined' ? socket : undefined}
              adminName={
                (typeof adminUser !== 'undefined' && adminUser?.name) ||
                settings?.businessName ||
                'Tapri Admin'
              }
              agents={Array.isArray(employees) ? employees : []}
            />
          </Box>
        )}

        {/* ==================== 17. SETTINGS ==================== */}
        {activeTab === 'settings' && settings && (
          <Paper
            component="form"
            className="ck-card"
            sx={{
              p: { xs: 2, sm: 3 },
              maxWidth: 780,
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              borderRadius: 3,
            }}
            onSubmit={handleSaveSettings}
          >
            <Typography variant="h6" fontWeight={800} sx={{ fontSize: { xs: '1.05rem', sm: '1.25rem' } }}>
              Business, Tax, Bank &amp; Security Settings
            </Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                size="small"
                label="Business Name"
                value={settings.businessName || ''}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
              />
              <TextField
                size="small"
                label="Contact Phone"
                value={settings.phone || ''}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              />
              <TextField
                size="small"
                label="FSSAI License No."
                value={settings.fssaiNumber || ''}
                onChange={(e) => setSettings({ ...settings, fssaiNumber: e.target.value })}
              />
              <TextField
                size="small"
                label="GSTIN"
                value={settings.gstNumber || ''}
                onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })}
              />
              <TextField
                size="small"
                type="number"
                inputProps={{ min: 0, max: 100, step: '0.1' }}
                label="GST / Tax %"
                value={settings.taxPercentage ?? 5}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    taxPercentage: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
              <TextField
                size="small"
                type="number"
                inputProps={{ min: 0, step: '1' }}
                label="Free Delivery Above (₹)"
                value={settings.freeDeliveryThreshold ?? 199}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    freeDeliveryThreshold: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
              <TextField
                size="small"
                label="Bank Account / UPI"
                value={settings.bankDetails || ''}
                onChange={(e) => setSettings({ ...settings, bankDetails: e.target.value })}
              />
              <TextField
                size="small"
                label="Invoice Prefix"
                value={settings.invoicePrefix || 'INV-CK'}
                onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
              />
            </Box>

            <TextField
              size="small"
              multiline
              rows={2}
              label="Kitchen Address"
              value={settings.address || ''}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            />

            <Button
              type="submit"
              variant="contained"
              color="primary"
              disabled={savingSettings}
              sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' }, minHeight: 42, px: 2.5, borderRadius: 2, fontWeight: 700 }}
            >
              {savingSettings ? 'Saving...' : 'Save All Settings'}
            </Button>
          </Paper>
        )}
      </Box>

      {/* Order Details Modal */}
      <Dialog open={Boolean(selectedOrder)} onClose={() => setSelectedOrder(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Order {selectedOrder?.orderNumber}</DialogTitle>
        <DialogContent dividers>
          {selectedOrder && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="body2"><strong>Source:</strong> {selectedOrder.source}</Typography>
              <Typography variant="body2"><strong>Status:</strong> {selectedOrder.status}</Typography>
              <Typography variant="body2"><strong>Customer:</strong> {selectedOrder.customerSnapshot?.name} ({selectedOrder.customerSnapshot?.phone})</Typography>
              <Typography variant="body2"><strong>Address:</strong> {selectedOrder.customerSnapshot?.address}</Typography>
              <Typography variant="body2"><strong>Total Amount:</strong> ₹{selectedOrder.totalAmount} ({selectedOrder.paymentMethod} • {selectedOrder.paymentStatus})</Typography>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle2" fontWeight={700}>Status Audit Trail</Typography>
              {(selectedOrder.statusHistory || []).map((h, i) => (
                <Typography key={i} variant="caption" color="text.secondary">
                  • <strong>{h.status}</strong> by {h.by || 'System'} at {h.at ? new Date(h.at).toLocaleString() : ''} {h.note ? `(${h.note})` : ''}
                </Typography>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedOrder(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog open={rejectModal.open} onClose={() => setRejectModal({ open: false, order: null, reason: '' })} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Reject Order {rejectModal.order?.orderNumber}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            size="small"
            sx={{ mt: 1 }}
            label="Cancellation / Rejection Reason"
            placeholder="e.g. Ingredient out of stock, rider unavailable"
            value={rejectModal.reason}
            onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectModal({ open: false, order: null, reason: '' })}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleConfirmReject}>Confirm Reject</Button>
        </DialogActions>
      </Dialog>

      {/* Delivery Assignment Modal (with Online Partners & Rejection Fallback) */}
      <Dialog
        open={deliveryModal.open}
        onClose={() => setDeliveryModal((d) => ({ ...d, open: false }))}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleAssignDelivery}>
          <DialogTitle sx={{ fontWeight: 800 }}>
            Assign Delivery Partner — {deliveryModal.order?.orderNumber}
          </DialogTitle>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {deliveryModal.rejectionInfo && (
              <Alert severity="error" sx={{ fontWeight: 600 }}>
                {deliveryModal.rejectionInfo}
              </Alert>
            )}

            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Typography variant="subtitle2" fontWeight={800}>
                Online / Available Delivery Partners ({onlineDeliveryPartners.length})
              </Typography>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={autoReassignOnReject}
                    onChange={(e) => setAutoReassignOnReject(e.target.checked)}
                  />
                }
                label={<Typography variant="caption">Auto-assign next if rejected</Typography>}
              />
            </Box>

            {deliveryPartners.length === 0 ? (
              <Alert severity="info">
                Koi delivery partner staff mein nahi mila. Staff &amp; RBAC mein "Delivery Staff" add karein ya neeche manually rider details daalein.
              </Alert>
            ) : (
              <Stack spacing={1} sx={{ maxHeight: 230, overflowY: 'auto', pr: 0.5 }}>
                {deliveryPartners.map((partner) => {
                  const st = getPartnerOnlineState(partner);
                  const pId = String(partner.id || partner._id || '');
                  const hasRejectedThisOrder = modalOrderRejectedList.some(
                    (rej) =>
                      (rej.id && pId && rej.id === pId) ||
                      (rej.phone && partner.phone && rej.phone === partner.phone) ||
                      (rej.name &&
                        partner.name &&
                        rej.name.toLowerCase() === partner.name.toLowerCase())
                  );
                  const isSelected =
                    (deliveryModal.partnerId && pId && deliveryModal.partnerId === pId) ||
                    (deliveryModal.partnerName &&
                      deliveryModal.partnerName.toLowerCase() ===
                        String(partner.name || '').toLowerCase());

                  return (
                    <Paper
                      key={pId || partner.name}
                      variant="outlined"
                      sx={{
                        p: 1.25,
                        borderRadius: 2,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 1,
                        bgcolor: hasRejectedThisOrder
                          ? '#FEF2F2'
                          : isSelected
                          ? '#F0FDF4'
                          : '#FFFFFF',
                        borderColor: hasRejectedThisOrder
                          ? '#FCA5A5'
                          : isSelected
                          ? '#16A34A'
                          : '#E5E7EB',
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                          <Typography variant="body2" fontWeight={800}>
                            {partner.name}
                          </Typography>
                          <Chip
                            size="small"
                            label={st.label}
                            color={st.isOnline ? 'success' : 'default'}
                            sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                          />
                          {hasRejectedThisOrder && (
                            <Chip
                              size="small"
                              label="Rejected This Order"
                              color="error"
                              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                            />
                          )}
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {partner.phone || 'No phone'} • Shift: {partner.shift || 'Night'}
                        </Typography>
                      </Box>

                      <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={hasRejectedThisOrder}
                          onClick={() =>
                            setDeliveryModal((prev) => ({
                              ...prev,
                              mode: 'Self Delivery',
                              partnerId: pId,
                              partnerName: partner.name,
                              partnerPhone: partner.phone || '',
                            }))
                          }
                        >
                          Select
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          disabled={!st.isOnline || hasRejectedThisOrder}
                          onClick={() => handleQuickAssignPartner(partner)}
                        >
                          Assign Now
                        </Button>
                      </Stack>
                    </Paper>
                  );
                })}
              </Stack>
            )}

            <Divider />

            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              Manual / Selected Delivery Details
            </Typography>
            <Select
              size="small"
              value={deliveryModal.mode}
              onChange={(e) => setDeliveryModal({ ...deliveryModal, mode: e.target.value })}
            >
              <MenuItem value="Self Delivery">Self Delivery (In-House Rider)</MenuItem>
              <MenuItem value="Third-Party">Third-Party Partner</MenuItem>
            </Select>
            <TextField
              size="small"
              label="Rider / Partner Name"
              value={deliveryModal.partnerName}
              onChange={(e) =>
                setDeliveryModal({ ...deliveryModal, partnerId: '', partnerName: e.target.value })
              }
            />
            <TextField
              size="small"
              label="Rider Phone"
              value={deliveryModal.partnerPhone}
              onChange={(e) => setDeliveryModal({ ...deliveryModal, partnerPhone: e.target.value })}
            />
            <TextField
              size="small"
              type="number"
              label="Delivery Charge (₹)"
              value={deliveryModal.deliveryCharge}
              onChange={(e) =>
                setDeliveryModal({ ...deliveryModal, deliveryCharge: e.target.value })
              }
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeliveryModal((d) => ({ ...d, open: false }))}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save Delivery
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Add / Edit Food Item Modal */}
      <Dialog open={productModal.open} onClose={() => setProductModal((p) => ({ ...p, open: false }))} maxWidth="md" fullWidth>
        <form onSubmit={handleSaveProduct}>
          <DialogTitle sx={{ fontWeight: 800 }}>
            {productModal.editingId ? 'Edit Food Item' : 'Add New Food Item'}
          </DialogTitle>
          <DialogContent dividers sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <TextField size="small" required label="Food Name" value={productModal.name} onChange={(e) => setProductModal({ ...productModal, name: e.target.value })} />
            <FormControl size="small">
              <InputLabel>Category</InputLabel>
              <Select
                label="Category"
                value={productModal.category}
                onChange={(e) => setProductModal({ ...productModal, category: e.target.value })}
              >
                {categories.map((c) => <MenuItem key={c._id} value={c.name}>{c.name}</MenuItem>)}
                {!categories.some((c) => c.name === productModal.category) && (
                  <MenuItem value={productModal.category}>{productModal.category}</MenuItem>
                )}
              </Select>
            </FormControl>
            <TextField size="small" type="number" required label="Selling Price (₹)" value={productModal.price} onChange={(e) => setProductModal({ ...productModal, price: e.target.value })} />
            <TextField size="small" type="number" label="Original Price (₹)" value={productModal.originalPrice} onChange={(e) => setProductModal({ ...productModal, originalPrice: e.target.value })} />
            <TextField size="small" type="number" label="Food Cost (₹)" value={productModal.foodCost} onChange={(e) => setProductModal({ ...productModal, foodCost: e.target.value })} />
            <TextField size="small" type="number" label="Prep Time (mins)" value={productModal.prepTimeMins} onChange={(e) => setProductModal({ ...productModal, prepTimeMins: e.target.value })} />
            <TextField size="small" label="Portion Size" value={productModal.portionSize} onChange={(e) => setProductModal({ ...productModal, portionSize: e.target.value })} />
            <TextField size="small" label="SKU" value={productModal.sku} onChange={(e) => setProductModal({ ...productModal, sku: e.target.value })} />
            <TextField size="small" type="number" label="Stock Qty" value={productModal.stockQty} onChange={(e) => setProductModal({ ...productModal, stockQty: e.target.value })} />
            <TextField size="small" label="Image URL (Cloudinary / HTTPS)" value={productModal.image} onChange={(e) => setProductModal({ ...productModal, image: e.target.value })} />
            <TextField size="small" label="Variants (Name:Delta, ...)" value={productModal.variantsText} onChange={(e) => setProductModal({ ...productModal, variantsText: e.target.value })} />
            <TextField size="small" label="Add-Ons (Name:Price, ...)" value={productModal.addOnsText} onChange={(e) => setProductModal({ ...productModal, addOnsText: e.target.value })} />
            <TextField size="small" label="Available From (HH:MM)" value={productModal.startTime} onChange={(e) => setProductModal({ ...productModal, startTime: e.target.value })} />
            <TextField size="small" label="Available Till (HH:MM)" value={productModal.endTime} onChange={(e) => setProductModal({ ...productModal, endTime: e.target.value })} />
            <TextField size="small" fullWidth label="Description" sx={{ gridColumn: { sm: 'span 2' } }} value={productModal.description} onChange={(e) => setProductModal({ ...productModal, description: e.target.value })} />
            <Box sx={{ gridColumn: { sm: 'span 2' }, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <FormControlLabel control={<Switch checked={productModal.isVeg} onChange={(e) => setProductModal({ ...productModal, isVeg: e.target.checked })} />} label="Pure Veg" />
              <FormControlLabel control={<Switch checked={productModal.isCombo} onChange={(e) => setProductModal({ ...productModal, isCombo: e.target.checked })} />} label="Combo Meal" />
              <FormControlLabel control={<Switch checked={productModal.inStock} onChange={(e) => setProductModal({ ...productModal, inStock: e.target.checked })} />} label="In Stock" />
              {['Breakfast', 'Lunch', 'Dinner', 'Night'].map((slot) => (
                <FormControlLabel
                  key={slot}
                  control={
                    <Switch
                      size="small"
                      checked={productModal.mealSlots.includes(slot)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setProductModal((p) => ({ ...p, mealSlots: [...p.mealSlots, slot] }));
                        } else {
                          setProductModal((p) => ({ ...p, mealSlots: p.mealSlots.filter((x) => x !== slot) }));
                        }
                      }}
                    />
                  }
                  label={slot}
                />
              ))}
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setProductModal((p) => ({ ...p, open: false }))}>Cancel</Button>
            <Button type="submit" variant="contained" color="primary">Save Item</Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((t) => ({ ...t, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}