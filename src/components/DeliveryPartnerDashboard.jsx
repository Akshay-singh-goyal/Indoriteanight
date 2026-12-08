import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  Chip,
  TextField,
  MenuItem,
  Switch,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Tabs,
  Tab,
  Alert,
  Avatar,
  Badge,
  Tooltip,
} from '@mui/material';
import {
  PhoneCall,
  MessageCircle,
  BellRing,
  CheckCircle2,
  XCircle,
  Store,
  PackageCheck,
  MapPin,
  Flag,
  User,
  ShieldAlert,
  IndianRupee,
  Megaphone,
  History,
  Bike,
  Volume2,
  LogOut,
  Wifi,
  QrCode,
  Wallet,
  Copy,
  Lock,
} from 'lucide-react';
import QRCode from 'qrcode';
import { http, socket as sharedSocket, connectSocket } from '../services/api';

const PARTNER_STORAGE_KEY = 'tapri_delivery_partner_phone_v1';
const STORE_UPI_STORAGE_KEY = 'tapri_store_upi_id_v1';
const ADMIN_EMERGENCY_PHONE = '916263615262';

const RIDER_THEME = {
  canvas: '#FDF8F2',
  surface: '#FFFFFF',
  warmSurface: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412',
  primaryHover: '#7C2D12',
  accent: '#D97706',
  ink: '#29150A',
  inkMuted: '#6F4E37',
};

const ACTIVE_STAGES = [
  'Assigned',
  'Accepted',
  'ArrivedAtRestaurant',
  'PickedUp',
  'ReachedCustomer',
];

function normalizePhone10(value = '') {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

function getPartnerId(partner) {
  return String(partner?._id || partner?.id || '').trim();
}

function isPartnerOnline(partner) {
  if (!partner) return false;
  if (partner.isOnline === true || partner.isOnline === 'true') return true;
  if (partner.isOnline === false || partner.isOnline === 'false') return false;
  const raw = String(partner.onlineStatus || partner.status || '').trim().toLowerCase();
  return raw === 'online';
}

function getCustomerName(order) {
  return (
    order?.customerName ||
    order?.customerSnapshot?.name ||
    order?.customer?.name ||
    'Customer'
  );
}

function getCustomerPhone(order) {
  return (
    order?.customerPhone ||
    order?.customerSnapshot?.phone ||
    order?.customer?.phone ||
    ''
  );
}

function getCustomerAddress(order) {
  return (
    order?.deliveryAddress ||
    order?.customerSnapshot?.address ||
    order?.customer?.address ||
    'Address not available'
  );
}

function getCustomerArea(order) {
  return order?.area || order?.customerSnapshot?.area || order?.customer?.area || '';
}

function isCodOrder(order) {
  const pm = String(order?.paymentMethod || '').trim().toUpperCase();
  return pm === 'COD' || pm === 'CASH' || pm === 'CASH ON DELIVERY';
}

function getOrderCollectionType(order) {
  if (!isCodOrder(order)) return 'PREPAID';
  const ps = String(order?.paymentStatus || '').trim().toUpperCase();
  if (ps.includes('UPI') || ps.includes('QR')) return 'COD_UPI_QR';
  return 'COD_CASH';
}

function extractUpiId(rawValue) {
  if (!rawValue) return '';
  const match = String(rawValue).match(/[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+/);
  return match ? match[0] : '';
}

function unwrapResponseData(res) {
  return res?.data?.success !== undefined ? res.data : res?.data || res;
}

function playAlarmChime(audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    [880, 1174.66, 880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.35, now + idx * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.21);
    });

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([250, 120, 250]);
    }
  } catch {
    // ignore audio errors before user interaction
  }
}

export default function DeliveryPartnerDashboard() {
  const [partner, setPartner] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [loginPhone, setLoginPhone] = useState(() =>
    normalizePhone10(localStorage.getItem(PARTNER_STORAGE_KEY) || '')
  );

  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    alternatePhone: '',
    vehicleType: 'Bike',
    vehicleNumber: '',
    address: '',
    area: 'Vijay Nagar, Indore',
    upiId: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  const [activeOrders, setActiveOrders] = useState([]);
  const [historyOrders, setHistoryOrders] = useState([]);
  const [codSummary, setCodSummary] = useState(null);
  const [notices, setNotices] = useState([]);
  const [tabIndex, setTabIndex] = useState(0);
  const [socketConnected, setSocketConnected] = useState(false);

  const [storeBusinessName, setStoreBusinessName] = useState('Indori Night Tea');
  const [merchantUpiId, setMerchantUpiId] = useState(
    () =>
      import.meta?.env?.VITE_STORE_UPI_ID ||
      localStorage.getItem(STORE_UPI_STORAGE_KEY) ||
      ''
  );
  const [qrModalOrder, setQrModalOrder] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [upiCopied, setUpiCopied] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [bannerAlert, setBannerAlert] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const audioCtxRef = useRef(null);
  const statusUpdatingRef = useRef(false);

  const partnerId = getPartnerId(partner);
  const onlineNow = isPartnerOnline(partner);
  const hasIncompleteOrders = activeOrders.length > 0;
  const pendingIncomingOrder = activeOrders.find((o) => o.deliveryStage === 'Assigned');

  // Calculate COD collection summary (prefers backend codSummary if provided, otherwise computes from historyOrders)
  const codStats = useMemo(() => {
    if (codSummary && typeof codSummary === 'object') {
      return {
        totalCodCash: Number(codSummary.totalCodCash || 0),
        totalCodUpi: Number(codSummary.totalCodUpi || 0),
        totalCodAll: Number(codSummary.totalCodAll || 0),
        todayCodCash: Number(codSummary.todayCodCash || 0),
        todayCodAll: Number(codSummary.todayCodAll || 0),
        codOrdersCount: Number(codSummary.codOrdersCount || 0),
      };
    }

    const todayKey = new Date().toDateString();
    let totalCodCash = 0;
    let totalCodUpi = 0;
    let todayCodCash = 0;
    let todayCodAll = 0;
    let codOrdersCount = 0;

    for (const ord of historyOrders || []) {
      const isDelivered =
        ord.deliveryStage === 'Delivered' || String(ord.status || '').toLowerCase() === 'delivered';
      const assignedMatches =
        !ord.assignedPartnerId || !partnerId || String(ord.assignedPartnerId) === partnerId;
      if (!isDelivered || !assignedMatches || !isCodOrder(ord)) continue;

      const amt = Number(ord.totalAmount || 0);
      const kind = getOrderCollectionType(ord);
      const deliveredDate = new Date(
        ord.delivery?.deliveredAt || ord.updatedAt || ord.createdAt || Date.now()
      );
      const isToday = !Number.isNaN(deliveredDate.getTime()) && deliveredDate.toDateString() === todayKey;

      codOrdersCount += 1;
      if (kind === 'COD_UPI_QR') {
        totalCodUpi += amt;
      } else {
        totalCodCash += amt;
        if (isToday) todayCodCash += amt;
      }
      if (isToday) todayCodAll += amt;
    }

    const backendCash = Number(partner?.totalCodCollected || 0);
    const finalCash = Math.max(totalCodCash, backendCash);
    const finalUpi = Math.max(totalCodUpi, Number(partner?.totalCodUpiCollected || 0));

    return {
      totalCodCash: finalCash,
      totalCodUpi: finalUpi,
      totalCodAll: finalCash + finalUpi,
      todayCodCash,
      todayCodAll,
      codOrdersCount,
    };
  }, [codSummary, historyOrders, partnerId, partner?.totalCodCollected, partner?.totalCodUpiCollected]);

  useEffect(() => {
    if (!pendingIncomingOrder) return;

    playAlarmChime(audioCtxRef);
    const bellInterval = setInterval(() => {
      playAlarmChime(audioCtxRef);
    }, 1800);

    return () => clearInterval(bellInterval);
  }, [pendingIncomingOrder?._id]);

  // Fetch store UPI ID from storefront config (for COD QR payment)
  useEffect(() => {
    (async () => {
      try {
        const res = await http.get('/storefront');
        const data = unwrapResponseData(res);
        const cfg = data?.settings || data;
        if (cfg?.businessName) {
          setStoreBusinessName(cfg.businessName);
        }
        const foundUpi =
          extractUpiId(cfg?.upiId) ||
          extractUpiId(cfg?.paymentUpiId) ||
          extractUpiId(cfg?.bankDetails);
        if (foundUpi) {
          setMerchantUpiId(foundUpi);
          localStorage.setItem(STORE_UPI_STORAGE_KEY, foundUpi);
        }
      } catch {
        // fallback to partner/stored UPI
      }
    })();
  }, []);

  // Generate local QR code data URL without external service
  const activeQrUpiId = (merchantUpiId || partner?.upiId || '').trim();
  const qrUpiUri = qrModalOrder
    ? `upi://pay?pa=${encodeURIComponent(activeQrUpiId)}&pn=${encodeURIComponent(
        storeBusinessName
      )}&am=${encodeURIComponent(Number(qrModalOrder.totalAmount || 0))}&cu=INR&tn=${encodeURIComponent(
        `Order #${qrModalOrder.orderNumber}`
      )}`
    : '';

  useEffect(() => {
    let active = true;
    if (!qrModalOrder || !activeQrUpiId || !qrUpiUri) {
      setQrDataUrl('');
      return undefined;
    }

    QRCode.toDataURL(qrUpiUri, { width: 240, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [qrModalOrder, activeQrUpiId, qrUpiUri]);

  const loadPartnerDashboard = useCallback(async (pid) => {
    if (!pid) return;
    try {
      const res = await http.get(`/delivery-partners/${pid}/dashboard`);
      const data = unwrapResponseData(res);
      if (data?.success || data?.partner) {
        if (!statusUpdatingRef.current && data.partner) {
          setPartner(data.partner);
        }
        setActiveOrders(data.activeOrders || []);
        setHistoryOrders(data.historyOrders || []);
        setNotices(data.notices || []);
        if (data.codSummary) {
          setCodSummary(data.codSummary);
        }
      }
    } catch {
      // silent background sync failure
    }
  }, []);

  // Auto-login if phone stored in localStorage
  useEffect(() => {
    const saved = normalizePhone10(localStorage.getItem(PARTNER_STORAGE_KEY) || '');
    if (saved.length !== 10) return;

    (async () => {
      setLoading(true);
      try {
        const res = await http.get(`/delivery-partners/by-phone/${saved}`);
        const data = unwrapResponseData(res);
        const foundPartner = data?.partner || (data?._id ? data : null);
        if (foundPartner) {
          setPartner(foundPartner);
          await loadPartnerDashboard(getPartnerId(foundPartner));
        }
      } catch {
        // stay on login screen if not found
      } finally {
        setLoading(false);
      }
    })();
  }, [loadPartnerDashboard]);

  // Real-time shared Socket.IO connection
  useEffect(() => {
    if (!partnerId || !sharedSocket) return undefined;

    connectSocket?.();
    setSocketConnected(Boolean(sharedSocket.connected));

    const upsertActiveOrder = (incomingOrder) => {
      if (!incomingOrder?._id) return;
      const stage = incomingOrder.deliveryStage;
      const assignedToMe =
        String(incomingOrder.assignedPartnerId || incomingOrder.rider?.partnerId || '') ===
        partnerId;

      if (!assignedToMe || !ACTIVE_STAGES.includes(stage)) {
        setActiveOrders((prev) => prev.filter((o) => String(o._id) !== String(incomingOrder._id)));
        return;
      }

      setActiveOrders((prev) => {
        const exists = prev.some((o) => String(o._id) === String(incomingOrder._id));
        if (exists) {
          return prev.map((o) =>
            String(o._id) === String(incomingOrder._id) ? incomingOrder : o
          );
        }
        return [incomingOrder, ...prev];
      });
    };

    const handleConnect = () => {
      setSocketConnected(true);
      loadPartnerDashboard(partnerId);
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleOrderAssigned = (payload) => {
      if (String(payload?.partnerId || '') !== partnerId) return;
      if (payload?.order) {
        upsertActiveOrder(payload.order);
      }
      setTabIndex(0);
      playAlarmChime(audioCtxRef);
      loadPartnerDashboard(partnerId);
    };

    const handleOrdersUpdated = (updatedOrder) => {
      if (!updatedOrder?._id) return;
      const assignedToMe =
        String(updatedOrder.assignedPartnerId || updatedOrder.rider?.partnerId || '') ===
        partnerId;

      if (assignedToMe) {
        upsertActiveOrder(updatedOrder);
        if (updatedOrder.deliveryStage === 'Assigned') {
          setTabIndex(0);
          playAlarmChime(audioCtxRef);
        }
        if (updatedOrder.deliveryStage === 'Delivered') {
          loadPartnerDashboard(partnerId);
        }
      } else {
        setActiveOrders((prev) =>
          prev.filter((o) => String(o._id) !== String(updatedOrder._id))
        );
      }
    };

    const handleStageUpdated = (payload) => {
      if (payload?.order) {
        handleOrdersUpdated(payload.order);
      }
      if (getPartnerId(payload?.partner) === partnerId && !statusUpdatingRef.current) {
        setPartner(payload.partner);
        loadPartnerDashboard(partnerId);
      }
    };

    const handlePartnersUpdated = (payload) => {
      const updatedPartner = payload?.partner || payload;
      if (getPartnerId(updatedPartner) === partnerId && !statusUpdatingRef.current) {
        setPartner(updatedPartner);
      }
    };

    const handleNoticesUpdated = () => {
      loadPartnerDashboard(partnerId);
    };

    sharedSocket.on('connect', handleConnect);
    sharedSocket.on('disconnect', handleDisconnect);
    sharedSocket.on('delivery:order_assigned', handleOrderAssigned);
    sharedSocket.on('orders:updated', handleOrdersUpdated);
    sharedSocket.on('order:updated', handleOrdersUpdated);
    sharedSocket.on('delivery:stage_updated', handleStageUpdated);
    sharedSocket.on('delivery:partners_updated', handlePartnersUpdated);
    sharedSocket.on('delivery:notices_updated', handleNoticesUpdated);

    const fallbackTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPartnerDashboard(partnerId);
      }
    }, 8000);

    return () => {
      clearInterval(fallbackTimer);
      sharedSocket.off('connect', handleConnect);
      sharedSocket.off('disconnect', handleDisconnect);
      sharedSocket.off('delivery:order_assigned', handleOrderAssigned);
      sharedSocket.off('orders:updated', handleOrdersUpdated);
      sharedSocket.off('order:updated', handleOrdersUpdated);
      sharedSocket.off('delivery:stage_updated', handleStageUpdated);
      sharedSocket.off('delivery:partners_updated', handlePartnersUpdated);
      sharedSocket.off('delivery:notices_updated', handleNoticesUpdated);
    };
  }, [partnerId, loadPartnerDashboard]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const cleanPhone = normalizePhone10(loginPhone);
    if (cleanPhone.length !== 10) {
      setBannerAlert('Kripya valid 10-digit mobile number daalein.');
      return;
    }

    setBannerAlert('');
    setLoading(true);
    try {
      const res = await http.get(`/delivery-partners/by-phone/${cleanPhone}`);
      const data = unwrapResponseData(res);
      const foundPartner = data?.partner || (data?._id ? data : null);
      if (foundPartner) {
        localStorage.setItem(PARTNER_STORAGE_KEY, normalizePhone10(foundPartner.phone || cleanPhone));
        setPartner(foundPartner);
        await loadPartnerDashboard(getPartnerId(foundPartner));
      } else {
        throw new Error('Partner profile server se nahi mila.');
      }
    } catch (err) {
      setBannerAlert(
        err?.response?.data?.message ||
          err?.message ||
          'Number registered nahi mila. Neeche "New Registration" karein.'
      );
      setRegForm((p) => ({ ...p, phone: cleanPhone }));
      setAuthMode('register');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const cleanPhone = normalizePhone10(regForm.phone);
    if (cleanPhone.length !== 10) {
      setBannerAlert('Registration ke liye valid 10-digit mobile number zaroori hai.');
      return;
    }

    setBannerAlert('');
    setLoading(true);
    try {
      const res = await http.post('/delivery-partners/register', {
        ...regForm,
        phone: cleanPhone,
      });
      const data = unwrapResponseData(res);
      const createdPartner = data?.partner || (data?._id ? data : null);
      if (createdPartner) {
        localStorage.setItem(PARTNER_STORAGE_KEY, normalizePhone10(createdPartner.phone || cleanPhone));
        setPartner(createdPartner);
        await loadPartnerDashboard(getPartnerId(createdPartner));
      } else {
        throw new Error('Registration complete nahi ho paayi.');
      }
    } catch (err) {
      setBannerAlert(
        err?.response?.data?.message || err?.message || 'Registration fail ho gayi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleToggleOnline = async (nextChecked) => {
    const checked = typeof nextChecked === 'boolean' ? nextChecked : !onlineNow;

    if (!partnerId) {
      setBannerAlert('Partner ID missing hai. Profile -> Logout karke dubara login karein.');
      return;
    }

    if (statusUpdatingRef.current) return;

    if (!checked && activeOrders.length > 0) {
      setBannerAlert(
        `Aapke paas abhi ${activeOrders.length} active order pending/running hai. Jab tak saare orders complete nahi ho jaate, aap OFFLINE nahi ja sakte.`
      );
      return;
    }

    setBannerAlert('');
    setStatusNotice('');
    statusUpdatingRef.current = true;
    setStatusUpdating(true);
    playAlarmChime(audioCtxRef);

    const payload = {
      isOnline: Boolean(checked),
      onlineStatus: checked ? 'Online' : 'Offline',
    };

    try {
      let res;
      try {
        res = await http.patch(`/delivery-partners/${partnerId}/status`, payload);
      } catch (primaryErr) {
        if (primaryErr?.status === 404 || String(primaryErr?.message || '').includes('404')) {
          res = await http.patch(`/erp/delivery-partners/${partnerId}/status`, payload);
        } else {
          throw primaryErr;
        }
      }

      const data = unwrapResponseData(res);
      const updatedPartner =
        data?.partner ||
        data?.data?.partner ||
        (data?._id || data?.id ? data : null);

      if (data?.success === false) {
        throw new Error(data?.message || 'Status update reject ho gaya.');
      }

      setPartner((prev) => ({
        ...(prev || {}),
        ...(updatedPartner || {}),
        isOnline:
          updatedPartner?.isOnline !== undefined
            ? isPartnerOnline(updatedPartner)
            : Boolean(checked),
        onlineStatus: checked ? 'Online' : 'Offline',
      }));

      setStatusNotice(
        checked
          ? 'Ab aap ONLINE hain — naye orders receive karne ke liye ready!'
          : 'Ab aap OFFLINE hain.'
      );

      if (checked) {
        await loadPartnerDashboard(partnerId);
      }
    } catch (err) {
      setBannerAlert(
        err?.response?.data?.message || err?.message || 'Status update nahi ho paaya.'
      );
    } finally {
      statusUpdatingRef.current = false;
      setStatusUpdating(false);
    }
  };

  const handleStageUpdate = async (orderId, nextStage, extraBody = {}) => {
    if (!partnerId) return;
    setActionLoadingId(orderId);
    setBannerAlert('');
    try {
      const res = await http.patch(
        `/delivery-partners/${partnerId}/orders/${orderId}/stage`,
        { stage: nextStage, ...extraBody }
      );
      const data = unwrapResponseData(res);
      if (data?.success === false) {
        throw new Error(data?.message || 'Order status update fail hua.');
      }
      if (nextStage === 'Delivered') {
        setQrModalOrder(null);
      }
      await loadPartnerDashboard(partnerId);
    } catch (err) {
      setBannerAlert(
        err?.response?.data?.message || err?.message || 'Order status update fail hua.'
      );
    } finally {
      setActionLoadingId('');
    }
  };

  const handleRequestCustomerLocationWhatsApp = (order) => {
    const custPhone = getCustomerPhone(order);
    const custName = getCustomerName(order);
    const digits = normalizePhone10(custPhone);
    if (digits.length !== 10) {
      setBannerAlert('Customer ka valid 10-digit WhatsApp number available nahi hai.');
      return;
    }

    const msg =
      `Namaste ${custName}, main *${storeBusinessName}* se aapka delivery partner (${partner?.name || 'Rider'}) bol raha hoon. ` +
      `Aapka Order *#${order.orderNumber || ''}* lekar aa raha hoon. ` +
      `Kripya apni *Current Live Location* WhatsApp par share kar dein taaki main jaldi pahunch sakoon.`;

    const waUrl = `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleLogout = () => {
    if (hasIncompleteOrders) {
      setBannerAlert(
        `Aapke paas ${activeOrders.length} active order baaki hai. Pehle sabhi orders complete karein.`
      );
      setProfileOpen(false);
      return;
    }
    localStorage.removeItem(PARTNER_STORAGE_KEY);
    setPartner(null);
    setActiveOrders([]);
    setHistoryOrders([]);
    setCodSummary(null);
  };

  // ==================== REGISTRATION / LOGIN SCREEN ====================
  if (!partner) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          bgcolor: RIDER_THEME.canvas,
          py: 4,
          px: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: 480,
            p: { xs: 2.5, sm: 3.5 },
            borderRadius: 4,
            bgcolor: RIDER_THEME.surface,
            border: `1px solid ${RIDER_THEME.border}`,
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
            <Avatar sx={{ bgcolor: RIDER_THEME.primary }}>
              <Bike size={20} />
            </Avatar>
            <Box>
              <Typography variant="h6" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                {storeBusinessName} — Rider Portal
              </Typography>
              <Typography variant="caption" sx={{ color: RIDER_THEME.inkMuted }}>
                Delivery Partner Login &amp; Onboarding
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ mb: 2.5 }}>
            <Button
              fullWidth
              variant={authMode === 'login' ? 'contained' : 'outlined'}
              onClick={() => setAuthMode('login')}
              sx={{
                bgcolor: authMode === 'login' ? RIDER_THEME.primary : 'transparent',
                borderColor: RIDER_THEME.primary,
                color: authMode === 'login' ? '#FFF' : RIDER_THEME.primary,
                fontWeight: 800,
              }}
            >
              Partner Login
            </Button>
            <Button
              fullWidth
              variant={authMode === 'register' ? 'contained' : 'outlined'}
              onClick={() => setAuthMode('register')}
              sx={{
                bgcolor: authMode === 'register' ? RIDER_THEME.primary : 'transparent',
                borderColor: RIDER_THEME.primary,
                color: authMode === 'register' ? '#FFF' : RIDER_THEME.primary,
                fontWeight: 800,
              }}
            >
              New Registration
            </Button>
          </Stack>

          {bannerAlert && (
            <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
              {bannerAlert}
            </Alert>
          )}

          {authMode === 'login' ? (
            <Box component="form" onSubmit={handleLoginSubmit}>
              <Stack spacing={2}>
                <TextField
                  required
                  fullWidth
                  size="small"
                  label="Registered 10-Digit Mobile Number"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(normalizePhone10(e.target.value))}
                />
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  disabled={loading}
                  sx={{
                    bgcolor: RIDER_THEME.primary,
                    fontWeight: 800,
                    py: 1.1,
                    borderRadius: 2.5,
                    '&:hover': { bgcolor: RIDER_THEME.primaryHover },
                  }}
                >
                  {loading ? 'Checking...' : 'Open Rider Dashboard'}
                </Button>
              </Stack>
            </Box>
          ) : (
            <Box component="form" onSubmit={handleRegisterSubmit}>
              <Stack spacing={1.5}>
                <TextField
                  required
                  size="small"
                  label="Full Name"
                  value={regForm.name}
                  onChange={(e) => setRegForm((p) => ({ ...p, name: e.target.value }))}
                />
                <TextField
                  required
                  size="small"
                  label="10-Digit Mobile Number (WhatsApp)"
                  value={regForm.phone}
                  onChange={(e) =>
                    setRegForm((p) => ({ ...p, phone: normalizePhone10(e.target.value) }))
                  }
                />
                <Stack direction="row" spacing={1}>
                  <TextField
                    select
                    size="small"
                    label="Vehicle"
                    value={regForm.vehicleType}
                    onChange={(e) => setRegForm((p) => ({ ...p, vehicleType: e.target.value }))}
                    sx={{ width: '42%' }}
                  >
                    {['Bike', 'Scooter', 'EV', 'Cycle'].map((v) => (
                      <MenuItem key={v} value={v}>
                        {v}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    size="small"
                    label="Vehicle Number"
                    placeholder="MP09 AB 1234"
                    value={regForm.vehicleNumber}
                    onChange={(e) => setRegForm((p) => ({ ...p, vehicleNumber: e.target.value }))}
                    sx={{ flex: 1 }}
                  />
                </Stack>
                <TextField
                  required
                  multiline
                  rows={2}
                  size="small"
                  label="Complete Home Address (Indore)"
                  value={regForm.address}
                  onChange={(e) => setRegForm((p) => ({ ...p, address: e.target.value }))}
                />
                <TextField
                  size="small"
                  label="Preferred Zone (Vijay Nagar, Palasia, LIG...)"
                  value={regForm.area}
                  onChange={(e) => setRegForm((p) => ({ ...p, area: e.target.value }))}
                />
                <TextField
                  size="small"
                  label="UPI ID (For Payouts)"
                  placeholder="name@upi"
                  value={regForm.upiId}
                  onChange={(e) => setRegForm((p) => ({ ...p, upiId: e.target.value }))}
                />
                <Stack direction="row" spacing={1}>
                  <TextField
                    size="small"
                    label="Emergency Contact Name"
                    value={regForm.emergencyContactName}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, emergencyContactName: e.target.value }))
                    }
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    size="small"
                    label="Emergency Phone"
                    value={regForm.emergencyContactPhone}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))
                    }
                    sx={{ flex: 1 }}
                  />
                </Stack>

                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  disabled={loading}
                  sx={{
                    mt: 1,
                    bgcolor: RIDER_THEME.primary,
                    fontWeight: 800,
                    py: 1.15,
                    borderRadius: 2.5,
                    '&:hover': { bgcolor: RIDER_THEME.primaryHover },
                  }}
                >
                  {loading ? 'Registering...' : 'Complete Registration'}
                </Button>
              </Stack>
            </Box>
          )}
        </Paper>
      </Box>
    );
  }

  // ==================== MAIN RIDER DASHBOARD ====================
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: RIDER_THEME.canvas, pb: 5 }}>
      {/* Top Header */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.75, sm: 2.5 },
          borderRadius: 0,
          borderBottom: `1px solid ${RIDER_THEME.border}`,
          bgcolor: RIDER_THEME.surface,
        }}
      >
        <Box sx={{ maxWidth: 960, mx: 'auto' }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1.5}
          >
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Avatar sx={{ bgcolor: RIDER_THEME.primary, fontWeight: 800 }}>
                {partner.name?.[0]?.toUpperCase() || 'R'}
              </Avatar>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="subtitle1" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                    {partner.name}
                  </Typography>
                  <Chip
                    size="small"
                    icon={<Wifi size={12} />}
                    label={socketConnected ? 'Live' : 'Syncing'}
                    color={socketConnected ? 'success' : 'warning'}
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                  />
                </Stack>
                <Typography variant="caption" sx={{ color: RIDER_THEME.inkMuted }}>
                  {partner.vehicleType} {partner.vehicleNumber ? `• ${partner.vehicleNumber}` : ''} •
                  Delivered: {partner.totalDeliveredCount || 0} | Earned: ₹{partner.totalEarnings || 0} |
                  COD Cash: ₹{codStats.totalCodCash}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Button
                type="button"
                variant="outlined"
                disabled={statusUpdating}
                onClick={() => handleToggleOnline(!onlineNow)}
                sx={{
                  px: 1.25,
                  py: 0.35,
                  borderRadius: 99,
                  textTransform: 'none',
                  bgcolor: onlineNow ? '#DCFCE7' : '#FEE2E2',
                  borderColor: onlineNow ? '#86EFAC' : '#FCA5A5',
                  color: onlineNow ? '#166534' : '#991B1B',
                  '&:hover': {
                    bgcolor: onlineNow ? '#BBF7D0' : '#FECACA',
                    borderColor: onlineNow ? '#4ADE80' : '#F87171',
                  },
                }}
              >
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Switch
                    size="small"
                    color="success"
                    checked={onlineNow}
                    onChange={(e) => {
                      e.stopPropagation();
                      handleToggleOnline(e.target.checked);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <Typography variant="caption" fontWeight={800}>
                    {statusUpdating ? 'UPDATING...' : onlineNow ? 'ONLINE' : 'OFFLINE'}
                  </Typography>
                  {onlineNow && hasIncompleteOrders && (
                    <Tooltip title="Active orders complete karne tak locked">
                      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                        <Lock size={12} color="#166534" />
                      </Box>
                    </Tooltip>
                  )}
                </Stack>
              </Button>

              <Button
                size="small"
                variant="outlined"
                startIcon={<User size={15} />}
                onClick={() => setProfileOpen(true)}
                sx={{
                  borderColor: RIDER_THEME.border,
                  color: RIDER_THEME.ink,
                  fontWeight: 700,
                  borderRadius: 2,
                }}
              >
                Profile
              </Button>

              <Button
                size="small"
                variant="contained"
                color="error"
                startIcon={<ShieldAlert size={15} />}
                onClick={() => setEmergencyOpen(true)}
                sx={{ fontWeight: 800, borderRadius: 2 }}
              >
                Emergency
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Paper>

      <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 1.5, sm: 2.5 }, pt: 2 }}>
        {/* Summary Cards: COD Cash Collected, COD UPI QR, Earnings, Deliveries */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
            gap: 1.25,
            mb: 2,
          }}
        >
          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              borderRadius: 3,
              bgcolor: '#FFFBEB',
              border: '1px solid #FDE68A',
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.4 }}>
              <Wallet size={15} color="#B45309" />
              <Typography variant="caption" fontWeight={800} sx={{ color: '#92400E' }}>
                COD Cash Liya
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={900} sx={{ color: '#78350F', lineHeight: 1.15 }}>
              ₹{codStats.totalCodCash.toLocaleString('en-IN')}
            </Typography>
            <Typography variant="caption" sx={{ color: '#92400E' }}>
              Aaj: ₹{codStats.todayCodCash.toLocaleString('en-IN')}
            </Typography>
          </Paper>

          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              borderRadius: 3,
              bgcolor: '#EFF6FF',
              border: '1px solid #BFDBFE',
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.4 }}>
              <QrCode size={15} color="#1D4ED8" />
              <Typography variant="caption" fontWeight={800} sx={{ color: '#1E40AF' }}>
                COD via UPI QR
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={900} sx={{ color: '#1E3A8A', lineHeight: 1.15 }}>
              ₹{codStats.totalCodUpi.toLocaleString('en-IN')}
            </Typography>
            <Typography variant="caption" sx={{ color: '#1E40AF' }}>
              Total COD: ₹{codStats.totalCodAll.toLocaleString('en-IN')}
            </Typography>
          </Paper>

          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              borderRadius: 3,
              bgcolor: '#ECFDF5',
              border: '1px solid #A7F3D0',
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.4 }}>
              <IndianRupee size={15} color="#047857" />
              <Typography variant="caption" fontWeight={800} sx={{ color: '#065F46' }}>
                Your Earnings
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={900} sx={{ color: '#064E3B', lineHeight: 1.15 }}>
              ₹{Number(partner.totalEarnings || 0).toLocaleString('en-IN')}
            </Typography>
            <Typography variant="caption" sx={{ color: '#065F46' }}>
              Rider Payout Total
            </Typography>
          </Paper>

          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              borderRadius: 3,
              bgcolor: RIDER_THEME.surface,
              border: `1px solid ${RIDER_THEME.border}`,
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.4 }}>
              <PackageCheck size={15} color={RIDER_THEME.primary} />
              <Typography variant="caption" fontWeight={800} sx={{ color: RIDER_THEME.inkMuted }}>
                Delivered Orders
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={900} sx={{ color: RIDER_THEME.ink, lineHeight: 1.15 }}>
              {partner.totalDeliveredCount || 0}
            </Typography>
            <Typography variant="caption" sx={{ color: RIDER_THEME.inkMuted }}>
              COD Orders: {codStats.codOrdersCount}
            </Typography>
          </Paper>
        </Box>

        {/* Incoming Order Ringing Bell Banner */}
        {pendingIncomingOrder && (
          <Paper
            elevation={3}
            sx={{
              p: 2,
              mb: 2,
              borderRadius: 3,
              bgcolor: '#FEF3C7',
              border: '2px solid #D97706',
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={1.5}
            >
              <Stack direction="row" spacing={1.25} alignItems="center">
                <BellRing size={26} color="#9A3412" />
                <Box>
                  <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#7C2D12' }}>
                    Naya Order Aaya Hai! (#{pendingIncomingOrder.orderNumber})
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#92400E' }}>
                    Customer: <strong>{getCustomerName(pendingIncomingOrder)}</strong> • Your
                    Payout: <strong>₹{pendingIncomingOrder.riderPayout || 30}</strong>
                  </Typography>
                </Box>
              </Stack>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Volume2 size={15} />}
                  onClick={() => playAlarmChime(audioCtxRef)}
                  sx={{ borderColor: '#9A3412', color: '#9A3412', fontWeight: 700 }}
                >
                  Test Bell
                </Button>
                <Button
                  variant="contained"
                  color="success"
                  startIcon={<CheckCircle2 size={16} />}
                  disabled={actionLoadingId === pendingIncomingOrder._id}
                  onClick={() => handleStageUpdate(pendingIncomingOrder._id, 'Accepted')}
                  sx={{ fontWeight: 800 }}
                >
                  Accept Order
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<XCircle size={16} />}
                  disabled={actionLoadingId === pendingIncomingOrder._id}
                  onClick={() => handleStageUpdate(pendingIncomingOrder._id, 'Rejected')}
                  sx={{ fontWeight: 800 }}
                >
                  Reject
                </Button>
              </Stack>
            </Stack>
          </Paper>
        )}

        {!onlineNow && (
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>
            Aap abhi <strong>OFFLINE</strong> hain. Naye orders receive karne ke liye upar se{' '}
            <strong>ONLINE</strong> switch on karein.
          </Alert>
        )}

        {onlineNow && hasIncompleteOrders && (
          <Alert severity="warning" icon={<Lock size={18} />} sx={{ mb: 2, borderRadius: 2.5 }}>
            <strong>Offline Lock Active:</strong> Aapke paas abhi{' '}
            <strong>{activeOrders.length}</strong> active order hai. Jab tak saare orders complete
            nahi ho jaate, aap OFFLINE nahi ja sakte.
          </Alert>
        )}

        {statusNotice && (
          <Alert
            severity="success"
            sx={{ mb: 2, borderRadius: 2.5 }}
            onClose={() => setStatusNotice('')}
          >
            {statusNotice}
          </Alert>
        )}

        {bannerAlert && (
          <Alert
            severity="error"
            sx={{ mb: 2, borderRadius: 2.5 }}
            onClose={() => setBannerAlert('')}
          >
            {bannerAlert}
          </Alert>
        )}

        {/* Navigation Tabs */}
        <Paper
          elevation={0}
          sx={{
            mb: 2,
            borderRadius: 3,
            bgcolor: RIDER_THEME.surface,
            border: `1px solid ${RIDER_THEME.border}`,
          }}
        >
          <Tabs
            value={tabIndex}
            onChange={(_, val) => setTabIndex(val)}
            variant="fullWidth"
            textColor="inherit"
            TabIndicatorProps={{ style: { backgroundColor: RIDER_THEME.primary } }}
          >
            <Tab
              label={
                <Badge badgeContent={activeOrders.length} color="warning">
                  <Typography variant="body2" fontWeight={800}>
                    Active Orders
                  </Typography>
                </Badge>
              }
            />
            <Tab
              icon={<Megaphone size={15} />}
              iconPosition="start"
              label={
                <Typography variant="body2" fontWeight={800}>
                  Noticeboard ({notices.length})
                </Typography>
              }
            />
            <Tab
              icon={<History size={15} />}
              iconPosition="start"
              label={
                <Typography variant="body2" fontWeight={800}>
                  Order History ({historyOrders.length})
                </Typography>
              }
            />
          </Tabs>
        </Paper>

        {/* TAB 0: ACTIVE ASSIGNED ORDERS */}
        {tabIndex === 0 && (
          <Stack spacing={2}>
            {activeOrders.length === 0 ? (
              <Paper
                elevation={0}
                sx={{
                  p: 4,
                  textAlign: 'center',
                  borderRadius: 3.5,
                  bgcolor: RIDER_THEME.surface,
                  border: `1px solid ${RIDER_THEME.border}`,
                }}
              >
                <Typography variant="subtitle1" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                  Abhi koi active order assigned nahi hai
                </Typography>
                <Typography variant="body2" sx={{ color: RIDER_THEME.inkMuted, mt: 0.5 }}>
                  Online rahein—admin assign karte hi bell bajegi aur poori order details yahan
                  bina refresh ke live aa jayengi.
                </Typography>
              </Paper>
            ) : (
              activeOrders.map((order) => {
                const stage = order.deliveryStage || 'Assigned';
                const busy = actionLoadingId === order._id;
                const custName = getCustomerName(order);
                const custPhone = getCustomerPhone(order);
                const custAddress = getCustomerAddress(order);
                const custArea = getCustomerArea(order);
                const codOrder = isCodOrder(order);

                return (
                  <Paper
                    key={order._id}
                    elevation={0}
                    sx={{
                      p: { xs: 2, sm: 2.5 },
                      borderRadius: 3.5,
                      bgcolor: RIDER_THEME.surface,
                      border: `1.5px solid ${
                        stage === 'Assigned' ? RIDER_THEME.accent : RIDER_THEME.border
                      }`,
                    }}
                  >
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1}
                      sx={{ mb: 1.5 }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="h6" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                          Order #{order.orderNumber}
                        </Typography>
                        <Chip
                          size="small"
                          label={stage}
                          sx={{
                            fontWeight: 800,
                            bgcolor: RIDER_THEME.warmSurface,
                            color: RIDER_THEME.primary,
                            border: `1px solid ${RIDER_THEME.border}`,
                          }}
                        />
                      </Stack>

                      <Chip
                        icon={<IndianRupee size={14} />}
                        label={`Your Delivery Earning: ₹${order.riderPayout || 30}`}
                        sx={{
                          bgcolor: '#DCFCE7',
                          color: '#166534',
                          fontWeight: 800,
                          fontSize: '0.8rem',
                        }}
                      />
                    </Stack>

                    <Divider sx={{ borderColor: RIDER_THEME.border, mb: 1.5 }} />

                    <Paper
                      elevation={0}
                      sx={{
                        p: 1.5,
                        mb: 1.75,
                        borderRadius: 2.5,
                        bgcolor: RIDER_THEME.warmSurface,
                        border: `1px solid ${RIDER_THEME.border}`,
                      }}
                    >
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        justifyContent="space-between"
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                        spacing={1.5}
                      >
                        <Box>
                          <Typography
                            variant="subtitle1"
                            fontWeight={800}
                            sx={{ color: RIDER_THEME.ink }}
                          >
                            {custName}
                          </Typography>
                          <Typography variant="body2" sx={{ color: RIDER_THEME.inkMuted }}>
                            Phone: <strong>{custPhone || 'Not available'}</strong>
                          </Typography>
                          <Typography variant="body2" sx={{ color: RIDER_THEME.ink, mt: 0.4 }}>
                            Address: {custAddress}
                            {custArea ? ` (${custArea})` : ''}
                          </Typography>
                          {order.cookingInstructions && (
                            <Typography
                              variant="caption"
                              sx={{ color: RIDER_THEME.primary, fontWeight: 700 }}
                            >
                              Note: {order.cookingInstructions}
                            </Typography>
                          )}
                        </Box>

                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          {custPhone && (
                            <Button
                              size="small"
                              variant="contained"
                              component="a"
                              href={`tel:${custPhone}`}
                              startIcon={<PhoneCall size={15} />}
                              sx={{
                                bgcolor: RIDER_THEME.primary,
                                fontWeight: 800,
                                borderRadius: 2,
                                '&:hover': { bgcolor: RIDER_THEME.primaryHover },
                              }}
                            >
                              Call Customer
                            </Button>
                          )}

                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<MessageCircle size={15} />}
                            onClick={() => handleRequestCustomerLocationWhatsApp(order)}
                            sx={{
                              bgcolor: '#15803D',
                              fontWeight: 800,
                              borderRadius: 2,
                              '&:hover': { bgcolor: '#166534' },
                            }}
                          >
                            Want Customer Live Location on WhatsApp
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>

                    <Box sx={{ mb: 2 }}>
                      <Typography
                        variant="subtitle2"
                        fontWeight={800}
                        sx={{ color: RIDER_THEME.ink, mb: 0.75 }}
                      >
                        Order Items &amp; Payment Collection
                      </Typography>
                      <Stack spacing={0.5} sx={{ mb: 1 }}>
                        {(order.items || []).map((it, idx) => (
                          <Stack
                            key={idx}
                            direction="row"
                            justifyContent="space-between"
                            sx={{
                              px: 1.25,
                              py: 0.6,
                              borderRadius: 1.5,
                              bgcolor: '#FAF5EE',
                            }}
                          >
                            <Typography variant="body2" fontWeight={700}>
                              {it.qty} × {it.name}
                            </Typography>
                            <Typography variant="body2" fontWeight={700}>
                              ₹{Number(it.price || 0) * Number(it.qty || 1)}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>

                      {codOrder ? (
                        <Paper
                          elevation={0}
                          sx={{
                            p: 1.5,
                            borderRadius: 2.5,
                            bgcolor: '#FFFBEB',
                            border: '1.5px solid #F59E0B',
                          }}
                        >
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            justifyContent="space-between"
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            spacing={1}
                          >
                            <Box>
                              <Typography variant="body2" fontWeight={800} sx={{ color: '#92400E' }}>
                                CASH ON DELIVERY (COD) — Collect ₹{order.totalAmount}
                              </Typography>
                              <Typography variant="caption" sx={{ color: '#78350F' }}>
                                Customer chahe toh UPI QR Code scan karke online pay kare ya Cash de.
                              </Typography>
                            </Box>

                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<QrCode size={16} />}
                              onClick={() => {
                                setUpiCopied(false);
                                setQrModalOrder(order);
                              }}
                              sx={{
                                bgcolor: '#1D4ED8',
                                fontWeight: 800,
                                borderRadius: 2,
                                flexShrink: 0,
                                '&:hover': { bgcolor: '#1E40AF' },
                              }}
                            >
                              Show UPI QR Code
                            </Button>
                          </Stack>
                        </Paper>
                      ) : (
                        <Alert severity="success" sx={{ borderRadius: 2 }}>
                          <strong>ONLINE / UPI ORDER (₹{order.totalAmount}):</strong> Payment mode{' '}
                          {order.paymentMethod} ({order.paymentStatus || 'Check with Admin'}).
                        </Alert>
                      )}
                    </Box>

                    <Box>
                      <Typography
                        variant="caption"
                        fontWeight={800}
                        sx={{ color: RIDER_THEME.inkMuted, display: 'block', mb: 1 }}
                      >
                        Delivery Stage Actions (Customer &amp; Admin ko live dikhega)
                      </Typography>

                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        {stage === 'Assigned' && (
                          <>
                            <Button
                              variant="contained"
                              color="success"
                              startIcon={<CheckCircle2 size={16} />}
                              disabled={busy}
                              onClick={() => handleStageUpdate(order._id, 'Accepted')}
                              sx={{ fontWeight: 800, borderRadius: 2 }}
                            >
                              1. Accept Order
                            </Button>
                            <Button
                              variant="outlined"
                              color="error"
                              startIcon={<XCircle size={16} />}
                              disabled={busy}
                              onClick={() => handleStageUpdate(order._id, 'Rejected')}
                              sx={{ fontWeight: 800, borderRadius: 2 }}
                            >
                              Reject Order
                            </Button>
                          </>
                        )}

                        {stage === 'Accepted' && (
                          <Button
                            variant="contained"
                            startIcon={<Store size={16} />}
                            disabled={busy}
                            onClick={() => handleStageUpdate(order._id, 'ArrivedAtRestaurant')}
                            sx={{
                              bgcolor: RIDER_THEME.primary,
                              fontWeight: 800,
                              borderRadius: 2,
                            }}
                          >
                            2. Arrived at Kitchen / Restaurant
                          </Button>
                        )}

                        {stage === 'ArrivedAtRestaurant' && (
                          <Button
                            variant="contained"
                            startIcon={<PackageCheck size={16} />}
                            disabled={busy}
                            onClick={() => handleStageUpdate(order._id, 'PickedUp')}
                            sx={{
                              bgcolor: RIDER_THEME.accent,
                              color: RIDER_THEME.ink,
                              fontWeight: 800,
                              borderRadius: 2,
                            }}
                          >
                            3. Order Picked Up
                          </Button>
                        )}

                        {stage === 'PickedUp' && (
                          <Button
                            variant="contained"
                            startIcon={<MapPin size={16} />}
                            disabled={busy}
                            onClick={() => handleStageUpdate(order._id, 'ReachedCustomer')}
                            sx={{
                              bgcolor: '#1D4ED8',
                              fontWeight: 800,
                              borderRadius: 2,
                            }}
                          >
                            4. Reached Customer Location
                          </Button>
                        )}

                        {stage === 'ReachedCustomer' &&
                          (codOrder ? (
                            <>
                              <Button
                                variant="contained"
                                color="success"
                                startIcon={<Wallet size={16} />}
                                disabled={busy}
                                onClick={() =>
                                  handleStageUpdate(order._id, 'Delivered', {
                                    note: `Cash Collected (₹${order.totalAmount})`,
                                    paymentCollectionMethod: 'CASH',
                                  })
                                }
                                sx={{ fontWeight: 800, borderRadius: 2 }}
                              >
                                Cash Collected (₹{order.totalAmount}) &amp; Deliver
                              </Button>

                              <Button
                                variant="contained"
                                startIcon={<QrCode size={16} />}
                                disabled={busy}
                                onClick={() => {
                                  setUpiCopied(false);
                                  setQrModalOrder(order);
                                }}
                                sx={{
                                  bgcolor: '#1D4ED8',
                                  fontWeight: 800,
                                  borderRadius: 2,
                                  '&:hover': { bgcolor: '#1E40AF' },
                                }}
                              >
                                Pay via UPI QR Code
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="contained"
                              color="success"
                              startIcon={<Flag size={16} />}
                              disabled={busy}
                              onClick={() => handleStageUpdate(order._id, 'Delivered')}
                              sx={{ fontWeight: 800, borderRadius: 2 }}
                            >
                              5. Mark Order Delivered
                            </Button>
                          ))}
                      </Stack>
                    </Box>
                  </Paper>
                );
              })
            )}
          </Stack>
        )}

        {/* TAB 1: NOTICEBOARD */}
        {tabIndex === 1 && (
          <Stack spacing={1.5}>
            {notices.length === 0 ? (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  textAlign: 'center',
                  borderRadius: 3,
                  bgcolor: RIDER_THEME.surface,
                  border: `1px solid ${RIDER_THEME.border}`,
                }}
              >
                <Typography variant="body2" sx={{ color: RIDER_THEME.inkMuted }}>
                  Abhi koi active incentive ya notice post nahi hai.
                </Typography>
              </Paper>
            ) : (
              notices.map((n) => (
                <Paper
                  key={n._id}
                  elevation={0}
                  sx={{
                    p: 2,
                    borderRadius: 3,
                    bgcolor: RIDER_THEME.surface,
                    border: `1px solid ${RIDER_THEME.border}`,
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 0.75 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip
                        size="small"
                        label={n.badge || 'Incentive'}
                        sx={{
                          bgcolor: '#FEF3C7',
                          color: RIDER_THEME.primary,
                          fontWeight: 800,
                        }}
                      />
                      <Typography variant="subtitle1" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                        {n.title}
                      </Typography>
                    </Stack>
                    {Number(n.bonusAmount) > 0 && (
                      <Chip
                        size="small"
                        label={`Bonus +₹${n.bonusAmount}`}
                        sx={{ bgcolor: '#DCFCE7', color: '#166534', fontWeight: 800 }}
                      />
                    )}
                  </Stack>
                  <Typography variant="body2" sx={{ color: RIDER_THEME.inkMuted }}>
                    {n.message}
                  </Typography>
                </Paper>
              ))
            )}
          </Stack>
        )}

        {/* TAB 2: ORDER HISTORY & COD COLLECTION DETAILS */}
        {tabIndex === 2 && (
          <Stack spacing={1.5}>
            <Paper
              elevation={0}
              sx={{
                p: 1.75,
                borderRadius: 3,
                bgcolor: '#FFFBEB',
                border: '1px solid #FDE68A',
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={1}
              >
                <Box>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#92400E' }}>
                    COD Payment Collection Summary ({codStats.codOrdersCount} COD orders)
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#78350F' }}>
                    Cash in Hand: <strong>₹{codStats.totalCodCash}</strong> • UPI QR:{' '}
                    <strong>₹{codStats.totalCodUpi}</strong> • Aaj Total COD:{' '}
                    <strong>₹{codStats.todayCodAll}</strong>
                  </Typography>
                </Box>
                <Chip
                  icon={<Wallet size={14} />}
                  label={`Total COD Liya: ₹${codStats.totalCodAll}`}
                  sx={{ bgcolor: '#FEF3C7', color: '#78350F', fontWeight: 800 }}
                />
              </Stack>
            </Paper>

            {historyOrders.length === 0 ? (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  textAlign: 'center',
                  borderRadius: 3,
                  bgcolor: RIDER_THEME.surface,
                  border: `1px solid ${RIDER_THEME.border}`,
                }}
              >
                <Typography variant="body2" sx={{ color: RIDER_THEME.inkMuted }}>
                  Abhi tak koi completed order history nahi hai.
                </Typography>
              </Paper>
            ) : (
              historyOrders.map((h) => {
                const collectionType = getOrderCollectionType(h);
                const orderAmount = Number(h.totalAmount || 0);
                return (
                  <Paper
                    key={h._id}
                    elevation={0}
                    sx={{
                      p: 1.75,
                      borderRadius: 3,
                      bgcolor: RIDER_THEME.surface,
                      border: `1px solid ${RIDER_THEME.border}`,
                    }}
                  >
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1}
                    >
                      <Box>
                        <Typography variant="subtitle2" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                          Order #{h.orderNumber} — {getCustomerName(h)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: RIDER_THEME.inkMuted }}>
                          {getCustomerAddress(h)} • Stage: {h.deliveryStage}
                        </Typography>
                      </Box>

                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                        {collectionType === 'COD_CASH' && (
                          <Chip
                            size="small"
                            icon={<Wallet size={13} />}
                            label={`COD Cash Liya: ₹${orderAmount}`}
                            sx={{ bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 800 }}
                          />
                        )}
                        {collectionType === 'COD_UPI_QR' && (
                          <Chip
                            size="small"
                            icon={<QrCode size={13} />}
                            label={`COD UPI QR: ₹${orderAmount}`}
                            sx={{ bgcolor: '#DBEAFE', color: '#1E40AF', fontWeight: 800 }}
                          />
                        )}
                        {collectionType === 'PREPAID' && (
                          <Chip
                            size="small"
                            label={`Online Paid: ₹${orderAmount}`}
                            sx={{ bgcolor: '#F3F4F6', color: '#374151', fontWeight: 700 }}
                          />
                        )}
                        <Chip
                          size="small"
                          label={`Payout ₹${h.riderPayout || 30}`}
                          sx={{ bgcolor: '#DCFCE7', color: '#166534', fontWeight: 800 }}
                        />
                      </Stack>
                    </Stack>
                  </Paper>
                );
              })
            )}
          </Stack>
        )}
      </Box>

      {/* COD UPI QR CODE PAYMENT DIALOG */}
      <Dialog
        open={Boolean(qrModalOrder)}
        onClose={() => setQrModalOrder(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800, color: RIDER_THEME.ink }}>
          Scan &amp; Pay (UPI QR) — #{qrModalOrder?.orderNumber}
        </DialogTitle>
        <DialogContent dividers>
          {qrModalOrder && (
            <Stack spacing={1.75} alignItems="center">
              <Chip
                label={`Payable Amount: ₹${qrModalOrder.totalAmount}`}
                sx={{
                  bgcolor: '#DCFCE7',
                  color: '#166534',
                  fontWeight: 800,
                  fontSize: '0.95rem',
                  px: 1,
                }}
              />

              {qrDataUrl ? (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    borderRadius: 3,
                    bgcolor: '#FFFFFF',
                    border: `1.5px solid ${RIDER_THEME.border}`,
                    textAlign: 'center',
                  }}
                >
                  <Box
                    component="img"
                    src={qrDataUrl}
                    alt="UPI Payment QR Code"
                    sx={{ width: 220, height: 220, display: 'block', mx: 'auto' }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: RIDER_THEME.inkMuted, mt: 0.75, display: 'block' }}
                  >
                    GPay / PhonePe / Paytm se scan karein
                  </Typography>
                </Paper>
              ) : (
                <Alert severity="warning" sx={{ width: '100%' }}>
                  Store UPI ID set nahi hai. Neeche valid UPI ID daalein QR generate karne ke liye.
                </Alert>
              )}

              <Stack direction="row" spacing={1} sx={{ width: '100%' }} alignItems="center">
                <TextField
                  fullWidth
                  size="small"
                  label="Merchant / Store UPI ID"
                  placeholder="merchant@upi"
                  value={merchantUpiId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMerchantUpiId(val);
                    localStorage.setItem(STORE_UPI_STORAGE_KEY, val);
                  }}
                />
                {activeQrUpiId && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Copy size={14} />}
                    onClick={() => {
                      navigator.clipboard?.writeText(activeQrUpiId);
                      setUpiCopied(true);
                    }}
                    sx={{ whiteSpace: 'nowrap', fontWeight: 700 }}
                  >
                    {upiCopied ? 'Copied' : 'Copy'}
                  </Button>
                )}
              </Stack>

              <Alert severity="info" sx={{ width: '100%', fontSize: '0.8rem' }}>
                Customer ke payment karne ke baad payment screenshot/confirmation check karke neeche button dabayein.
              </Alert>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={() => setQrModalOrder(null)}>Close</Button>
          {qrModalOrder && (
            <Button
              variant="contained"
              color="success"
              disabled={actionLoadingId === qrModalOrder._id}
              startIcon={<CheckCircle2 size={16} />}
              onClick={() =>
                handleStageUpdate(qrModalOrder._id, 'Delivered', {
                  note: `Online Payment Received via UPI QR (₹${qrModalOrder.totalAmount})`,
                  paymentCollectionMethod: 'UPI_QR',
                })
              }
              sx={{ fontWeight: 800 }}
            >
              Online Payment Received &amp; Deliver
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* VIEW PROFILE DIALOG */}
      <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Delivery Partner Profile</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1}>
            <Typography variant="body2">
              <strong>Name:</strong> {partner.name}
            </Typography>
            <Typography variant="body2">
              <strong>Phone:</strong> {partner.phone}
            </Typography>
            <Typography variant="body2">
              <strong>Vehicle:</strong> {partner.vehicleType} ({partner.vehicleNumber || 'N/A'})
            </Typography>
            <Typography variant="body2">
              <strong>Address:</strong> {partner.address}
            </Typography>
            <Typography variant="body2">
              <strong>Zone:</strong> {partner.area}
            </Typography>
            <Typography variant="body2">
              <strong>UPI ID:</strong> {partner.upiId || 'Not added'}
            </Typography>
            <Typography variant="body2">
              <strong>Total Deliveries:</strong> {partner.totalDeliveredCount || 0}
            </Typography>
            <Typography variant="body2">
              <strong>Total Earnings:</strong> ₹{partner.totalEarnings || 0}
            </Typography>
            <Typography variant="body2">
              <strong>COD Cash Collected:</strong> ₹{codStats.totalCodCash} (Aaj: ₹{codStats.todayCodCash})
            </Typography>
            <Typography variant="body2">
              <strong>COD via UPI QR:</strong> ₹{codStats.totalCodUpi}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            color="error"
            startIcon={<LogOut size={15} />}
            disabled={hasIncompleteOrders}
            onClick={handleLogout}
          >
            {hasIncompleteOrders ? 'Complete Orders to Logout' : 'Logout'}
          </Button>
          <Button onClick={() => setProfileOpen(false)} sx={{ fontWeight: 800 }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* EMERGENCY CALL DIALOG */}
      <Dialog open={emergencyOpen} onClose={() => setEmergencyOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800, color: '#B91C1C' }}>
          Emergency Assistance (SOS)
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Button
              fullWidth
              variant="contained"
              color="error"
              component="a"
              href="tel:112"
              startIcon={<PhoneCall size={16} />}
              sx={{ fontWeight: 800 }}
            >
              Call Police / Ambulance (112)
            </Button>

            <Button
              fullWidth
              variant="contained"
              component="a"
              href={`tel:${ADMIN_EMERGENCY_PHONE}`}
              startIcon={<PhoneCall size={16} />}
              sx={{ bgcolor: RIDER_THEME.primary, fontWeight: 800 }}
            >
              Call Tapri Admin Support
            </Button>

            {partner.emergencyContactPhone && (
              <Button
                fullWidth
                variant="outlined"
                color="error"
                component="a"
                href={`tel:${partner.emergencyContactPhone}`}
                startIcon={<PhoneCall size={16} />}
                sx={{ fontWeight: 800 }}
              >
                Call Family ({partner.emergencyContactName || partner.emergencyContactPhone})
              </Button>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEmergencyOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}