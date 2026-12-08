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
  TextField,
  MenuItem,
  Select,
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
  Stack,
  Divider,
} from '@mui/material';
import {
  Menu as MenuBurgerIcon,
  Refresh,
  Logout,
  VolumeUp,
  VolumeOff,
  OpenInNew,
} from '@mui/icons-material';
import { erpApi, socket, connectSocket, setToken, setStoredUser } from '../../services/api';
import { playOrderAlertSound } from '../../utils/soundAlert';
import ConfirmDialog from '../../components/ConfirmDialog';
import { exportRowsToCsv, exportPrintablePdf } from '../../utils/exportReports';
import AdminStoreSettingsPage from './AdminStoreSettingsPage';

import {
  DRAWER_WIDTH,
  ROLES,
  NAV_ITEMS,
  isSuperAdminRole,
  canAccessTab,
  getPartnerOnlineState,
  isOrderDeliveryRejected,
  getOrderAssignedRiderName,
  getOrderAssignedRiderPhone,
  getLastRejectionLog,
} from './adminConstants';
import { deliverySystemApi } from './deliverySystemApi';
import DashboardTab from './DashboardTab';
import KdsTab from './KdsTab';
import LiveOrdersTab from './LiveOrdersTab';
import MenuManagementTab from './MenuManagementTab';
import InventoryTab from './InventoryTab';
import DeliveryManagementTab from './DeliveryManagementTab';
import { NightOpsTab, SettingsTab } from './NightOpsAndSettingsTab';
import { CustomersTab, StaffTab, SuppliersTab } from './CrmStaffSuppliersTab';
import { CouponsTab, FinanceTab, ReportsTab } from './FinanceCouponsReportsTab';
import {
  IntegrationsTab,
  NotificationsTab,
  SupportTab,
} from './IntegrationsNotificationsSupportTab';

const DEFAULT_DELIVERY_MODAL = {
  open: false,
  order: null,
  mode: 'Self Delivery',
  partnerId: '',
  partnerName: '',
  partnerPhone: '',
  deliveryCharge: 30,
  rejectionInfo: '',
};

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
  const [registeredPartners, setRegisteredPartners] = useState([]);
  const [deliveryNotices, setDeliveryNotices] = useState([]);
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
  const [deliveryModal, setDeliveryModal] = useState(DEFAULT_DELIVERY_MODAL);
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
    oneTimePerUser: true,
    termsAndConditions: '',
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
  const effectivePermissions = useMemo(
    () => adminUser?.permissions || [],
    [adminUser?.permissions]
  );

  const visibleNavItems = useMemo(() => {
    return NAV_ITEMS.filter((item) => canAccessTab(effectiveRole, item.id, effectivePermissions));
  }, [effectiveRole, effectivePermissions]);

  // Ensure activeTab is always permitted for the current user's role/permissions
  useEffect(() => {
    if (visibleNavItems.length === 0) return;
    const isAllowed = visibleNavItems.some((item) => item.id === activeTab);
    if (!isAllowed) {
      setActiveTab(visibleNavItems[0].id);
    }
  }, [visibleNavItems, activeTab]);

  const assignableRoles = useMemo(() => {
    const canAssignSuper = isSuperAdminRole(effectiveRole);
    return ROLES.filter((r) => (isSuperAdminRole(r) ? canAssignSuper : true));
  }, [effectiveRole]);

  // Delivery partners directly from DeliveryPartnerSystem (sorted Online first)
  const deliveryPartners = useMemo(() => {
    return [...(registeredPartners || [])].sort((a, b) => {
      const aOnline = getPartnerOnlineState(a).isOnline ? 1 : 0;
      const bOnline = getPartnerOnlineState(b).isOnline ? 1 : 0;
      return bOnline - aOnline;
    });
  }, [registeredPartners]);

  const onlineDeliveryPartners = useMemo(
    () => deliveryPartners.filter((p) => getPartnerOnlineState(p).isOnline),
    [deliveryPartners]
  );

  // Refs for latest state inside socket listeners (prevents tearing down socket on UI state changes)
  const deliveryPartnersRef = useRef(deliveryPartners);
  const rejectedRidersByOrderRef = useRef(rejectedRidersByOrder);
  const autoReassignOnRejectRef = useRef(autoReassignOnReject);
  const ordersRef = useRef(orders);
  const soundEnabledRef = useRef(soundEnabled);
  const handledRejectionKeysRef = useRef(new Set());
  const refreshTimerRef = useRef(null);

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
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const fetchAllData = useCallback(
    async (silent = false) => {
      const isCustom = dateFilter === 'custom';
      const hasValidCustomDates =
        !isCustom ||
        (Boolean(customRange.startDate) &&
          Boolean(customRange.endDate) &&
          customRange.startDate <= customRange.endDate);

      if (isCustom && customRange.startDate && customRange.endDate && customRange.startDate > customRange.endDate) {
        if (!silent) {
          showToast('warning', 'Start Date cannot be after End Date.');
        }
      }

      if (!silent) setLoading(true);
      try {
        const rangeParams = {
          range: dateFilter,
          ...(isCustom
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
          partnersRes,
          noticesRes,
          suppRes,
          coupRes,
          finRes,
          repRes,
          intRes,
          notifRes,
          setRes,
        ] = await Promise.all([
          hasValidCustomDates
            ? erpApi?.getDashboard?.(rangeParams).catch(() => null)
            : Promise.resolve(null),
          erpApi?.getOrders?.({ limit: 150 }).catch(() => null),
          erpApi?.getMenu?.({ includeUnavailable: true }).catch(() => null),
          erpApi?.getInventory?.().catch(() => null),
          erpApi?.getCustomers?.().catch(() => null),
          erpApi?.getStaff?.().catch(() => null),
          deliverySystemApi.getAllPartners(false).catch(() => null),
          deliverySystemApi.getNotices().catch(() => null),
          erpApi?.getSuppliers?.().catch(() => null),
          erpApi?.getCoupons?.().catch(() => null),
          hasValidCustomDates
            ? erpApi?.getFinance?.(rangeParams).catch(() => null)
            : Promise.resolve(null),
          hasValidCustomDates
            ? erpApi?.getReports?.(rangeParams).catch(() => null)
            : Promise.resolve(null),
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
        if (partnersRes) {
          const list = Array.isArray(partnersRes)
            ? partnersRes
            : partnersRes.partners || [];
          setRegisteredPartners(list);
        }
        if (noticesRes?.notices) {
          setDeliveryNotices(noticesRes.notices);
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

  const fetchAllDataRef = useRef(fetchAllData);
  useEffect(() => {
    fetchAllDataRef.current = fetchAllData;
  }, [fetchAllData]);

  // Debounced background sync for socket bursts
  const scheduleSilentRefresh = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      fetchAllDataRef.current?.(true);
    }, 600);
  }, []);

  useEffect(() => {
    fetchAllData(false);
  }, [fetchAllData]);

  const openDeliveryAssignModal = useCallback((ord, rejectionInfo = '') => {
    if (!ord) return;
    const rejectLog = getLastRejectionLog(ord);
    const prevRejected = [
      ...(rejectedRidersByOrderRef.current[ord._id] || []),
      ...(Array.isArray(ord.deliveryLogs)
        ? ord.deliveryLogs
            .filter((l) => l.stage === 'Rejected')
            .map((l) => ({
              id: String(l.partnerId || ''),
              name: l.partnerName || '',
              note: l.note || '',
            }))
        : []),
    ];

    const nextCandidate = deliveryPartnersRef.current.find((p) => {
      const online = getPartnerOnlineState(p).isOnline;
      const pKey = String(p._id || p.id || '');
      const alreadyRejected = prevRejected.some(
        (r) =>
          (r.id && pKey && r.id === pKey) ||
          (r.name && p.name && r.name.toLowerCase() === p.name.toLowerCase())
      );
      return online && !alreadyRejected;
    });

    const currentId = String(ord.assignedPartnerId || ord.rider?.partnerId || '');
    const currentName = getOrderAssignedRiderName(ord);
    const currentPhone = getOrderAssignedRiderPhone(ord);

    const isCurrentRejected =
      isOrderDeliveryRejected(ord) ||
      prevRejected.some(
        (r) =>
          (r.id && currentId && r.id === currentId) ||
          (r.name && currentName && r.name.toLowerCase() === currentName.toLowerCase())
      );

    const useCandidate = Boolean(rejectionInfo) || isCurrentRejected;
    const nextCandidateId = String(nextCandidate?._id || nextCandidate?.id || '');

    setDeliveryModal({
      open: true,
      order: ord,
      mode: ord.delivery?.mode || 'Self Delivery',
      partnerId: useCandidate ? nextCandidateId : currentId || nextCandidateId,
      partnerName: useCandidate
        ? nextCandidate?.name || ''
        : currentName || nextCandidate?.name || '',
      partnerPhone: useCandidate
        ? nextCandidate?.phone || ''
        : currentPhone || nextCandidate?.phone || '',
      deliveryCharge: ord.riderPayout ?? ord.deliveryFee ?? 30,
      rejectionInfo:
        rejectionInfo ||
        (ord.deliveryStage === 'Rejected' && rejectLog
          ? `${rejectLog.partnerName || 'Rider'} ne order reject kiya${
              rejectLog.note ? ` (${rejectLog.note})` : ''
            }. Dusra ONLINE partner chunein.`
          : ''),
    });
  }, []);

  const handleDeliveryRejectedFallback = useCallback(
    async (ord, rejectedPartnerName, rejectedPartnerId, reason, eventTimestamp = '') => {
      if (!ord?._id) return;

      const rejectLog = getLastRejectionLog(ord);
      const rName = rejectedPartnerName || rejectLog?.partnerName || 'Delivery partner';
      const rId = String(rejectedPartnerId || rejectLog?.partnerId || '');
      const rReason = reason || rejectLog?.note || '';

      const rejectionKey = `${ord._id}::${rId || rName}::${
        eventTimestamp || rejectLog?.timestamp || ord.updatedAt || ''
      }`;
      if (handledRejectionKeysRef.current.has(rejectionKey)) return;
      handledRejectionKeysRef.current.add(rejectionKey);

      const currentRejected = rejectedRidersByOrderRef.current[ord._id] || [];
      const updatedRejectedForOrder = [
        ...currentRejected,
        { id: rId, name: rName, note: rReason },
      ];

      setRejectedRidersByOrder((prev) => ({
        ...prev,
        [ord._id]: updatedRejectedForOrder,
      }));

      if (soundEnabledRef.current && typeof playOrderAlertSound === 'function') {
        playOrderAlertSound('warning');
      }

      const nextOnlinePartner = deliveryPartnersRef.current.find((p) => {
        const online = getPartnerOnlineState(p).isOnline;
        if (!online) return false;
        const pId = String(p._id || p.id || '');
        const pName = String(p.name || '').toLowerCase();
        return !updatedRejectedForOrder.some(
          (rej) =>
            (rej.id && pId && rej.id === pId) ||
            (rej.name && pName && rej.name.toLowerCase() === pName)
        );
      });

      const rejectSummary = `${rName} ne Order ${ord.orderNumber} reject kar diya${
        rReason ? ` (${rReason})` : ''
      }.`;

      if (autoReassignOnRejectRef.current && nextOnlinePartner) {
        try {
          const nextId = String(nextOnlinePartner._id || nextOnlinePartner.id);
          const payout = Number(ord.riderPayout ?? ord.deliveryFee ?? 30);
          const res = await deliverySystemApi.assignOrderToPartner({
            orderId: ord._id,
            partnerId: nextId,
            riderPayout: payout,
          });
          if (res?.order) {
            setOrders((prev) => prev.map((o) => (o._id === ord._id ? res.order : o)));
          }
          showToast(
            'warning',
            `${rejectSummary} Dusra ONLINE partner "${nextOnlinePartner.name}" auto-assign kar diya gaya!`
          );
          scheduleSilentRefresh();
          return;
        } catch (err) {
          showToast('error', `Auto-reassign fail hua: ${err?.message || 'Manual assign karein'}`);
        }
      } else {
        showToast('error', `${rejectSummary} Kripya dusra ONLINE partner assign karein.`);
      }

      openDeliveryAssignModal(ord, rejectSummary);
    },
    [scheduleSilentRefresh, openDeliveryAssignModal, showToast]
  );

  const handleDeliveryRejectedFallbackRef = useRef(handleDeliveryRejectedFallback);
  useEffect(() => {
    handleDeliveryRejectedFallbackRef.current = handleDeliveryRejectedFallback;
  }, [handleDeliveryRejectedFallback]);

  useEffect(() => {
    if (!socket || !connectSocket) return;
    connectSocket();

    const onOrderCreated = (newOrder) => {
      if (!newOrder) return;
      setOrders((prev) => (prev.some((o) => o._id === newOrder._id) ? prev : [newOrder, ...prev]));
      if (soundEnabledRef.current && typeof playOrderAlertSound === 'function') {
        playOrderAlertSound('new_order');
      }
      showToast('info', `New order ${newOrder.orderNumber} from ${newOrder.source}!`);
      scheduleSilentRefresh();
    };

    const onOrderUpdated = (updated) => {
      if (!updated?._id) return;
      setOrders((prev) =>
        prev.some((o) => o._id === updated._id)
          ? prev.map((o) => (o._id === updated._id ? updated : o))
          : [updated, ...prev]
      );
      if (isOrderDeliveryRejected(updated)) {
        const rejectLog = getLastRejectionLog(updated);
        handleDeliveryRejectedFallbackRef.current?.(
          updated,
          rejectLog?.partnerName,
          rejectLog?.partnerId,
          rejectLog?.note,
          rejectLog?.timestamp || updated.updatedAt
        );
      }
      scheduleSilentRefresh();
    };

    // Matches backend: io.emit('delivery:stage_updated', { orderId, orderNumber, stage, label, order, partner })
    const onDeliveryStageUpdated = (payload) => {
      if (!payload) return;
      const ord =
        payload.order ||
        ordersRef.current.find((o) => String(o._id) === String(payload.orderId));

      if (payload.order?._id) {
        setOrders((prev) =>
          prev.some((o) => o._id === payload.order._id)
            ? prev.map((o) => (o._id === payload.order._id ? payload.order : o))
            : [payload.order, ...prev]
        );
      }
      if (payload.partner?._id) {
        setRegisteredPartners((prev) => {
          const exists = prev.some((p) => String(p._id) === String(payload.partner._id));
          return exists
            ? prev.map((p) =>
                String(p._id) === String(payload.partner._id) ? payload.partner : p
              )
            : [payload.partner, ...prev];
        });
      }

      if (payload.stage === 'Rejected' && ord) {
        const rejectLog = getLastRejectionLog(ord);
        handleDeliveryRejectedFallbackRef.current?.(
          ord,
          payload.partner?.name || rejectLog?.partnerName,
          payload.partner?._id || rejectLog?.partnerId,
          rejectLog?.note,
          payload.timestamp || rejectLog?.timestamp
        );
      } else if (payload.stage) {
        showToast(
          'info',
          `${payload.orderNumber || ord?.orderNumber || 'Order'}: ${payload.label || payload.stage}`
        );
      }
    };

    // Matches backend: io.emit('delivery:partners_updated', partner)
    const onDeliveryPartnersUpdated = (payload) => {
      if (!payload) return;
      if (Array.isArray(payload)) {
        setRegisteredPartners(payload);
        return;
      }
      const partnerObj = payload.partner || payload;
      if (partnerObj?._id) {
        setRegisteredPartners((prev) => {
          const exists = prev.some((p) => String(p._id) === String(partnerObj._id));
          if (exists) {
            return prev.map((p) =>
              String(p._id) === String(partnerObj._id) ? { ...p, ...partnerObj } : p
            );
          }
          return [partnerObj, ...prev];
        });
      }
    };

    const onNoticesUpdated = () => {
      deliverySystemApi
        .getNotices()
        .then((res) => {
          if (res?.notices) setDeliveryNotices(res.notices);
        })
        .catch(() => {});
    };

    const onNotificationNew = (notif) => {
      if (!notif) return;
      setNotifications((prev) =>
        notif._id && prev.some((n) => n._id === notif._id) ? prev : [notif, ...prev]
      );
      if ((notif.severity === 'warning' || notif.severity === 'error') && soundEnabledRef.current) {
        playOrderAlertSound?.('warning');
      }
    };

    const onStoreUpdated = (updatedSettings) => {
      if (updatedSettings) {
        setSettings((prev) => ({
          ...prev,
          ...updatedSettings,
          nightOps: {
            ...(prev.nightOps || {}),
            ...(updatedSettings.nightOps || {}),
          },
        }));
      }
    };

    socket.on('order:created', onOrderCreated);
    socket.on('order:updated', onOrderUpdated);
    socket.on('orders:updated', onOrderUpdated);
    socket.on('delivery:stage_updated', onDeliveryStageUpdated);
    socket.on('delivery:partners_updated', onDeliveryPartnersUpdated);
    socket.on('delivery:notices_updated', onNoticesUpdated);
    socket.on('notification:new', onNotificationNew);
    socket.on('store:updated', onStoreUpdated);

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      socket.off('order:created', onOrderCreated);
      socket.off('order:updated', onOrderUpdated);
      socket.off('orders:updated', onOrderUpdated);
      socket.off('delivery:stage_updated', onDeliveryStageUpdated);
      socket.off('delivery:partners_updated', onDeliveryPartnersUpdated);
      socket.off('delivery:notices_updated', onNoticesUpdated);
      socket.off('notification:new', onNotificationNew);
      socket.off('store:updated', onStoreUpdated);
    };
  }, [showToast, scheduleSilentRefresh]);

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
    const partnerId = String(partner._id || partner.id);
    const riderPayout = Number(deliveryModal.deliveryCharge) || 30;

    try {
      const res = await deliverySystemApi.assignOrderToPartner({
        orderId: targetOrder._id,
        partnerId,
        riderPayout,
      });
      if (res?.order) {
        setOrders((prev) => prev.map((o) => (o._id === targetOrder._id ? res.order : o)));
      }
      showToast('success', `${partner.name} ko order ${targetOrder.orderNumber} assign ho gaya!`);
      setDeliveryModal(DEFAULT_DELIVERY_MODAL);
      await fetchAllData(true);
    } catch (err) {
      showToast('error', err?.message || 'Failed to assign delivery partner.');
    }
  };

  const handleAssignDelivery = async (e) => {
    e?.preventDefault?.();
    if (!deliveryModal.order) return;
    const targetOrder = deliveryModal.order;
    const trimmedName = deliveryModal.partnerName.trim();

    if (deliveryModal.mode === 'Self Delivery' && !deliveryModal.partnerId && !trimmedName) {
      showToast('error', 'Kripya delivery partner select karein ya naam bharein.');
      return;
    }

    try {
      if (deliveryModal.mode === 'Self Delivery' && deliveryModal.partnerId) {
        const res = await deliverySystemApi.assignOrderToPartner({
          orderId: targetOrder._id,
          partnerId: deliveryModal.partnerId,
          riderPayout: Number(deliveryModal.deliveryCharge) || 30,
        });
        if (res?.order) {
          setOrders((prev) => prev.map((o) => (o._id === targetOrder._id ? res.order : o)));
        }
      } else {
        await erpApi?.assignDelivery?.(targetOrder._id, {
          mode: deliveryModal.mode,
          partnerName: trimmedName || 'Third-Party Rider',
          partnerPhone: deliveryModal.partnerPhone.trim(),
          deliveryCharge: Number(deliveryModal.deliveryCharge) || 0,
        });
      }
      showToast('success', 'Delivery assignment saved.');
      setDeliveryModal(DEFAULT_DELIVERY_MODAL);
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
    e?.preventDefault?.();
    if (!productModal.name.trim()) {
      showToast('error', 'Product name is required.');
      return;
    }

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
    e?.preventDefault?.();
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
        setSettings((prev) => ({
          ...prev,
          ...res.settings,
          nightOps: { ...(prev.nightOps || {}), ...(res.settings.nightOps || {}) },
        }));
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

  // Reset pagination to page 1 when filters/search change
  useEffect(() => {
    setOrderPage(1);
  }, [orderSourceFilter, orderStatusFilter, orderSearch]);

  // Clamp orderPage if total pages shrink
  useEffect(() => {
    if (orderPage > totalOrderPages) {
      setOrderPage(totalOrderPages);
    }
  }, [orderPage, totalOrderPages]);

  const safeOrderPage = Math.min(orderPage, totalOrderPages);
  const paginatedOrders = filteredOrders.slice(
    (safeOrderPage - 1) * PAGE_SIZE,
    safeOrderPage * PAGE_SIZE
  );

  // Keep selectedOrder synced with live order updates
  const activeSelectedOrder = useMemo(() => {
    if (!selectedOrder) return null;
    return orders.find((o) => o._id === selectedOrder._id) || selectedOrder;
  }, [selectedOrder, orders]);

  const kdsData = useMemo(() => {
    const active = orders.filter(
      (o) => !['Delivered', 'Cancelled', 'Rejected', 'Refunded'].includes(o.status)
    );
    return {
      newOrders: active.filter((o) => ['New', 'Accepted', 'Confirmed'].includes(o.status)),
      preparing: active.filter((o) => o.status === 'Preparing'),
      ready: active.filter((o) =>
        [
          'Ready for Pickup',
          'Rider Assigned',
          'Rider Accepted',
          'Rider at Kitchen',
          'Out for Delivery',
          'Rider at Doorstep',
        ].includes(o.status)
      ),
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

  const modalOrderRejectedList = useMemo(() => {
    if (!deliveryModal.order) return [];
    const fromState = rejectedRidersByOrder[deliveryModal.order._id] || [];
    const fromLogs = Array.isArray(deliveryModal.order.deliveryLogs)
      ? deliveryModal.order.deliveryLogs
          .filter((l) => l.stage === 'Rejected')
          .map((l) => ({
            id: String(l.partnerId || ''),
            name: l.partnerName || '',
            note: l.note || '',
          }))
      : [];
    return [...fromState, ...fromLogs];
  }, [deliveryModal.order, rejectedRidersByOrder]);

  const canRenderCurrentTab = canAccessTab(effectiveRole, activeTab, effectivePermissions);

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
              label={
                settings?.isOpen && !settings?.temporaryPause
                  ? 'Kitchen Live'
                  : 'Kitchen Paused/Closed'
              }
              color={settings?.isOpen && !settings?.temporaryPause ? 'success' : 'warning'}
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              variant="outlined"
              color={onlineDeliveryPartners.length > 0 ? 'success' : 'default'}
              label={`${onlineDeliveryPartners.length} / ${deliveryPartners.length} Riders Online`}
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
      <Box
        component="nav"
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
        className="no-print"
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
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
        {canRenderCurrentTab && ['dashboard', 'finance', 'reports'].includes(activeTab) && (
          <Paper
            className="ck-card no-print"
            sx={{
              p: 1.5,
              mb: 2.5,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
            }}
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

        {!canRenderCurrentTab && (
          <Alert severity="warning">You do not have permission to view this section.</Alert>
        )}

        {canRenderCurrentTab && activeTab === 'dashboard' && (
          <DashboardTab dashboardData={dashboardData} kpis={kpis} orders={orders} />
        )}

        {canRenderCurrentTab && activeTab === 'orders' && (
          <LiveOrdersTab
            orderSourceFilter={orderSourceFilter}
            setOrderSourceFilter={setOrderSourceFilter}
            orderStatusFilter={orderStatusFilter}
            setOrderStatusFilter={setOrderStatusFilter}
            orderSearch={orderSearch}
            setOrderSearch={setOrderSearch}
            orderPage={safeOrderPage}
            setOrderPage={setOrderPage}
            totalOrderPages={totalOrderPages}
            paginatedOrders={paginatedOrders}
            filteredOrders={filteredOrders}
            setSelectedOrder={setSelectedOrder}
            handleVerifyOrderPayment={handleVerifyOrderPayment}
            handleOrderStatusChange={handleOrderStatusChange}
            setRejectModal={setRejectModal}
            openDeliveryAssignModal={openDeliveryAssignModal}
            handleRefundOrder={handleRefundOrder}
          />
        )}

        {canRenderCurrentTab && activeTab === 'kds' && (
          <KdsTab
            kdsData={kdsData}
            nowTick={nowTick}
            handleOrderStatusChange={handleOrderStatusChange}
          />
        )}

        {canRenderCurrentTab && activeTab === 'menu' && (
          <MenuManagementTab
            categories={categories}
            products={products}
            newCategoryName={newCategoryName}
            setNewCategoryName={setNewCategoryName}
            bulkCategory={bulkCategory}
            setBulkCategory={setBulkCategory}
            bulkPricePct={bulkPricePct}
            setBulkPricePct={setBulkPricePct}
            openProductModal={openProductModal}
            productModal={productModal}
            setProductModal={setProductModal}
            handleSaveProduct={handleSaveProduct}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
            setConfirmState={setConfirmState}
          />
        )}

        {canRenderCurrentTab && activeTab === 'inventory' && (
          <InventoryTab
            invSubTab={invSubTab}
            setInvSubTab={setInvSubTab}
            ingredients={ingredients}
            suppliers={suppliers}
            products={products}
            recipes={recipes}
            purchases={purchases}
            ingredientForm={ingredientForm}
            setIngredientForm={setIngredientForm}
            purchaseForm={purchaseForm}
            setPurchaseForm={setPurchaseForm}
            adjustForm={adjustForm}
            setAdjustForm={setAdjustForm}
            recipeForm={recipeForm}
            setRecipeForm={setRecipeForm}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'night_ops' && (
          <NightOpsTab
            settings={settings}
            setSettings={setSettings}
            dashboardData={dashboardData}
            employees={employees}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'customers' && (
          <CustomersTab
            customers={customers}
            customerForm={customerForm}
            setCustomerForm={setCustomerForm}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'delivery' && (
          <DeliveryManagementTab
            orders={orders}
            deliveryPartners={deliveryPartners}
            onlineDeliveryPartners={onlineDeliveryPartners}
            deliveryNotices={deliveryNotices}
            autoReassignOnReject={autoReassignOnReject}
            setAutoReassignOnReject={setAutoReassignOnReject}
            openDeliveryAssignModal={openDeliveryAssignModal}
            onRefreshPartners={() => fetchAllData(false)}
            showToast={showToast}
          />
        )}

        {canRenderCurrentTab && activeTab === 'staff' && (
          <StaffTab
            employees={employees}
            employeeForm={employeeForm}
            setEmployeeForm={setEmployeeForm}
            assignableRoles={assignableRoles}
            activityLogs={activityLogs}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'suppliers' && (
          <SuppliersTab
            suppliers={suppliers}
            supplierForm={supplierForm}
            setSupplierForm={setSupplierForm}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'coupons' && (
          <CouponsTab
            coupons={coupons}
            couponForm={couponForm}
            setCouponForm={setCouponForm}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'finance' && (
          <FinanceTab
            financeData={financeData}
            expenseForm={expenseForm}
            setExpenseForm={setExpenseForm}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'reports' && (
          <ReportsTab
            reportsData={reportsData}
            financeData={financeData}
            kpis={kpis}
            dateFilter={dateFilter}
            exportRowsToCsv={exportRowsToCsv}
            exportPrintablePdf={exportPrintablePdf}
          />
        )}

        {canRenderCurrentTab && activeTab === 'integrations' && (
          <IntegrationsTab
            integrations={integrations}
            erpApi={erpApi}
            showToast={showToast}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'notifications' && (
          <NotificationsTab
            notifications={notifications}
            unreadNotificationsCount={unreadNotificationsCount}
            erpApi={erpApi}
            fetchAllData={fetchAllData}
          />
        )}

        {canRenderCurrentTab && activeTab === 'store_settings' && (
          <AdminStoreSettingsPage erpApi={erpApi} fetchAllData={fetchAllData} />
        )}

        {canRenderCurrentTab && activeTab === 'support' && (
          <SupportTab
            socket={socket}
            adminUser={adminUser}
            settings={settings}
            employees={employees}
          />
        )}

        {canRenderCurrentTab && activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            setSettings={setSettings}
            handleSaveSettings={handleSaveSettings}
            savingSettings={savingSettings}
          />
        )}
      </Box>

      {/* Order Details Modal */}
      <Dialog
        open={Boolean(activeSelectedOrder)}
        onClose={() => setSelectedOrder(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          Order {activeSelectedOrder?.orderNumber}
        </DialogTitle>
        <DialogContent dividers>
          {activeSelectedOrder && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="body2">
                <strong>Source:</strong> {activeSelectedOrder.source}
              </Typography>
              <Typography variant="body2">
                <strong>Status:</strong> {activeSelectedOrder.status}
              </Typography>
              <Typography variant="body2">
                <strong>Customer:</strong> {activeSelectedOrder.customerSnapshot?.name} (
                {activeSelectedOrder.customerSnapshot?.phone})
              </Typography>
              <Typography variant="body2">
                <strong>Address:</strong> {activeSelectedOrder.customerSnapshot?.address}
              </Typography>
              <Typography variant="body2">
                <strong>Total Amount:</strong> ₹{activeSelectedOrder.totalAmount} (
                {activeSelectedOrder.paymentMethod} • {activeSelectedOrder.paymentStatus})
              </Typography>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle2" fontWeight={700}>
                Status Audit Trail
              </Typography>
              {(activeSelectedOrder.statusHistory || []).map((h, i) => (
                <Typography key={i} variant="caption" color="text.secondary">
                  • <strong>{h.status}</strong> by {h.by || 'System'} at{' '}
                  {h.at ? new Date(h.at).toLocaleString() : ''} {h.note ? `(${h.note})` : ''}
                </Typography>
              ))}
              {Array.isArray(activeSelectedOrder.deliveryLogs) &&
                activeSelectedOrder.deliveryLogs.length > 0 && (
                  <>
                    <Divider sx={{ my: 1 }} />
                    <Typography variant="subtitle2" fontWeight={700}>
                      Delivery Partner Logs
                    </Typography>
                    {activeSelectedOrder.deliveryLogs.map((l, idx) => (
                      <Typography key={idx} variant="caption" color="text.secondary">
                        • <strong>{l.stage}</strong> ({l.partnerName || 'Rider'}) —{' '}
                        {l.timestamp ? new Date(l.timestamp).toLocaleString() : ''}{' '}
                        {l.note ? `(${l.note})` : ''}
                      </Typography>
                    ))}
                  </>
                )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedOrder(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog
        open={rejectModal.open}
        onClose={() => setRejectModal({ open: false, order: null, reason: '' })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Reject Order {rejectModal.order?.orderNumber}
        </DialogTitle>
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
          <Button onClick={() => setRejectModal({ open: false, order: null, reason: '' })}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={handleConfirmReject}>
            Confirm Reject
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delivery Assignment Modal */}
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
                Registered Delivery Partners ({onlineDeliveryPartners.length} Online /{' '}
                {deliveryPartners.length} Total)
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
                Koi registered delivery partner nahi mila. Delivery Partner page se registration
                karwayein ya neeche Third-Party select karein.
              </Alert>
            ) : (
              <Stack spacing={1} sx={{ maxHeight: 240, overflowY: 'auto', pr: 0.5 }}>
                {deliveryPartners.map((partner) => {
                  const st = getPartnerOnlineState(partner);
                  const pId = String(partner._id || partner.id || '');
                  const hasRejectedThisOrder = modalOrderRejectedList.some(
                    (rej) =>
                      (rej.id && pId && rej.id === pId) ||
                      (rej.name &&
                        partner.name &&
                        rej.name.toLowerCase() === partner.name.toLowerCase())
                  );
                  const isSelected = deliveryModal.partnerId && pId === deliveryModal.partnerId;

                  return (
                    <Paper
                      key={pId || partner.phone}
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
                          {partner.phone} • {partner.vehicleType || 'Bike'}
                          {partner.vehicleNumber ? ` (${partner.vehicleNumber})` : ''} • Delivered:{' '}
                          {partner.totalDeliveredCount || 0}
                        </Typography>
                      </Box>

                      <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={!st.isOnline || hasRejectedThisOrder}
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
              Assignment &amp; Payout Details
            </Typography>
            <Select
              size="small"
              value={deliveryModal.mode}
              onChange={(e) => setDeliveryModal({ ...deliveryModal, mode: e.target.value })}
            >
              <MenuItem value="Self Delivery">Self Delivery (Registered Partner)</MenuItem>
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
              label="Rider Payout / Delivery Charge (₹)"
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