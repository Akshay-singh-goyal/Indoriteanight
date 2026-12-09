import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Button,
  TextField,
  Chip,
  Drawer,
  IconButton,
  Badge,
  Snackbar,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  RadioGroup,
  FormControlLabel,
  Radio,
  Checkbox,
  Divider,
  CircularProgress,
  Paper,
  Stack,
  Grid,
  Card,
  CardContent,
  CardMedia,
  InputAdornment,
  MenuItem,
  LinearProgress,
} from '@mui/material';
import {
  ShoppingBag,
  Add,
  Remove,
  Search,
  AccessTime,
  CheckCircle,
  LocalCafe,
  TrackChanges,
  DeliveryDining,
  HourglassTop,
  WhatsApp,
  LocalOffer,
  DeleteOutline,
  History,
  Schedule,
  Phone,
  Lock,
  LockOpen,
  EventAvailable,
  Cancel,
} from '@mui/icons-material';
import { erpApi, http, socket, connectSocket } from '../services/api';
import BannerAndStoriesSection from '../components/BannerAndStoriesSection';
import DirectUpiPaymentModal from '../components/DirectUpiPaymentModal';
import StoreFooter from '../components/StoreFooter';
import RefundPolicyPage from './RefundPolicyPage';
import CustomerOrderTrackerBox from '../components/CustomerOrderTrackerBox';

const MIN_ORDER_SUBTOTAL = 120;
const TIP_PRESETS = [0, 10, 20, 30, 50];
const CANCEL_REASON_PRESETS = [
  'Galti se order ho gaya',
  'Delivery time zyada lag raha hai',
  'Items ya address change karna hai',
  'Abhi order nahi chahiye',
];
const CART_STORAGE_KEY = 'ck_customer_cart_v1';
const CUSTOMER_PROFILE_STORAGE_KEY = 'ck_customer_profile_v1';
const LAST_ORDER_STORAGE_KEY = 'ck_last_order_number_v1';
const ACTIVE_ORDER_STORAGE_KEY = 'ck_active_order_number_v1';
const ORDER_HISTORY_STORAGE_KEY = 'ck_order_history_v1';

// Chai & Kulhad Color Palette
const CHAI_THEME = {
  bgCanvas: '#FDF8F2',
  surface: '#FFFFFF',
  surfaceWarm: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412', // Deep Masala Chai Terracotta
  primaryHover: '#7C2D12',
  secondary: '#D97706', // Kulhad & Gur Amber
  ink: '#29150A', // Roasted Tea Espresso
  inkMuted: '#6F4E37', // Cinnamon / Cardamom Slate
  badgeVegBg: '#ECFDF5',
  badgeVegText: '#065F46',
  badgeNonVegBg: '#FEF2F2',
  badgeNonVegText: '#991B1B',
};

const DEFAULT_CUSTOMER_FORM = {
  name: '',
  phone: '',
  address: '',
  area: '',
  cookingInstructions: '',
  paymentMethod: 'UPI',
};

// Server/Socket se aane wale sabhi open/close flags ko safely normalize karta hai
function resolveIncomingOpenState(incoming) {
  if (!incoming || typeof incoming !== 'object') return undefined;
  if (incoming.temporaryPause === true || incoming.isClosed === true) return false;
  if (
    incoming.isKitchenOpen === false ||
    incoming.isOpen === false ||
    incoming.acceptingOrders === false
  ) {
    return false;
  }
  if (
    incoming.isKitchenOpen === true ||
    incoming.isOpen === true ||
    incoming.acceptingOrders === true ||
    incoming.isClosed === false
  ) {
    return true;
  }
  return undefined;
}

function mergeStoreSettings(prev, incoming) {
  if (!incoming || typeof incoming !== 'object') return prev;
  const resolvedOpen = resolveIncomingOpenState(incoming);
  if (resolvedOpen === undefined) {
    return { ...(prev || {}), ...incoming };
  }
  return {
    ...(prev || {}),
    ...incoming,
    isOpen: resolvedOpen,
    isKitchenOpen: resolvedOpen,
    acceptingOrders: resolvedOpen,
    isClosed: !resolvedOpen,
    temporaryPause:
      incoming.temporaryPause !== undefined
        ? Boolean(incoming.temporaryPause)
        : resolvedOpen
        ? false
        : Boolean(prev?.temporaryPause),
  };
}

function sanitizePhone10(value) {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

function loadSavedCustomerForm() {
  try {
    const saved = localStorage.getItem(CUSTOMER_PROFILE_STORAGE_KEY);
    if (!saved) return DEFAULT_CUSTOMER_FORM;
    const parsed = JSON.parse(saved);
    return {
      ...DEFAULT_CUSTOMER_FORM,
      name: parsed.name || '',
      phone: sanitizePhone10(parsed.phone),
      address: parsed.address || '',
      area: parsed.area || '',
      paymentMethod: parsed.paymentMethod || 'UPI',
    };
  } catch {
    return DEFAULT_CUSTOMER_FORM;
  }
}

function loadSavedCart() {
  try {
    const saved = localStorage.getItem(CART_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && (item.productId || item._id || item.id || item.name))
      .map((item, idx) => {
        const productId = item.productId || item._id || item.id || item.name;
        const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
        const qty = Math.max(1, Number(item.qty) || 1);
        const addOns = Array.isArray(item.addOns) ? item.addOns : [];
        const variant = item.variant || '';
        const note = String(item.note || '').trim();
        const lineKey =
          item.lineKey ||
          `${productId}::${variant || 'STD'}::${addOns
            .map((a) => a.name)
            .sort()
            .join(',')}::${note || idx}`;
        return {
          ...item,
          lineKey,
          productId,
          unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
          qty,
          addOns,
          variant,
          note,
        };
      });
  } catch {
    return [];
  }
}

function isOrderWaitingForKitchenAcceptance(order) {
  if (!order) return false;
  const st = String(order.status || '').trim().toLowerCase();
  return st === 'new' || st === 'pending' || st === 'placed';
}

// Customer prep/dispatch shuru hone se pehle tak order cancel kar sakta hai
function canCustomerCancelOrder(order) {
  if (!order || !(order._id || order.orderNumber)) return false;
  const st = String(order.status || '').trim().toLowerCase();
  return ['new', 'pending', 'placed', 'accepted', 'confirmed'].includes(st);
}

function isOrderRejected(order) {
  const st = String(order?.status || '').trim().toLowerCase();
  return st === 'rejected' || st === 'cancelled' || st === 'canceled';
}

function isOrderDelivered(order) {
  return String(order?.status || '').trim().toLowerCase() === 'delivered';
}

function isOrderTerminal(order) {
  return isOrderRejected(order) || isOrderDelivered(order);
}

// Admin "Dispatch" dabate hi status "Out for Delivery" ho jata hai — yahin se timer band
function isOrderDispatched(order) {
  if (!order) return false;
  const st = String(order.status || '').trim().toLowerCase();
  return (
    ['out for delivery', 'dispatched', 'delivered'].includes(st) ||
    Boolean(order.delivery?.dispatchedAt || order.dispatchedAt)
  );
}

function getRiderDetails(order) {
  if (!order) return null;
  const d = order.delivery || order.deliveryMeta || {};
  const legacy = order.deliveryPartner || order.rider || {};

  const name = d.partnerName || legacy.name || '';
  const phone = d.partnerPhone || legacy.phone || '';
  const vehicleNumber = d.vehicleNumber || legacy.vehicleNumber || '';
  const mode = d.mode || '';
  const tipAmount = Number(order.tipAmount ?? d.tipAmount ?? 0) || 0;

  if (!name && !phone && !vehicleNumber && tipAmount <= 0) return null;
  return { name, phone, vehicleNumber, mode, tipAmount };
}

function getOrderTip(order) {
  if (!order) return 0;
  return Number(order.tipAmount ?? order.delivery?.tipAmount ?? order.deliveryMeta?.tipAmount ?? 0) || 0;
}

function getScheduledAt(order) {
  if (!order?.isScheduled || !order?.scheduledFor) return 0;
  const t = new Date(order.scheduledFor).getTime();
  return Number.isNaN(t) ? 0 : t;
}

// ETA: server ka `estimatedDeliveryAt` agar hai toh wahi, warna (created/scheduled time + estimated minutes)
function getOrderEtaTime(order, storeConfig) {
  if (!order) return null;
  const explicit = order.estimatedDeliveryAt || order.etaAt || order.delivery?.etaAt;
  if (explicit) {
    const t = new Date(explicit).getTime();
    if (!Number.isNaN(t)) return t;
  }
  const base = getScheduledAt(order) || new Date(order.createdAt || Date.now()).getTime();
  const mins = Number(order.estimatedMins || order.etaMinutes || storeConfig?.defaultEtaMins || 30);
  return base + mins * 60000;
}

function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function parseHM(str, fallbackMin) {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(String(str || '').trim());
  if (!m) return fallbackMin;
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  const meridiem = m[3]?.toLowerCase();
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  if (hours > 23 || mins > 59) return fallbackMin;
  return hours * 60 + mins;
}

// Kitchen ke operating window ke andar agle 48 ghante ke 15-min slots.
// storeConfig.openingTime / closingTime ("HH:mm") chahiye, default 22:00 -> 07:30
function buildScheduleSlots(storeConfig, now = new Date()) {
  const open = parseHM(storeConfig?.openingTime, 22 * 60);
  const close = parseHM(storeConfig?.closingTime, 7 * 60 + 30);
  const overnight = close <= open;
  const inWindow = (min) => {
    if (open === close) return true; // 24x7 fallback
    return overnight ? min >= open || min < close : min >= open && min < close;
  };
  const step = 15;
  const lead = Number(storeConfig?.scheduleLeadMins || 30);

  const start = new Date(now.getTime() + lead * 60000);
  start.setSeconds(0, 0);
  start.setMinutes(Math.ceil(start.getMinutes() / step) * step);

  const end = now.getTime() + 48 * 3600000;
  const todayStr = now.toDateString();
  const tomorrowStr = new Date(now.getTime() + 86400000).toDateString();
  const slots = [];

  for (let t = start.getTime(); t <= end && slots.length < 72; t += step * 60000) {
    const d = new Date(t);
    const min = d.getHours() * 60 + d.getMinutes();
    if (!inWindow(min)) continue;
    const day =
      d.toDateString() === todayStr
        ? 'Aaj'
        : d.toDateString() === tomorrowStr
        ? 'Kal'
        : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    slots.push({ value: d.toISOString(), label: `${day}, ${time}` });
  }

  // Fallback agar koi slot window se match na kare toh next 12 hours ke 30-min slots
  if (slots.length === 0) {
    for (let i = 1; i <= 24; i += 1) {
      const d = new Date(start.getTime() + i * 30 * 60000);
      const day =
        d.toDateString() === todayStr
          ? 'Aaj'
          : d.toDateString() === tomorrowStr
          ? 'Kal'
          : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const time = d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      slots.push({ value: d.toISOString(), label: `${day}, ${time}` });
    }
  }

  return slots;
}

function saveOrderToHistory(orderNumber) {
  if (!orderNumber) return;
  try {
    const raw = JSON.parse(localStorage.getItem(ORDER_HISTORY_STORAGE_KEY) || '[]');
    const list = (Array.isArray(raw) ? raw : []).filter((n) => n !== orderNumber);
    list.unshift(orderNumber);
    localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore storage errors
  }
}

function buildWhatsAppOrderLink(order) {
  if (!order) return '';
  const digits = String(order.customerSnapshot?.phone || order.customer?.phone || '').replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  const itemsList = (order.items || [])
    .map((i) => `• ${i.name} x${i.qty} (₹${Number(i.price || 0) * Number(i.qty || 1)})`)
    .join('\n');

  const tip = getOrderTip(order);
  const rider = getRiderDetails(order);
  const riderBlock =
    rider && (rider.name || rider.phone)
      ? `\n\n🛵 *Delivery Partner:* ${rider.name || 'Assigned'}${rider.phone ? ` (${rider.phone})` : ''}${
          rider.vehicleNumber ? ` • ${rider.vehicleNumber}` : ''
        }`
      : '\n\n⏳ *Kitchen aapka order accept karne wala hai*';

  const text =
    [
      `☕ *Chai & Kitchen Bill — ${order.orderNumber}*`,
      `Status: *${order.status}*`,
      order.isScheduled && order.scheduledFor
        ? `Scheduled For: *${formatDateTime(order.scheduledFor)}*`
        : '',
      itemsList,
      `Subtotal: ₹${order.subtotal ?? order.totalAmount}`,
      order.deliveryFee > 0 ? `Delivery Fee: ₹${order.deliveryFee}` : 'Delivery Fee: FREE',
      order.taxAmount > 0 ? `Tax: ₹${order.taxAmount}` : '',
      tip > 0 ? `Delivery Partner Tip: *₹${tip}*` : '',
      `Grand Total: *₹${order.totalAmount}* (${order.paymentMethod || 'UPI'})`,
      `Address: ${order.customerSnapshot?.address || order.customer?.address || ''}`,
    ]
      .filter(Boolean)
      .join('\n') + riderBlock;

  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function buildWhatsAppSupportLink(order, storeConfig) {
  const rawSupportPhone =
    storeConfig?.supportWhatsApp ||
    storeConfig?.phone ||
    import.meta.env.VITE_SUPPORT_WHATSAPP ||
    '';
  const digits = String(rawSupportPhone).replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;

  const text = [
    `Hello Support, mere order *${order?.orderNumber || ''}* ke baare mein jankari chahiye.`,
    `Status: *${order?.status || ''}*`,
    order?.cancellationReason ? `Reason: ${order.cancellationReason}` : '',
    `Amount: ₹${order?.totalAmount || 0} (${order?.paymentMethod || 'UPI'})`,
  ]
    .filter(Boolean)
    .join('\n');

  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function renderOrderPaymentAndStatusAlert(order, storeConfig) {
  if (!order) return null;

  const isCod = ['COD', 'Cash'].includes(String(order.paymentMethod || '').trim());
  const isRejected = ['Rejected', 'Cancelled'].includes(String(order.status || '').trim());
  const isAcceptedOrAhead = [
    'Accepted',
    'Confirmed',
    'Preparing',
    'Ready for Pickup',
    'Out for Delivery',
    'Delivered',
  ].includes(String(order.status || '').trim());

  const paymentLabel =
    order.paymentStatus === 'Paid'
      ? 'Payment Verified (Paid)'
      : order.paymentStatus === 'Failed'
      ? 'Payment Not Verified / Failed'
      : order.paymentStatus === 'Pending Verification'
      ? 'UPI Payment Sent — Kitchen Verification Pending'
      : 'Payment Pending';

  return (
    <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
      {!isCod && (
        <Alert
          severity={
            order.paymentStatus === 'Paid'
              ? 'success'
              : order.paymentStatus === 'Failed' || isRejected
              ? 'error'
              : 'info'
          }
          sx={{ borderRadius: 2, py: 0.5, fontSize: '0.8rem' }}
        >
          <strong>UPI Status:</strong> {paymentLabel}
          {order.paymentMeta?.paymentRef ? ` • UTR: ${order.paymentMeta.paymentRef}` : ''}
          {order.paymentMeta?.customerUpiId ? ` • UPI: ${order.paymentMeta.customerUpiId}` : ''}
        </Alert>
      )}

      {isAcceptedOrAhead && (
        <Alert severity="success" sx={{ borderRadius: 2, py: 0.5, fontSize: '0.8rem' }}>
          <strong>Order Accepted:</strong> Kitchen ne aapka order aur payment confirm kar liya hai.
        </Alert>
      )}

      {isRejected && (
        <Alert
          severity="error"
          sx={{ borderRadius: 2, fontSize: '0.8rem' }}
          action={
            <Button
              color="inherit"
              size="small"
              component="a"
              href={buildWhatsAppSupportLink(order, storeConfig)}
              target="_blank"
              rel="noopener noreferrer"
              startIcon={<WhatsApp />}
              sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}
            >
              WhatsApp Support
            </Button>
          }
        >
          <strong>Order {order.status}:</strong>{' '}
          {order.cancellationReason ||
            (order.autoCancelled
              ? 'Scheduled time tak kitchen ne order accept nahi kiya, isliye auto-cancel ho gaya.'
              : 'Payment verify nahi ho payi ya order reject kiya gaya.')}
          {' — '}
          Adhik jankari ke liye <strong>WhatsApp Support</strong> par baat karein.
        </Alert>
      )}
    </Box>
  );
}

// Live ghadi — har second tick (sirf jab zaroorat ho)
function useNow(active) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

// Order ka live hissa: scheduled countdown / ETA countdown / dispatch ke baad sirf rider details
function OrderLiveInfo({ order, storeConfig }) {
  const terminal = isOrderTerminal(order);
  const dispatched = isOrderDispatched(order);
  const now = useNow(Boolean(order) && !terminal && !dispatched);
  if (!order || isOrderRejected(order)) return null;

  const waiting = isOrderWaitingForKitchenAcceptance(order);
  const scheduledAt = getScheduledAt(order);
  const rider = getRiderDetails(order);
  const tip = getOrderTip(order);

  if (isOrderDelivered(order)) {
    return (
      <Alert severity="success" sx={{ mt: 1.2, borderRadius: 2 }}>
        Order deliver ho gaya! Chai ka maza lijiye ☕
      </Alert>
    );
  }

  // Dispatch ke baad: timer band, sirf delivery partner
  if (dispatched) {
    return (
      <Box
        sx={{
          mt: 1.2,
          p: 1.5,
          borderRadius: 2,
          bgcolor: CHAI_THEME.surfaceWarm,
          border: `1px solid ${CHAI_THEME.border}`,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <DeliveryDining sx={{ color: CHAI_THEME.primary }} fontSize="small" />
          <Typography variant="body2" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
            Aapka order raaste mein hai
          </Typography>
          <Chip
            size="small"
            color="success"
            label="LIVE"
            sx={{ height: 18, fontSize: '0.62rem', fontWeight: 800 }}
          />
        </Stack>
        {rider && (rider.name || rider.phone || rider.vehicleNumber) ? (
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mt: 1 }}>
            <Box>
              <Typography variant="body1" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
                {rider.name || 'Delivery Partner'}
              </Typography>
              {rider.vehicleNumber && (
                <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted }} display="block">
                  Vehicle: {rider.vehicleNumber}
                </Typography>
              )}
              {tip > 0 && (
                <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted }} display="block">
                  Aapki tip: ₹{tip}
                </Typography>
              )}
            </Box>
            {rider.phone && (
              <Button
                size="small"
                variant="contained"
                component="a"
                href={`tel:${rider.phone}`}
                startIcon={<Phone />}
                sx={{
                  bgcolor: CHAI_THEME.primary,
                  fontWeight: 700,
                  borderRadius: 2,
                  '&:hover': { bgcolor: CHAI_THEME.primaryHover },
                }}
              >
                Call
              </Button>
            )}
          </Stack>
        ) : (
          <Typography variant="body2" sx={{ mt: 0.75, color: CHAI_THEME.inkMuted }}>
            Delivery partner ki details jaldi dikhengi…
          </Typography>
        )}
      </Box>
    );
  }

  // Scheduled order, abhi time nahi hua
  if (scheduledAt > 0 && now < scheduledAt) {
    return (
      <Box
        sx={{
          mt: 1.2,
          p: 1.5,
          borderRadius: 2,
          bgcolor: CHAI_THEME.surfaceWarm,
          border: `1px dashed ${CHAI_THEME.secondary}`,
        }}
      >
        <Typography variant="body2" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
          Aapka order {formatDateTime(order.scheduledFor)} ke liye schedule hai
        </Typography>
        <Typography
          variant="h5"
          fontWeight={900}
          sx={{ color: CHAI_THEME.primary, my: 0.5, fontVariantNumeric: 'tabular-nums' }}
        >
          {formatClock(scheduledAt - now)}
        </Typography>
        {waiting && (
          <Typography variant="caption" sx={{ color: '#B45309', fontWeight: 700 }}>
            Dhyan dein: agar kitchen scheduled time tak order accept nahi karta, toh order auto-cancel ho jayega.
          </Typography>
        )}
      </Box>
    );
  }

  // ETA countdown (auto decrease)
  const etaAt = getOrderEtaTime(order, storeConfig);
  if (!etaAt) return null;
  const startAt = scheduledAt || new Date(order.createdAt || Date.now()).getTime();
  const remaining = etaAt - now;
  const pct = Math.min(100, Math.max(0, ((now - startAt) / Math.max(1, etaAt - startAt)) * 100));

  return (
    <Box
      sx={{
        mt: 1.2,
        p: 1.5,
        borderRadius: 2,
        bgcolor: CHAI_THEME.surfaceWarm,
        border: `1px solid ${CHAI_THEME.border}`,
      }}
    >
      <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted, fontWeight: 700 }}>
        {waiting
          ? 'Estimated time (kitchen accept karne par confirm hoga)'
          : 'Aapka order is time mein pahunchega'}
      </Typography>
      {remaining > 0 ? (
        <Typography
          variant="h4"
          fontWeight={900}
          sx={{ color: CHAI_THEME.primary, fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}
        >
          {formatClock(remaining)}{' '}
          <Typography component="span" variant="body2" fontWeight={700}>
            min
          </Typography>
        </Typography>
      ) : (
        <Typography variant="body1" fontWeight={800} sx={{ color: '#B45309', mt: 0.5 }}>
          Thoda delay ho raha hai — kitchen jaldi hi dispatch karega 🙏
        </Typography>
      )}
      <LinearProgress
        variant="determinate"
        value={pct}
        sx={{
          mt: 1,
          height: 6,
          borderRadius: 3,
          bgcolor: '#F3E3CC',
          '& .MuiLinearProgress-bar': { bgcolor: CHAI_THEME.primary },
        }}
      />
    </Box>
  );
}

export default function CustomerStorefront() {
  const [storeConfig, setStoreConfig] = useState(null);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [dietFilter, setDietFilter] = useState('ALL');
  const [slotFilter, setSlotFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [tipAmount, setTipAmount] = useState(0);

  const [customizingProduct, setCustomizingProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [itemNote, setItemNote] = useState('');

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState(loadSavedCustomerForm);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Schedule order (kitchen band hone par auto 'LATER', ya open hone par customer choose kare)
  const [scheduleMode, setScheduleMode] = useState('NOW'); // NOW | LATER
  const [scheduledSlot, setScheduledSlot] = useState('');

  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [upiPaymentRef, setUpiPaymentRef] = useState('');
  const [customerUpiId, setCustomerUpiId] = useState('');
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  const [placedOrder, setPlacedOrder] = useState(null);
  const [mergingIntoOrderId, setMergingIntoOrderId] = useState('');

  // Customer Order Cancel modal state
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingOrder, setCancellingOrder] = useState(false);

  const [trackOpen, setTrackOpen] = useState(false);
  const [trackInput, setTrackInput] = useState(() => {
    try {
      return localStorage.getItem(LAST_ORDER_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  // Policy page modal state
  const [policyOpen, setPolicyOpen] = useState(false);

  const [toast, setToast] = useState({ open: false, severity: 'info', message: '' });

  const showToast = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  // Keep latest order state accessible inside persistent socket listeners
  const placedOrderRef = useRef(placedOrder);
  const trackedOrderRef = useRef(trackedOrder);
  const mergingIntoOrderIdRef = useRef(mergingIntoOrderId);
  const cartRef = useRef(cart);
  cartRef.current = cart;

  useEffect(() => {
    placedOrderRef.current = placedOrder;
    if (placedOrder?.orderNumber) {
      try {
        localStorage.setItem(ACTIVE_ORDER_STORAGE_KEY, placedOrder.orderNumber);
      } catch {
        // ignore storage errors
      }
    }
  }, [placedOrder]);

  useEffect(() => {
    trackedOrderRef.current = trackedOrder;
  }, [trackedOrder]);

  useEffect(() => {
    mergingIntoOrderIdRef.current = mergingIntoOrderId;
  }, [mergingIntoOrderId]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      const toPersist = {
        name: customerForm.name || '',
        phone: sanitizePhone10(customerForm.phone),
        address: customerForm.address || '',
        area: customerForm.area || '',
        paymentMethod: customerForm.paymentMethod || 'UPI',
      };
      localStorage.setItem(CUSTOMER_PROFILE_STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // ignore storage errors
    }
  }, [
    customerForm.name,
    customerForm.phone,
    customerForm.address,
    customerForm.area,
    customerForm.paymentMethod,
  ]);

  // Storefront + live /store/settings dono fetch karke merge karta hai taaki Admin ka status turant dikhe
  const loadStorefront = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [frontRes, settingsRes] = await Promise.allSettled([
          erpApi.getStorefrontConfig(),
          typeof erpApi?.getStoreSettings === 'function'
            ? erpApi.getStoreSettings()
            : Promise.resolve(null),
        ]);

        const front = frontRes.status === 'fulfilled' ? frontRes.value : null;
        const settingsRaw = settingsRes.status === 'fulfilled' ? settingsRes.value : null;
        const liveSettings = settingsRaw?.settings || settingsRaw?.data?.settings || settingsRaw || null;

        if (!front && !liveSettings && frontRes.status === 'rejected') {
          throw frontRes.reason;
        }

        if (front) {
          if (Array.isArray(front.categories)) setCategories(front.categories);
          if (Array.isArray(front.products)) setProducts(front.products);
        }

        const frontSettings = front?.settings || null;
        const combined = {
          ...(frontSettings || {}),
          ...(liveSettings || {}),
        };

        if (Object.keys(combined).length > 0) {
          // Dono sources me se kisi ek par bhi explicit close/pause ho toh closed maana jayega
          const explicitClosed =
            frontSettings?.temporaryPause === true ||
            frontSettings?.isClosed === true ||
            frontSettings?.isOpen === false ||
            frontSettings?.isKitchenOpen === false ||
            liveSettings?.temporaryPause === true ||
            liveSettings?.isClosed === true ||
            liveSettings?.isOpen === false ||
            liveSettings?.isKitchenOpen === false;

          setStoreConfig((prev) =>
            mergeStoreSettings(prev, {
              ...combined,
              ...(explicitClosed
                ? {
                    isOpen: false,
                    isKitchenOpen: false,
                    isClosed: true,
                  }
                : {}),
            })
          );
        }
      } catch (err) {
        if (!silent) {
          showToast('error', err?.message || 'Storefront load nahi ho paya.');
        }
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  // Strict check: agar temporaryPause ya koi bhi Open/Closed flag band ho toh kitchen CLOSED
  const isKitchenAcceptingOrders = useMemo(() => {
    if (!storeConfig) return true;
    if (storeConfig.temporaryPause === true) return false;
    if (storeConfig.isClosed === true) return false;
    if (storeConfig.isOpen === false) return false;
    if (storeConfig.isKitchenOpen === false) return false;
    if (storeConfig.acceptingOrders === false) return false;
    return true;
  }, [storeConfig]);

  const operatingText =
    storeConfig?.operatingHoursText || '10:00 PM – 7:30 AM • Fresh Kulhad & Snacks';

  // Ek jagah se order update apply (socket + polling dono yahi use karte hain)
  const applyOrderUpdate = useCallback(
    (ord) => {
      if (!ord) return;

      const currentPlaced = placedOrderRef.current;
      const currentTracked = trackedOrderRef.current;
      const currentMergingId = mergingIntoOrderIdRef.current;

      const isSamePlacedOrder =
        currentPlaced &&
        (ord._id === currentPlaced._id || ord.orderNumber === currentPlaced.orderNumber);
      const isSameTrackedOrder =
        currentTracked &&
        (ord._id === currentTracked._id || ord.orderNumber === currentTracked.orderNumber);

      if (isSamePlacedOrder) {
        const prevStatus = currentPlaced.status;
        const prevRiderName = getRiderDetails(currentPlaced)?.name || '';
        placedOrderRef.current = ord;
        setPlacedOrder(ord);

        if (!isOrderWaitingForKitchenAcceptance(ord) && currentMergingId === ord._id) {
          setMergingIntoOrderId('');
        }

        if (ord.status && ord.status !== prevStatus) {
          if (ord.status === 'Accepted' || ord.status === 'Confirmed') {
            showToast(
              'success',
              `Order ${ord.orderNumber} Accepted! Chai & kitchen team ne order confirm kar liya hai.`
            );
          } else if (ord.status === 'Rejected' || ord.status === 'Cancelled') {
            showToast(
              'error',
              `Order ${ord.orderNumber} ${ord.status}: ${
                ord.cancellationReason ||
                (ord.autoCancelled
                  ? 'Scheduled time tak accept nahi hua.'
                  : 'Payment verify nahi ho payi.')
              }`
            );
          } else {
            showToast('info', `Order ${ord.orderNumber} status: ${ord.status}`);
          }
        }

        const rider = getRiderDetails(ord);
        if (rider?.name && rider.name !== prevRiderName) {
          showToast(
            'info',
            `Delivery Partner Assigned: ${rider.name}${rider.phone ? ` (${rider.phone})` : ''}`
          );
        }
      }

      if (isSameTrackedOrder) {
        trackedOrderRef.current = ord;
        setTrackedOrder(ord);
      }
    },
    [showToast]
  );

  const refreshActiveOrder = useCallback(async () => {
    const num = placedOrderRef.current?.orderNumber;
    if (!num) return;
    try {
      const res = await erpApi.trackOrder(num);
      if (res?.order) applyOrderUpdate(res.order);
    } catch {
      // network blip — next poll retry karega
    }
  }, [applyOrderUpdate]);

  useEffect(() => {
    loadStorefront();
    connectSocket?.();

    let savedNumber = '';
    try {
      savedNumber = localStorage.getItem(ACTIVE_ORDER_STORAGE_KEY) || '';
    } catch {
      // ignore storage errors
    }
    if (savedNumber) {
      erpApi
        .trackOrder(savedNumber)
        .then((res) => {
          const ord = res?.order;
          if (!ord) return;
          const age = Date.now() - new Date(ord.updatedAt || ord.createdAt || Date.now()).getTime();
          if (isOrderTerminal(ord) && age > 3 * 3600000) {
            try {
              localStorage.removeItem(ACTIVE_ORDER_STORAGE_KEY);
            } catch {
              // ignore storage errors
            }
            return;
          }
          placedOrderRef.current = ord;
          setPlacedOrder(ord);
          socket?.emit?.('order:subscribe', { orderNumber: ord.orderNumber });
        })
        .catch(() => {});
    }

    const handleStoreUpdate = (updated) => {
      if (updated) {
        const nextSettings = updated?.settings || updated;
        setStoreConfig((prev) => mergeStoreSettings(prev, nextSettings));
      }
    };
    const handleMenuUpdate = () => {
      loadStorefront(true);
    };
    const handleConnect = () => {
      const n = placedOrderRef.current?.orderNumber;
      if (n) socket?.emit?.('order:subscribe', { orderNumber: n });
      refreshActiveOrder();
      loadStorefront(true);
    };

    socket?.on?.('store:updated', handleStoreUpdate);
    socket?.on?.('store:settings_updated', handleStoreUpdate);
    socket?.on?.('menu:updated', handleMenuUpdate);
    socket?.on?.('order:updated', applyOrderUpdate);
    socket?.on?.('connect', handleConnect);

    return () => {
      socket?.off?.('store:updated', handleStoreUpdate);
      socket?.off?.('store:settings_updated', handleStoreUpdate);
      socket?.off?.('menu:updated', handleMenuUpdate);
      socket?.off?.('order:updated', applyOrderUpdate);
      socket?.off?.('connect', handleConnect);
    };
  }, [loadStorefront, applyOrderUpdate, refreshActiveOrder]);

  // Periodic storefront status sync (har 15s + tab focus/visible par sync)
  useEffect(() => {
    const id = setInterval(() => loadStorefront(true), 15000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadStorefront(true);
    };
    const onFocus = () => loadStorefront(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadStorefront]);

  // Backup: active order polling
  const activeOrderNumber = placedOrder?.orderNumber;
  const activeOrderTerminal = isOrderTerminal(placedOrder);
  useEffect(() => {
    if (!activeOrderNumber || activeOrderTerminal) return undefined;
    const id = setInterval(refreshActiveOrder, 15000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshActiveOrder();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [activeOrderNumber, activeOrderTerminal, refreshActiveOrder]);

  // Jo items ab menu mein available nahi, unhe cart se hatao
  useEffect(() => {
    if (loading || products.length === 0) return;
    const prev = cartRef.current;
    const valid = prev.filter((c) => {
      const p = products.find(
        (x) => String(x._id || x.id || x.name) === String(c.productId)
      );
      return p && p.inStock !== false;
    });
    if (valid.length !== prev.length) {
      setCart(valid);
      showToast('warning', 'Kuch items ab available nahi hain, unhe cart se hata diya gaya.');
    }
  }, [products, loading, showToast]);

  const dismissActiveOrder = () => {
    try {
      localStorage.removeItem(ACTIVE_ORDER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    placedOrderRef.current = null;
    setPlacedOrder(null);
    setMergingIntoOrderId('');
  };

  const openCancelOrderDialog = (orderObj) => {
    if (!orderObj) return;
    if (!canCustomerCancelOrder(orderObj)) {
      showToast(
        'warning',
        'Order ab kitchen me prepare ya dispatch ho raha hai — WhatsApp Support par contact karein.'
      );
      return;
    }
    setCancelTargetOrder(orderObj);
    setCancelReason('Galti se order ho gaya');
  };

  const handleConfirmCancelOrder = async (e) => {
    if (e) e.preventDefault();
    if (!cancelTargetOrder || cancellingOrder) return;

    const finalReason = String(cancelReason || '').trim() || 'Cancelled by customer';
    const orderId = cancelTargetOrder._id || cancelTargetOrder.orderNumber;
    const customerPhone = sanitizePhone10(
      cancelTargetOrder.customerSnapshot?.phone ||
        cancelTargetOrder.customer?.phone ||
        customerForm.phone
    );

    const payload = {
      reason: finalReason,
      cancellationReason: finalReason,
      phone: customerPhone,
      orderNumber: cancelTargetOrder.orderNumber,
      cancelledBy: 'Customer',
    };

    setCancellingOrder(true);
    try {
      let res = null;
      if (typeof erpApi?.cancelOrder === 'function') {
        res = await erpApi.cancelOrder(orderId, payload);
      } else if (typeof erpApi?.cancelCustomerOrder === 'function') {
        res = await erpApi.cancelCustomerOrder(orderId, payload);
      } else {
        try {
          const r = await http.post(`/orders/${orderId}/cancel`, payload);
          res = r?.data ?? r;
        } catch (firstErr) {
          const status = firstErr?.response?.status || firstErr?.status;
          if (status === 404 || status === 405) {
            const r2 = await http.post(`/storefront/orders/${orderId}/cancel`, payload);
            res = r2?.data ?? r2;
          } else {
            throw firstErr;
          }
        }
      }

      const updatedOrd = res?.order ||
        res?.data?.order || {
          ...cancelTargetOrder,
          status: 'Cancelled',
          cancellationReason: finalReason,
          cancelledBy: 'Customer',
        };

      applyOrderUpdate(updatedOrd);
      if (mergingIntoOrderId && mergingIntoOrderId === cancelTargetOrder._id) {
        setMergingIntoOrderId('');
      }
      setCancelTargetOrder(null);
      setCancelReason('');
      showToast('info', `Order #${updatedOrd.orderNumber || ''} cancel kar diya gaya hai.`);
    } catch (err) {
      showToast(
        'error',
        err?.response?.data?.message ||
          err?.message ||
          'Order cancel nahi ho paya. Kripya WhatsApp Support par contact karein.'
      );
    } finally {
      setCancellingOrder(false);
    }
  };

  const handleTrackedOrderLiveUpdate = (liveOrder) => {
    if (!liveOrder) return;
    applyOrderUpdate(liveOrder);
    trackedOrderRef.current = liveOrder;
    setTrackedOrder(liveOrder);
  };

  const handleConfirmUpiPaid = async (targetOrder, { paymentRef = '', upiIdValue = '' } = {}) => {
    const orderObj = targetOrder || placedOrder;
    if (!orderObj?._id) return null;

    setConfirmingPayment(true);
    try {
      const res = await erpApi.confirmUpiPayment(orderObj._id, {
        paymentRef: String(paymentRef || upiPaymentRef || '').trim(),
        customerUpiId: String(upiIdValue || customerUpiId || '').trim(),
        status: 'Pending Verification',
      });
      const nextOrder = res?.order || res?.data?.order || orderObj;
      placedOrderRef.current = nextOrder;
      setPlacedOrder(nextOrder);
      if (trackedOrder?._id === nextOrder._id) {
        setTrackedOrder(nextOrder);
      }
      setUpiPaymentRef('');
      setCustomerUpiId('');
      setUpiModalOpen(false);
      showToast('success', 'UPI payment details kitchen ko bhej di gayi hain!');
      return nextOrder;
    } catch (err) {
      showToast(
        'warning',
        `Order place ho gaya hai, par payment status update nahi hua: ${err?.message || 'Error'}`
      );
      return orderObj;
    } finally {
      setConfirmingPayment(false);
    }
  };

  const handleAddMoreItemsToSameBill = (orderObj) => {
    if (orderObj && isOrderWaitingForKitchenAcceptance(orderObj)) {
      setMergingIntoOrderId(orderObj._id);
      showToast('info', `Existing bill ${orderObj.orderNumber} mein items add kiye ja rahe hain`);
    }
    setCartOpen(false);
    setCheckoutOpen(false);
    setTrackOpen(false);
    document.getElementById('storefront-menu-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBannerNavigate = (targetLink) => {
    if (!targetLink) return;
    if (targetLink.startsWith('#menu')) {
      document.getElementById('storefront-menu-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (targetLink.startsWith('category:')) {
      const cat = targetLink.replace('category:', '').trim();
      if (cat) setSelectedCategory(cat);
      document.getElementById('storefront-menu-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (targetLink.startsWith('http')) {
      window.open(targetLink, '_blank', 'noopener,noreferrer');
    }
  };

  const openCustomizeOrAdd = (product) => {
    if (product.inStock === false) {
      showToast('warning', `${product.name} filhaal Out of Stock hai.`);
      return;
    }
    const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;
    const hasAddons = Array.isArray(product.addOns) && product.addOns.length > 0;

    if (!hasVariants && !hasAddons) {
      addToCartDirect(product, null, [], '');
      return;
    }

    setCustomizingProduct(product);
    setSelectedVariant(hasVariants ? product.variants[0].name : '');
    setSelectedAddons([]);
    setItemNote('');
  };

  const addToCartDirect = (product, variantName, addonsList, note) => {
    const cleanNote = String(note || '').trim();
    const variantObj = (product.variants || []).find((v) => v.name === variantName);
    const unitPrice = Number(product.price || 0) + Number(variantObj?.priceDelta || 0);
    const addonsTotal = (addonsList || []).reduce((sum, a) => sum + Number(a.price || 0), 0);
    const finalUnitPrice = unitPrice + addonsTotal;
    const resolvedProductId = product._id || product.id || product.name;

    const lineKey = `${resolvedProductId}::${variantName || 'STD'}::${(addonsList || [])
      .map((a) => a.name)
      .sort()
      .join(',')}::${cleanNote}`;

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.lineKey === lineKey);
      if (idx > -1) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          lineKey,
          productId: resolvedProductId,
          name: product.name,
          image: product.image || '',
          isVeg: product.isVeg !== false,
          variant: variantName || '',
          addOns: addonsList || [],
          note: cleanNote,
          unitPrice: finalUnitPrice,
          foodCost: Number(product.foodCost || 0),
          qty: 1,
        },
      ];
    });

    showToast(
      'success',
      mergingIntoOrderId
        ? `${product.name} same bill ke liye add kiya gaya.`
        : !isKitchenAcceptingOrders
        ? `${product.name} schedule cart mein add hua.`
        : `${product.name} cart mein add hua.`
    );
  };

  const confirmCustomItem = () => {
    if (!customizingProduct) return;
    const chosenAddons = (customizingProduct.addOns || []).filter((a) =>
      selectedAddons.includes(a.name)
    );
    addToCartDirect(customizingProduct, selectedVariant, chosenAddons, itemNote);
    setCustomizingProduct(null);
  };

  const updateCartQty = (lineKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          (item.lineKey ?? item._id ?? item.id) === lineKey
            ? { ...item, qty: Number(item.qty || 1) + delta }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.unitPrice ?? item.price ?? 0) * Number(item.qty || 1),
        0
      ),
    [cart]
  );

  const isMergingSameBill = Boolean(
    mergingIntoOrderId &&
      placedOrder &&
      placedOrder._id === mergingIntoOrderId &&
      isOrderWaitingForKitchenAcceptance(placedOrder)
  );

  const combinedSubtotalForMinCheck = isMergingSameBill
    ? Number(placedOrder?.subtotal || 0) + subtotal
    : subtotal;

  const meetsMinimumOrder = combinedSubtotalForMinCheck >= MIN_ORDER_SUBTOTAL;
  const remainingForMinimum = Math.max(0, MIN_ORDER_SUBTOTAL - combinedSubtotalForMinCheck);

  const deliveryFee = useMemo(() => {
    if (!storeConfig || subtotal === 0) return 0;
    const effectiveSub = isMergingSameBill ? combinedSubtotalForMinCheck : subtotal;
    if (effectiveSub >= Number(storeConfig.freeDeliveryThreshold || 199)) return 0;
    return Number(storeConfig.deliveryFee || 35);
  }, [storeConfig, subtotal, isMergingSameBill, combinedSubtotalForMinCheck]);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || subtotal === 0) return 0;
    return Math.min(subtotal, Number(appliedCoupon.discountAmount || 0));
  }, [appliedCoupon, subtotal]);

  // Cart badla toh purana coupon discount galat ho jata hai — dobara apply karwao
  useEffect(() => {
    if (appliedCoupon && appliedCoupon.forSubtotal !== subtotal) {
      setAppliedCoupon(null);
      showToast('info', 'Cart change hua, coupon dobara apply karein.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const cleanTip = Math.max(0, Number(tipAmount) || 0);

  const taxAmount = useMemo(() => {
    const gstPct = Number(storeConfig?.taxPercentage ?? 5);
    const taxable = Math.max(0, subtotal - discountAmount);
    return Math.round(taxable * (gstPct / 100));
  }, [storeConfig, subtotal, discountAmount]);

  const grandTotal = Math.max(0, subtotal - discountAmount + deliveryFee + taxAmount + cleanTip);

  const mustSchedule = Boolean(storeConfig) && !isKitchenAcceptingOrders && !isMergingSameBill;
  const isScheduledOrder = !isMergingSameBill && (mustSchedule || scheduleMode === 'LATER');

  // Slots hamesha available rakho taaki closed hone par bhi user storefront/cart se slot select kar sake
  const scheduleSlots = useMemo(() => buildScheduleSlots(storeConfig), [storeConfig]);

  useEffect(() => {
    if (!scheduleSlots.some((s) => s.value === scheduledSlot)) {
      setScheduledSlot(scheduleSlots[0]?.value || '');
    }
  }, [scheduleSlots, scheduledSlot]);

  useEffect(() => {
    if (mustSchedule) {
      setScheduleMode('LATER');
    }
  }, [mustSchedule]);

  const selectedSlotLabel = useMemo(
    () => scheduleSlots.find((s) => s.value === scheduledSlot)?.label || '',
    [scheduleSlots, scheduledSlot]
  );

  const handleOpenScheduleAction = () => {
    setScheduleMode('LATER');
    if (cart.length > 0 && meetsMinimumOrder) {
      setCheckoutOpen(true);
    } else if (cart.length > 0) {
      setCartOpen(true);
    } else {
      document.getElementById('storefront-menu-section')?.scrollIntoView({ behavior: 'smooth' });
      showToast(
        'info',
        'Pehle menu se apni pasand ki chai & snacks add karein, phir time slot schedule karein.'
      );
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    const cleanPhone = sanitizePhone10(customerForm.phone);
    if (cleanPhone.length < 10) {
      showToast('warning', 'Coupon apply karne ke liye pehle apna 10-digit mobile number daalein.');
      return;
    }
    try {
      const res = await erpApi.validateCoupon({
        code: couponCode.trim().toUpperCase(),
        subtotal,
        phone: cleanPhone,
        items: cart.map((c) => ({
          productId: c.productId,
          sku: c.sku || '',
          name: c.name,
          qty: Math.max(1, Number(c.qty) || 1),
          price: Number(c.unitPrice ?? c.price ?? 0),
        })),
      });
      setAppliedCoupon({ ...res.coupon, forSubtotal: subtotal });
      showToast('success', `Coupon ${res.coupon.code} applied (₹${res.coupon.discountAmount} off).`);
    } catch (err) {
      setAppliedCoupon(null);
      showToast('error', err?.message || 'Coupon apply nahi ho paya.');
    }
  };

  const handlePlaceOrder = async (e) => {
    if (e) e.preventDefault();
    if (placingOrder) return;

    if (!meetsMinimumOrder) {
      showToast(
        'warning',
        `Minimum order subtotal ₹${MIN_ORDER_SUBTOTAL} hai. ₹${remainingForMinimum} aur add karein.`
      );
      return;
    }

    const cleanPhone = sanitizePhone10(customerForm.phone);
    if (!isMergingSameBill) {
      if (!customerForm.name.trim() || cleanPhone.length < 10 || !customerForm.address.trim()) {
        showToast('warning', 'Kripya apna naam, 10-digit mobile number aur delivery address bharein.');
        return;
      }
    }
    if (cart.length === 0) {
      showToast('warning', 'Aapka cart khali hai.');
      return;
    }

    const effectiveScheduled = !isMergingSameBill && (!isKitchenAcceptingOrders || isScheduledOrder);
    if (effectiveScheduled && !scheduledSlot) {
      setScheduleMode('LATER');
      showToast('warning', 'Kitchen abhi band hai — order schedule karne ke liye time slot chunein.');
      return;
    }

    setPlacingOrder(true);
    try {
      const payload = {
        source: 'Own Website',
        ...(isMergingSameBill
          ? {
              appendToOrderId: placedOrder._id,
              appendToOrderNumber: placedOrder.orderNumber,
            }
          : {}),
        tipAmount: cleanTip,
        customer: {
          name: customerForm.name.trim() || placedOrder?.customerSnapshot?.name || '',
          phone: cleanPhone || sanitizePhone10(placedOrder?.customerSnapshot?.phone),
          address: customerForm.address.trim() || placedOrder?.customerSnapshot?.address || '',
          area:
            customerForm.area.trim() ||
            placedOrder?.customerSnapshot?.area ||
            storeConfig?.city ||
            'Main City',
        },
        cookingInstructions: customerForm.cookingInstructions.trim(),
        paymentMethod: customerForm.paymentMethod || 'UPI',
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
        isScheduled: Boolean(effectiveScheduled),
        scheduledFor: effectiveScheduled ? scheduledSlot : null,
        autoCancelIfNotAccepted: Boolean(effectiveScheduled),
        allowWhenClosed: Boolean(effectiveScheduled),
        items: cart.map((c) => ({
          productId: c.productId,
          name: c.name,
          qty: Math.max(1, Number(c.qty) || 1),
          price: Number(c.unitPrice ?? c.price ?? 0),
          variant: c.variant || '',
          addOns: Array.isArray(c.addOns) ? c.addOns : [],
          note: c.note || '',
        })),
      };

      const res = await erpApi.createOrder(payload);
      const createdOrd = res?.order || res?.data?.order || (res?._id ? res : null);
      if (!createdOrd) {
        throw new Error(res?.message || 'Server ne valid order response nahi bheja.');
      }

      placedOrderRef.current = createdOrd;
      setPlacedOrder(createdOrd);
      setTrackedOrder(createdOrd);
      if (createdOrd.orderNumber) {
        setTrackInput(createdOrd.orderNumber);
        try {
          localStorage.setItem(LAST_ORDER_STORAGE_KEY, createdOrd.orderNumber);
        } catch {
          // ignore storage errors
        }
        saveOrderToHistory(createdOrd.orderNumber);
        socket?.emit?.('order:subscribe', { orderNumber: createdOrd.orderNumber });
      }

      setCart([]);
      setTipAmount(0);
      setAppliedCoupon(null);
      setCouponCode('');
      setMergingIntoOrderId('');
      if (!mustSchedule) setScheduleMode('NOW');
      setCustomerForm((prev) => ({ ...prev, cookingInstructions: '' }));
      setCheckoutOpen(false);
      setCartOpen(false);

      if ((customerForm.paymentMethod || 'UPI') === 'UPI' && createdOrd?._id) {
        setUpiModalOpen(true);
      }

      if (res?.merged) {
        showToast(
          'success',
          `Items bill ${createdOrd.orderNumber} mein add ho gaye! Updated total: ₹${createdOrd.totalAmount}`
        );
      } else if (effectiveScheduled) {
        showToast(
          'success',
          `Order ${createdOrd.orderNumber} ${formatDateTime(scheduledSlot)} ke liye schedule ho gaya!`
        );
      } else {
        showToast('success', `Order ${createdOrd.orderNumber} place ho gaya!`);
      }
    } catch (err) {
      showToast('error', err?.message || 'Order place nahi ho paya. Kripya dubara try karein.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handlePayLaterSwitchToCod = useCallback(
    async (targetOrder) => {
      const activeOrder = targetOrder || placedOrder;
      if (!activeOrder?._id) {
        setUpiModalOpen(false);
        return;
      }

      try {
        setConfirmingPayment(true);
        const res = await erpApi.confirmUpiPayment(activeOrder._id, {
          paymentMethod: 'COD',
          paymentStatus: 'Pending (COD)',
        });

        const updatedOrder = res?.order ||
          res?.data?.order || {
            ...activeOrder,
            paymentMethod: 'COD',
            paymentStatus: 'Pending (COD)',
          };

        placedOrderRef.current = updatedOrder;
        setPlacedOrder(updatedOrder);
        setTrackedOrder((prev) =>
          prev && String(prev._id) === String(updatedOrder._id) ? updatedOrder : prev
        );
        setUpiModalOpen(false);
        showToast(
          'info',
          `Order #${updatedOrder.orderNumber || ''} Cash on Delivery (COD) mein switch ho gaya hai.`
        );
      } catch (err) {
        showToast('error', err?.message || 'COD mein update nahi ho paya.');
      } finally {
        setConfirmingPayment(false);
      }
    },
    [placedOrder, showToast]
  );

  const handleTrackOrder = async (e) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    setTrackingLoading(true);
    try {
      const res = await erpApi.trackOrder(trackInput.trim());
      setTrackedOrder(res?.order || null);
    } catch (err) {
      setTrackedOrder(null);
      showToast('error', err?.message || 'Order nahi mila.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleClearSavedProfile = () => {
    try {
      localStorage.removeItem(CUSTOMER_PROFILE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setCustomerForm(DEFAULT_CUSTOMER_FORM);
    showToast('info', 'Saved customer details clear kar di gayi hain.');
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (dietFilter === 'VEG' && p.isVeg === false) return false;
      if (dietFilter === 'NON_VEG' && p.isVeg !== false) return false;
      if (slotFilter !== 'ALL') {
        const slots =
          Array.isArray(p.mealSlots) && p.mealSlots.length > 0 ? p.mealSlots : ['Lunch', 'Dinner'];
        if (!slots.includes(slotFilter)) return false;
      }
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, dietFilter, slotFilter, searchQuery]);

  const totalCartItems = cart.reduce((s, c) => s + Number(c.qty || 1), 0);
  const trackedRider = getRiderDetails(trackedOrder);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: CHAI_THEME.bgCanvas,
        color: CHAI_THEME.ink,
        pb: { xs: 14, sm: 12 },
        overflowX: 'hidden',
      }}
    >
      {/* Top Chai House Navbar */}
      <Paper
        elevation={0}
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          borderBottom: `1px solid ${CHAI_THEME.border}`,
          bgcolor: 'rgba(253, 248, 242, 0.94)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <Container
          maxWidth="lg"
          sx={{
            px: { xs: 1.5, sm: 3 },
            py: { xs: 1.1, sm: 1.5 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
            <Box
              sx={{
                width: { xs: 38, sm: 44 },
                height: { xs: 38, sm: 44 },
                borderRadius: 2.5,
                background: `linear-gradient(135deg, ${CHAI_THEME.primary} 0%, ${CHAI_THEME.secondary} 100%)`,
                color: '#FFFDF9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 16px rgba(154, 52, 18, 0.22)',
                flexShrink: 0,
              }}
            >
              <LocalCafe fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography
                  variant="subtitle1"
                  fontWeight={800}
                  noWrap
                  sx={{ color: CHAI_THEME.ink, fontSize: { xs: '0.96rem', sm: '1.1rem' } }}
                >
                  {storeConfig?.businessName || storeConfig?.storeName || 'Kulhad & Masala Chai'}
                </Typography>

                {/* Read-Only Live Kitchen Status Badge (Admin Dashboard se hi change hoga) */}
                <Chip
                  size="small"
                  icon={
                    isKitchenAcceptingOrders ? (
                      <LockOpen sx={{ fontSize: '13px !important' }} />
                    ) : (
                      <Lock sx={{ fontSize: '13px !important' }} />
                    )
                  }
                  label={
                    isKitchenAcceptingOrders
                      ? 'Open Now'
                      : storeConfig?.temporaryPause
                      ? 'Paused • Schedule Open'
                      : 'Closed • Schedule Open'
                  }
                  sx={{
                    height: 22,
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    bgcolor: isKitchenAcceptingOrders ? '#DCFCE7' : '#FEE2E2',
                    color: isKitchenAcceptingOrders ? '#166534' : '#991B1B',
                    '& .MuiChip-icon': {
                      color: isKitchenAcceptingOrders ? '#166534' : '#991B1B',
                    },
                  }}
                />
              </Stack>
              <Typography
                variant="caption"
                noWrap
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  color: CHAI_THEME.inkMuted,
                  fontSize: { xs: '0.7rem', sm: '0.76rem' },
                }}
              >
                <AccessTime sx={{ fontSize: 13, color: CHAI_THEME.secondary }} />
                {operatingText}
              </Typography>
            </Box>
          </Box>

          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<TrackChanges sx={{ fontSize: 17 }} />}
              onClick={() => setTrackOpen(true)}
              sx={{
                borderColor: CHAI_THEME.border,
                color: CHAI_THEME.ink,
                bgcolor: CHAI_THEME.surface,
                fontWeight: 700,
                borderRadius: 2,
                '&:hover': { borderColor: CHAI_THEME.primary, bgcolor: CHAI_THEME.surfaceWarm },
              }}
            >
              Track
            </Button>
            <Button
              size="small"
              variant="outlined"
              component={Link}
              to="/orders"
              startIcon={<History sx={{ fontSize: 17 }} />}
              sx={{
                borderColor: CHAI_THEME.border,
                color: CHAI_THEME.ink,
                bgcolor: CHAI_THEME.surface,
                fontWeight: 700,
                borderRadius: 2,
                '&:hover': { borderColor: CHAI_THEME.primary, bgcolor: CHAI_THEME.surfaceWarm },
              }}
            >
              My Orders
            </Button>
            <IconButton
              onClick={() => setCartOpen(true)}
              aria-label="Open Cart"
              sx={{
                bgcolor: CHAI_THEME.surfaceWarm,
                border: `1px solid ${CHAI_THEME.border}`,
                color: CHAI_THEME.primary,
                '&:hover': { bgcolor: '#FDEBD0' },
              }}
            >
              <Badge
                badgeContent={totalCartItems}
                sx={{ '& .MuiBadge-badge': { bgcolor: CHAI_THEME.primary, color: '#fff' } }}
              >
                <ShoppingBag fontSize="small" />
              </Badge>
            </IconButton>
          </Stack>
        </Container>
      </Paper>

      <Container maxWidth="lg" sx={{ pt: { xs: 2, sm: 3 }, px: { xs: 1.5, sm: 3 } }}>
        {/* PROMINENT KITCHEN CLOSED + CUSTOMER SCHEDULE BANNER */}
        {storeConfig && !isKitchenAcceptingOrders && (
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2, sm: 2.5 },
              mb: 2.5,
              borderRadius: 3.5,
              bgcolor: '#FEF2F2',
              border: '2px solid #EF4444',
              boxShadow: '0 8px 24px rgba(185, 28, 28, 0.1)',
            }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', md: 'center' }}
              spacing={2}
            >
              <Box sx={{ flex: 1 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    icon={<Lock sx={{ fontSize: 14 }} />}
                    label={
                      storeConfig?.temporaryPause
                        ? 'KITCHEN TEMPORARILY PAUSED'
                        : 'KITCHEN CLOSED NOW'
                    }
                    sx={{
                      bgcolor: '#B91C1C',
                      color: '#FFFFFF',
                      fontWeight: 800,
                      fontSize: '0.7rem',
                    }}
                  />
                  <Chip
                    size="small"
                    icon={<EventAvailable sx={{ fontSize: 14 }} />}
                    label="Pre-Order / Schedule Active"
                    sx={{
                      bgcolor: '#FEF3C7',
                      color: '#92400E',
                      fontWeight: 800,
                      fontSize: '0.7rem',
                      border: '1px solid #F59E0B',
                    }}
                  />
                </Stack>

                <Typography variant="h6" fontWeight={800} sx={{ color: '#7F1D1D', mt: 1 }}>
                  {storeConfig?.closedMessage ||
                    `Kitchen abhi ${
                      storeConfig?.temporaryPause ? 'paused' : 'band'
                    } hai — par aap apna order advance me schedule kar sakte hain!`}
                </Typography>

                <Typography variant="body2" sx={{ color: '#991B1B', mt: 0.4 }}>
                  {storeConfig?.pauseReason ? `Reason: ${storeConfig.pauseReason} • ` : ''}
                  Timing: <strong>{operatingText}</strong>. Agar scheduled time tak kitchen order
                  accept nahi karta, toh order auto-cancel ho jayega.
                </Typography>
              </Box>

              {/* Quick Slot Selector + Schedule Button (Sirf Customer ke liye) */}
              <Stack
                spacing={1}
                sx={{
                  width: { xs: '100%', md: 290 },
                  flexShrink: 0,
                  bgcolor: '#FFFFFF',
                  p: 1.5,
                  borderRadius: 2.5,
                  border: '1px solid #FCA5A5',
                }}
              >
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Select Delivery Slot"
                  value={scheduledSlot}
                  onChange={(e) => {
                    setScheduledSlot(e.target.value);
                    setScheduleMode('LATER');
                  }}
                >
                  {scheduleSlots.map((s) => (
                    <MenuItem key={s.value} value={s.value}>
                      {s.label}
                    </MenuItem>
                  ))}
                </TextField>

                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<Schedule />}
                  onClick={handleOpenScheduleAction}
                  sx={{
                    bgcolor: '#B91C1C',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    borderRadius: 2,
                    textTransform: 'none',
                    '&:hover': { bgcolor: '#991B1B' },
                  }}
                >
                  {cart.length > 0
                    ? `Schedule Order (${selectedSlotLabel || 'Select Slot'})`
                    : 'Menu Dekhein & Schedule Karein'}
                </Button>
              </Stack>
            </Stack>
          </Paper>
        )}

        {/* Warm Chai Welcome Strip */}
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, sm: 2.5 },
            mb: 2.5,
            borderRadius: 3.5,
            background: isKitchenAcceptingOrders
              ? 'linear-gradient(120deg, #451A03 0%, #9A3412 58%, #D97706 100%)'
              : 'linear-gradient(120deg, #27272A 0%, #7C2D12 65%, #B45309 100%)',
            color: '#FFFDF9',
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="overline" sx={{ color: '#FDE68A', letterSpacing: 1.2, fontWeight: 700 }}>
              {isKitchenAcceptingOrders
                ? 'GARAM CHAI • KULHAD & SNACKS'
                : 'KITCHEN CLOSED • ADVANCE ORDER SCHEDULING OPEN'}
            </Typography>
            <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.25, mt: 0.25 }}>
              {isKitchenAcceptingOrders
                ? 'Kadak Masala Chai aur Tazaa Nashta — Seedha Aapke Darwaze Par'
                : 'Aaj Raat Ya Kal Ke Liye Apni Chai & Snacks Abhi Schedule Karein'}
            </Typography>
            <Typography variant="body2" sx={{ color: '#FFEDD5', mt: 0.5, opacity: 0.92 }}>
              Min order ₹{MIN_ORDER_SUBTOTAL} • Free delivery above ₹
              {Number(storeConfig?.freeDeliveryThreshold || 199)}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ flexShrink: 0 }}>
            <Button
              variant="contained"
              onClick={() =>
                document.getElementById('storefront-menu-section')?.scrollIntoView({ behavior: 'smooth' })
              }
              sx={{
                bgcolor: '#FFFDF9',
                color: CHAI_THEME.primary,
                fontWeight: 800,
                borderRadius: 2.5,
                px: 2.5,
                '&:hover': { bgcolor: '#FEF3C7' },
              }}
            >
              {isKitchenAcceptingOrders ? 'Explore Menu' : 'Browse & Schedule'}
            </Button>
          </Stack>
        </Paper>

        <BannerAndStoriesSection onNavigateLink={handleBannerNavigate} />

        {/* Active / Placed Order Card */}
        {placedOrder && (
          <Paper
            elevation={0}
            sx={{
              p: 2.25,
              mb: 2.5,
              borderRadius: 3,
              bgcolor: CHAI_THEME.surface,
              border: '1.5px solid',
              borderColor: ['Rejected', 'Cancelled'].includes(placedOrder.status)
                ? '#EF4444'
                : isOrderWaitingForKitchenAcceptance(placedOrder)
                ? CHAI_THEME.secondary
                : '#10B981',
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              gap={1.5}
            >
              <Box sx={{ flex: 1, width: '100%' }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="subtitle1" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
                    Bill / Order #{placedOrder.orderNumber}
                  </Typography>
                  <Chip
                    size="small"
                    icon={
                      isOrderWaitingForKitchenAcceptance(placedOrder) ? (
                        <HourglassTop sx={{ fontSize: 14 }} />
                      ) : (
                        <CheckCircle sx={{ fontSize: 14 }} />
                      )
                    }
                    label={
                      isOrderWaitingForKitchenAcceptance(placedOrder)
                        ? 'Kitchen accept karega'
                        : placedOrder.status
                    }
                    color={
                      ['Rejected', 'Cancelled'].includes(placedOrder.status)
                        ? 'error'
                        : isOrderWaitingForKitchenAcceptance(placedOrder)
                        ? 'warning'
                        : 'success'
                    }
                    sx={{ fontWeight: 700 }}
                  />
                  {placedOrder.isScheduled && (
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={<Schedule sx={{ fontSize: 14 }} />}
                      label={`Scheduled: ${formatDateTime(placedOrder.scheduledFor)}`}
                      sx={{ fontWeight: 700 }}
                    />
                  )}
                </Stack>

                <Typography variant="body2" sx={{ mt: 0.6, color: CHAI_THEME.inkMuted }}>
                  Items:{' '}
                  <strong style={{ color: CHAI_THEME.ink }}>
                    {(placedOrder.items || []).map((i) => `${i.name} x${i.qty}`).join(', ')}
                  </strong>
                </Typography>

                <Typography variant="body2" sx={{ mt: 0.4, color: CHAI_THEME.inkMuted }}>
                  Subtotal: <strong>₹{placedOrder.subtotal ?? placedOrder.totalAmount}</strong>
                  {getOrderTip(placedOrder) > 0 && (
                    <>
                      {' '}
                      • Rider Tip: <strong>₹{getOrderTip(placedOrder)}</strong>
                    </>
                  )}{' '}
                  • Total Bill:{' '}
                  <strong style={{ color: CHAI_THEME.primary }}>₹{placedOrder.totalAmount}</strong> (
                  {placedOrder.paymentMethod})
                </Typography>

                <OrderLiveInfo order={placedOrder} storeConfig={storeConfig} />

                {renderOrderPaymentAndStatusAlert(placedOrder, storeConfig)}
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {isOrderWaitingForKitchenAcceptance(placedOrder) && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleAddMoreItemsToSameBill(placedOrder)}
                    sx={{
                      borderColor: CHAI_THEME.primary,
                      color: CHAI_THEME.primary,
                      fontWeight: 700,
                      borderRadius: 2,
                    }}
                  >
                    Add More to Bill
                  </Button>
                )}
                {placedOrder.paymentMethod === 'UPI' &&
                  placedOrder.paymentStatus !== 'Paid' &&
                  !isOrderRejected(placedOrder) && (
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      onClick={() => setUpiModalOpen(true)}
                      sx={{ fontWeight: 700, borderRadius: 2 }}
                    >
                      UPI Details
                    </Button>
                  )}
                {canCustomerCancelOrder(placedOrder) && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<Cancel />}
                    onClick={() => openCancelOrderDialog(placedOrder)}
                    sx={{ fontWeight: 700, borderRadius: 2 }}
                  >
                    Cancel Order
                  </Button>
                )}
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  component="a"
                  href={buildWhatsAppOrderLink(placedOrder)}
                  target="_blank"
                  rel="noopener noreferrer"
                  startIcon={<WhatsApp />}
                  sx={{ fontWeight: 700, borderRadius: 2 }}
                >
                  Bill
                </Button>
                {isOrderTerminal(placedOrder) && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={dismissActiveOrder}
                    sx={{ color: CHAI_THEME.inkMuted, fontWeight: 700 }}
                  >
                    Hatao
                  </Button>
                )}
              </Stack>
            </Stack>
          </Paper>
        )}

        {/* Menu Filter & Search Card */}
        <Paper
          id="storefront-menu-section"
          elevation={0}
          sx={{
            p: { xs: 1.75, sm: 2.25 },
            mb: 2.5,
            borderRadius: 3,
            border: `1px solid ${CHAI_THEME.border}`,
            bgcolor: CHAI_THEME.surface,
            scrollMarginTop: '80px',
          }}
        >
          <Stack spacing={2}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search masala chai, kulhad coffee, poha, bun maska, snacks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search sx={{ color: CHAI_THEME.primary }} fontSize="small" />
                  </InputAdornment>
                ),
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2.5,
                  bgcolor: CHAI_THEME.bgCanvas,
                  '&.Mui-focused fieldset': { borderColor: CHAI_THEME.primary },
                },
              }}
            />

            <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5 }}>
              {['All', ...categories.map((c) => c.name || c)].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <Chip
                    key={cat}
                    label={cat}
                    clickable
                    onClick={() => setSelectedCategory(cat)}
                    sx={{
                      fontWeight: 700,
                      borderRadius: 2,
                      flexShrink: 0,
                      bgcolor: active ? CHAI_THEME.primary : CHAI_THEME.surfaceWarm,
                      color: active ? '#FFFDF9' : CHAI_THEME.ink,
                      border: `1px solid ${active ? CHAI_THEME.primary : CHAI_THEME.border}`,
                      '&:hover': {
                        bgcolor: active ? CHAI_THEME.primaryHover : '#FDEBD0',
                      },
                    }}
                  />
                );
              })}
            </Stack>

            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Stack direction="row" spacing={1}>
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'VEG', label: 'Pure Veg' },
                  { id: 'NON_VEG', label: 'Non-Veg' },
                ].map((d) => (
                  <Chip
                    key={d.id}
                    size="small"
                    label={d.label}
                    clickable
                    onClick={() => setDietFilter(d.id)}
                    sx={{
                      fontWeight: 700,
                      bgcolor: dietFilter === d.id ? CHAI_THEME.secondary : 'transparent',
                      color: dietFilter === d.id ? '#FFFDF9' : CHAI_THEME.inkMuted,
                      border: `1px solid ${CHAI_THEME.border}`,
                    }}
                  />
                ))}
              </Stack>

              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {['ALL', 'Breakfast', 'Lunch', 'Dinner', 'Late Night'].map((sl) => {
                  const active = slotFilter === sl;
                  return (
                    <Chip
                      key={sl}
                      size="small"
                      label={sl === 'ALL' ? 'All Slots' : sl}
                      clickable
                      onClick={() => setSlotFilter(sl)}
                      sx={{
                        fontWeight: 600,
                        bgcolor: active ? CHAI_THEME.ink : 'transparent',
                        color: active ? '#FFFDF9' : CHAI_THEME.inkMuted,
                        border: `1px solid ${CHAI_THEME.border}`,
                      }}
                    />
                  );
                })}
              </Stack>
            </Stack>
          </Stack>
        </Paper>

        {/* Menu Grid */}
        {loading ? (
          <Box sx={{ py: 7, textAlign: 'center' }}>
            <CircularProgress sx={{ color: CHAI_THEME.primary }} />
          </Box>
        ) : filteredProducts.length === 0 ? (
          <Paper
            elevation={0}
            sx={{
              p: 5,
              textAlign: 'center',
              borderRadius: 3,
              border: `1px solid ${CHAI_THEME.border}`,
              bgcolor: CHAI_THEME.surface,
            }}
          >
            <Typography variant="body1" fontWeight={600} sx={{ color: CHAI_THEME.inkMuted }}>
              Selected filter ke hisaab se koi item nahi mila.
            </Typography>
          </Paper>
        ) : (
          <Grid container spacing={2.25}>
            {filteredProducts.map((prod) => {
              const id = prod._id || prod.id || prod.name;
              const inStock = prod.inStock !== false;
              const isVeg = prod.isVeg !== false;
              return (
                <Grid item xs={12} sm={6} md={4} key={id}>
                  <Card
                    elevation={0}
                    sx={{
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      borderRadius: 3.5,
                      bgcolor: CHAI_THEME.surface,
                      border: `1px solid ${CHAI_THEME.border}`,
                      opacity: inStock ? 1 : 0.65,
                      transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: '0 10px 24px rgba(154, 52, 18, 0.08)',
                      },
                    }}
                  >
                    {prod.image && (
                      <CardMedia
                        component="img"
                        height="165"
                        image={prod.image}
                        alt={prod.name}
                        loading="lazy"
                        sx={{ objectFit: 'cover', borderBottom: `1px solid ${CHAI_THEME.border}` }}
                      />
                    )}
                    <CardContent sx={{ flex: 1, pb: 1.5 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Chip
                          size="small"
                          label={isVeg ? 'Veg' : 'Non-Veg'}
                          sx={{
                            fontWeight: 700,
                            fontSize: '0.7rem',
                            bgcolor: isVeg ? CHAI_THEME.badgeVegBg : CHAI_THEME.badgeNonVegBg,
                            color: isVeg ? CHAI_THEME.badgeVegText : CHAI_THEME.badgeNonVegText,
                          }}
                        />
                        <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted, fontWeight: 600 }}>
                          {prod.category || 'Chai & Snacks'} • {prod.prepTimeMins || 10}m
                        </Typography>
                      </Stack>

                      <Typography variant="subtitle1" fontWeight={800} sx={{ mt: 1.1, color: CHAI_THEME.ink }}>
                        {prod.name}
                      </Typography>

                      {prod.description && (
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.5,
                            color: CHAI_THEME.inkMuted,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {prod.description}
                        </Typography>
                      )}
                    </CardContent>

                    <Box
                      sx={{
                        px: 2,
                        pb: 2,
                        pt: 0.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Typography variant="subtitle1" fontWeight={800} sx={{ color: CHAI_THEME.primary }}>
                        ₹{Number(prod.price || 0)}
                      </Typography>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={!inStock}
                        onClick={() => openCustomizeOrAdd(prod)}
                        sx={{
                          borderRadius: 2,
                          fontWeight: 700,
                          px: 2,
                          bgcolor: !inStock
                            ? undefined
                            : isKitchenAcceptingOrders
                            ? CHAI_THEME.primary
                            : '#B45309',
                          '&:hover': {
                            bgcolor: isKitchenAcceptingOrders ? CHAI_THEME.primaryHover : '#92400E',
                          },
                        }}
                      >
                        {!inStock
                          ? 'Out of Stock'
                          : isKitchenAcceptingOrders
                          ? 'Add +'
                          : 'Schedule +'}
                      </Button>
                    </Box>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </Container>

      {/* Floating Bottom Cart Bar */}
      {cart.length > 0 && (
        <Paper
          elevation={8}
          sx={{
            position: 'fixed',
            bottom: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            width: { xs: 'calc(100% - 24px)', sm: 540 },
            p: 1.5,
            px: 2,
            borderRadius: 3.5,
            background: `linear-gradient(135deg, ${CHAI_THEME.ink} 0%, #4A230F 100%)`,
            color: '#FFFDF9',
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            border: '1px solid rgba(253, 230, 138, 0.25)',
          }}
        >
          <Box>
            <Typography variant="body2" fontWeight={800}>
              {totalCartItems} items • ₹{subtotal}
            </Typography>
            <Typography variant="caption" sx={{ color: '#FDE68A' }}>
              {isMergingSameBill
                ? `Adding to bill ${placedOrder.orderNumber}`
                : !meetsMinimumOrder
                ? `Add ₹${remainingForMinimum} more (Min ₹${MIN_ORDER_SUBTOTAL})`
                : isKitchenAcceptingOrders
                ? 'Ready to order'
                : `Closed • Schedule: ${selectedSlotLabel || 'Select slot'}`}
            </Typography>
          </Box>
          <Button
            variant="contained"
            onClick={() => setCartOpen(true)}
            sx={{
              bgcolor: CHAI_THEME.secondary,
              color: CHAI_THEME.ink,
              fontWeight: 800,
              borderRadius: 2.5,
              '&:hover': { bgcolor: '#F59E0B' },
            }}
          >
            {isKitchenAcceptingOrders ? 'View Cart' : 'Schedule Cart'}
          </Button>
        </Paper>
      )}

      {/* Customize Item Dialog */}
      <Dialog
        open={Boolean(customizingProduct)}
        onClose={() => setCustomizingProduct(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, bgcolor: CHAI_THEME.surface } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: CHAI_THEME.ink }}>
          Customize {customizingProduct?.name}
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: CHAI_THEME.border }}>
          {Array.isArray(customizingProduct?.variants) && customizingProduct.variants.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ color: CHAI_THEME.ink }} gutterBottom>
                Select Variant
              </Typography>
              <RadioGroup value={selectedVariant} onChange={(e) => setSelectedVariant(e.target.value)}>
                {customizingProduct.variants.map((v) => (
                  <FormControlLabel
                    key={v.name}
                    value={v.name}
                    control={
                      <Radio
                        size="small"
                        sx={{ color: CHAI_THEME.primary, '&.Mui-checked': { color: CHAI_THEME.primary } }}
                      />
                    }
                    label={`${v.name} (+₹${Number(v.priceDelta || 0)})`}
                  />
                ))}
              </RadioGroup>
            </Box>
          )}

          {Array.isArray(customizingProduct?.addOns) && customizingProduct.addOns.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ color: CHAI_THEME.ink }} gutterBottom>
                Add-ons
              </Typography>
              <Stack>
                {customizingProduct.addOns.map((a) => (
                  <FormControlLabel
                    key={a.name}
                    control={
                      <Checkbox
                        size="small"
                        checked={selectedAddons.includes(a.name)}
                        onChange={(e) => {
                          setSelectedAddons((prev) =>
                            e.target.checked ? [...prev, a.name] : prev.filter((name) => name !== a.name)
                          );
                        }}
                        sx={{ color: CHAI_THEME.primary, '&.Mui-checked': { color: CHAI_THEME.primary } }}
                      />
                    }
                    label={`${a.name} (+₹${Number(a.price || 0)})`}
                  />
                ))}
              </Stack>
            </Box>
          )}

          <TextField
            fullWidth
            size="small"
            label="Preference (e.g., Less sugar, Extra adrak)"
            value={itemNote}
            onChange={(e) => setItemNote(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCustomizingProduct(null)} sx={{ color: CHAI_THEME.inkMuted }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={confirmCustomItem}
            sx={{ bgcolor: CHAI_THEME.primary, fontWeight: 700, '&:hover': { bgcolor: CHAI_THEME.primaryHover } }}
          >
            {isKitchenAcceptingOrders ? 'Add to Cart' : 'Add to Schedule'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Cart Drawer */}
      <Drawer
        anchor="right"
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: '100%', sm: 400 },
            bgcolor: CHAI_THEME.surfaceWarm,
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
          },
        }}
      >
        <Box
          sx={{
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {/* Drawer Header */}
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ pb: 1.5, mb: 1.5, borderBottom: `1px solid ${CHAI_THEME.border}`, flexShrink: 0 }}
          >
            <Typography variant="h6" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
              Your Chai Cart ({totalCartItems})
            </Typography>
            <Button
              size="small"
              onClick={() => setCartOpen(false)}
              sx={{ color: CHAI_THEME.inkMuted, fontWeight: 700 }}
            >
              Close
            </Button>
          </Stack>

          {/* Scrollable Cart Items List */}
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
            {cart.length === 0 ? (
              <Typography variant="body2" sx={{ py: 5, textAlign: 'center', color: CHAI_THEME.inkMuted }}>
                Aapka cart abhi khali hai. Menu se kuch add karein!
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {cart.map((item, idx) => {
                  const keyId = item.lineKey ?? item._id ?? item.id;
                  return (
                    <Paper
                      key={keyId || `${item.name}-${idx}`}
                      elevation={0}
                      sx={{
                        p: 1.5,
                        borderRadius: 2.5,
                        bgcolor: CHAI_THEME.surface,
                        border: `1px solid ${CHAI_THEME.border}`,
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Box sx={{ pr: 1 }}>
                          <Typography variant="body2" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
                            {item.name} {item.variant ? `(${item.variant})` : ''}
                          </Typography>
                          {item.addOns?.length > 0 && (
                            <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted }} display="block">
                              Add-ons: {item.addOns.map((a) => a.name).join(', ')}
                            </Typography>
                          )}
                          {item.note && (
                            <Typography variant="caption" sx={{ color: CHAI_THEME.primary }} display="block">
                              Note: {item.note}
                            </Typography>
                          )}
                          <Typography variant="body2" fontWeight={700} sx={{ mt: 0.5, color: CHAI_THEME.primary }}>
                            ₹{Number(item.unitPrice ?? item.price ?? 0) * Number(item.qty || 1)}
                          </Typography>
                        </Box>

                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                          sx={{
                            bgcolor: CHAI_THEME.surfaceWarm,
                            borderRadius: 2,
                            border: `1px solid ${CHAI_THEME.border}`,
                            px: 0.5,
                            flexShrink: 0,
                          }}
                        >
                          <IconButton size="small" onClick={() => updateCartQty(keyId, -1)}>
                            <Remove fontSize="small" />
                          </IconButton>
                          <Typography variant="body2" fontWeight={800} sx={{ px: 0.5 }}>
                            {item.qty}
                          </Typography>
                          <IconButton size="small" onClick={() => updateCartQty(keyId, 1)}>
                            <Add fontSize="small" />
                          </IconButton>
                        </Stack>
                      </Stack>
                    </Paper>
                  );
                })}
              </Stack>
            )}
          </Box>

          {/* Bottom Summary + Min ₹120 Alert + Schedule Picker */}
          {cart.length > 0 && (
            <Box
              sx={{
                pt: 1.75,
                mt: 1.5,
                borderTop: `1px solid ${CHAI_THEME.border}`,
                bgcolor: CHAI_THEME.surface,
                p: 1.75,
                borderRadius: 3,
                flexShrink: 0,
              }}
            >
              {!meetsMinimumOrder && (
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.25,
                    mb: 1.25,
                    borderRadius: 2,
                    bgcolor: '#FEF2F2',
                    border: '1px solid #FCA5A5',
                  }}
                >
                  <Typography variant="caption" fontWeight={800} sx={{ color: '#B91C1C' }}>
                    ₹{MIN_ORDER_SUBTOTAL} se kam ka order accept nahi hota. ₹{remainingForMinimum} aur add karein.
                  </Typography>
                </Paper>
              )}

              {mustSchedule && (
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.25,
                    mb: 1.25,
                    borderRadius: 2,
                    bgcolor: '#FEF2F2',
                    border: '1px solid #FCA5A5',
                  }}
                >
                  <Typography variant="caption" fontWeight={800} sx={{ color: '#991B1B', display: 'block', mb: 0.75 }}>
                    Kitchen abhi band hai — apna Schedule Time chunein:
                  </Typography>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    value={scheduledSlot}
                    onChange={(e) => {
                      setScheduledSlot(e.target.value);
                      setScheduleMode('LATER');
                    }}
                    sx={{ bgcolor: '#FFFFFF' }}
                  >
                    {scheduleSlots.map((s) => (
                      <MenuItem key={s.value} value={s.value}>
                        {s.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </Paper>
              )}

              <Typography variant="caption" fontWeight={800} sx={{ color: CHAI_THEME.inkMuted }}>
                Delivery Partner Tip
              </Typography>
              <Stack direction="row" spacing={0.75} sx={{ my: 1 }} flexWrap="wrap" useFlexGap>
                {TIP_PRESETS.map((amt) => (
                  <Chip
                    key={amt}
                    size="small"
                    label={amt === 0 ? 'No Tip' : `₹${amt}`}
                    clickable
                    onClick={() => setTipAmount(amt)}
                    sx={{
                      fontWeight: 700,
                      bgcolor: tipAmount === amt ? CHAI_THEME.secondary : CHAI_THEME.surfaceWarm,
                      color: tipAmount === amt ? '#FFFDF9' : CHAI_THEME.ink,
                    }}
                  />
                ))}
              </Stack>

              <Stack direction="row" justifyContent="space-between" sx={{ mb: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  Grand Total
                </Typography>
                <Typography variant="subtitle1" fontWeight={800} sx={{ color: CHAI_THEME.primary }}>
                  ₹{grandTotal}
                </Typography>
              </Stack>

              <Button
                fullWidth
                variant="contained"
                disabled={!meetsMinimumOrder}
                onClick={() => {
                  if (!meetsMinimumOrder) return;
                  if (mustSchedule) setScheduleMode('LATER');
                  setCartOpen(false);
                  setCheckoutOpen(true);
                }}
                sx={{
                  bgcolor: CHAI_THEME.primary,
                  fontWeight: 800,
                  borderRadius: 2.5,
                  py: 1.1,
                  '&:hover': { bgcolor: CHAI_THEME.primaryHover },
                }}
              >
                {!meetsMinimumOrder
                  ? `Add ₹${remainingForMinimum} more (Min ₹${MIN_ORDER_SUBTOTAL})`
                  : mustSchedule
                  ? 'Proceed to Schedule Order'
                  : 'Proceed to Checkout'}
              </Button>
            </Box>
          )}
        </Box>
      </Drawer>

      {/* Checkout Dialog (PaperProps as form keeps scroll & sticky footer intact) */}
      <Dialog
        open={checkoutOpen}
        onClose={() => !placingOrder && setCheckoutOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          component: 'form',
          onSubmit: handlePlaceOrder,
          noValidate: true,
          sx: { borderRadius: 3, bgcolor: CHAI_THEME.surface },
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: CHAI_THEME.ink }}>
          {isMergingSameBill
            ? `Add Items to Bill #${placedOrder.orderNumber}`
            : mustSchedule
            ? 'Schedule Your Order'
            : 'Delivery & Payment Details'}
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: CHAI_THEME.border }}>
          <Stack spacing={2}>
            {!isMergingSameBill && (
              <>
                <TextField
                  required
                  size="small"
                  label="Full Name"
                  value={customerForm.name}
                  onChange={(e) => setCustomerForm((p) => ({ ...p, name: e.target.value }))}
                />
                <TextField
                  required
                  size="small"
                  label="10-Digit Mobile Number"
                  value={customerForm.phone}
                  inputProps={{ inputMode: 'numeric', maxLength: 10 }}
                  onChange={(e) =>
                    setCustomerForm((p) => ({ ...p, phone: sanitizePhone10(e.target.value) }))
                  }
                />
                <TextField
                  required
                  multiline
                  rows={2}
                  size="small"
                  label="Delivery Address"
                  value={customerForm.address}
                  onChange={(e) => setCustomerForm((p) => ({ ...p, address: e.target.value }))}
                />
                <TextField
                  size="small"
                  label="Area / Landmark"
                  value={customerForm.area}
                  onChange={(e) => setCustomerForm((p) => ({ ...p, area: e.target.value }))}
                />

                {/* Delivery time: Abhi ya Schedule (Kitchen closed hone par Abhi disabled) */}
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 2.5,
                    bgcolor: mustSchedule ? '#FEF2F2' : CHAI_THEME.surfaceWarm,
                    border: `1px solid ${mustSchedule ? '#FCA5A5' : CHAI_THEME.border}`,
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={800} sx={{ color: CHAI_THEME.ink, mb: 1 }}>
                    Delivery Time
                  </Typography>

                  {mustSchedule && (
                    <Alert severity="error" sx={{ mb: 1.25, borderRadius: 2, py: 0.25 }}>
                      Kitchen abhi band hai — immediate delivery available nahi hai. Neeche apna
                      schedule time select karein.
                    </Alert>
                  )}

                  <Stack direction="row" spacing={1}>
                    <Button
                      type="button"
                      size="small"
                      fullWidth
                      disabled={mustSchedule}
                      variant={!isScheduledOrder ? 'contained' : 'outlined'}
                      onClick={() => setScheduleMode('NOW')}
                      sx={{
                        borderRadius: 2,
                        fontWeight: 700,
                        textTransform: 'none',
                        bgcolor: !isScheduledOrder ? CHAI_THEME.primary : undefined,
                        borderColor: CHAI_THEME.border,
                        color: !isScheduledOrder ? '#FFF' : CHAI_THEME.ink,
                      }}
                    >
                      {mustSchedule ? 'Abhi (Closed)' : 'Abhi (Immediate)'}
                    </Button>
                    <Button
                      type="button"
                      size="small"
                      fullWidth
                      variant={isScheduledOrder ? 'contained' : 'outlined'}
                      startIcon={<Schedule />}
                      onClick={() => setScheduleMode('LATER')}
                      sx={{
                        borderRadius: 2,
                        fontWeight: 700,
                        textTransform: 'none',
                        bgcolor: isScheduledOrder ? '#B45309' : undefined,
                        borderColor: CHAI_THEME.border,
                        color: isScheduledOrder ? '#FFF' : CHAI_THEME.ink,
                      }}
                    >
                      Schedule Karein
                    </Button>
                  </Stack>

                  {isScheduledOrder && (
                    <TextField
                      select
                      fullWidth
                      size="small"
                      label="Delivery Slot"
                      value={scheduledSlot}
                      onChange={(e) => setScheduledSlot(e.target.value)}
                      sx={{ mt: 1.25, bgcolor: CHAI_THEME.surface }}
                      helperText="Agar kitchen is time tak order accept nahi karta, toh order auto-cancel ho jayega."
                    >
                      {scheduleSlots.length === 0 && (
                        <MenuItem disabled value="">
                          Koi slot available nahi
                        </MenuItem>
                      )}
                      {scheduleSlots.map((s) => (
                        <MenuItem key={s.value} value={s.value}>
                          {s.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                </Box>
              </>
            )}

            <TextField
              size="small"
              label="Cooking / Tea Instructions"
              value={customerForm.cookingInstructions}
              onChange={(e) =>
                setCustomerForm((p) => ({ ...p, cookingInstructions: e.target.value }))
              }
            />

            <Box>
              <Stack direction="row" spacing={1}>
                <TextField
                  size="small"
                  label="Coupon Code"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LocalOffer fontSize="small" sx={{ color: CHAI_THEME.secondary }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ flex: 1 }}
                />
                <Button
                  type="button"
                  variant="outlined"
                  onClick={handleApplyCoupon}
                  sx={{ borderColor: CHAI_THEME.primary, color: CHAI_THEME.primary, fontWeight: 700 }}
                >
                  Apply
                </Button>
              </Stack>
              {appliedCoupon && (
                <Box sx={{ mt: 0.75 }}>
                  <Chip
                    size="small"
                    color="success"
                    label={`${appliedCoupon.code} • ₹${discountAmount} off`}
                    onDelete={() => {
                      setAppliedCoupon(null);
                      setCouponCode('');
                    }}
                  />
                  {appliedCoupon.termsAndConditions && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      T&amp;C: {appliedCoupon.termsAndConditions}
                    </Typography>
                  )}
                </Box>
              )}
            </Box>

            <Box>
              <Typography variant="subtitle2" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
                Payment Method
              </Typography>
              <RadioGroup
                row
                value={customerForm.paymentMethod}
                onChange={(e) =>
                  setCustomerForm((p) => ({ ...p, paymentMethod: e.target.value }))
                }
              >
                <FormControlLabel value="UPI" control={<Radio size="small" />} label="UPI" />
                <FormControlLabel
                  value="COD"
                  control={<Radio size="small" />}
                  label="Cash on Delivery"
                />
              </RadioGroup>
            </Box>

            <Divider sx={{ borderColor: CHAI_THEME.border }} />

            <Paper
              elevation={0}
              sx={{
                p: 1.75,
                borderRadius: 2.5,
                bgcolor: CHAI_THEME.surfaceWarm,
                border: `1px solid ${CHAI_THEME.border}`,
              }}
            >
              <Stack spacing={0.5}>
                <Typography variant="body2">Subtotal: ₹{subtotal}</Typography>
                {discountAmount > 0 && (
                  <Typography variant="body2" color="success.main" fontWeight={700}>
                    Coupon Discount: -₹{discountAmount}
                  </Typography>
                )}
                <Typography variant="body2">
                  Delivery Fee: {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </Typography>
                <Typography variant="body2">Tax: ₹{taxAmount}</Typography>
                {cleanTip > 0 && <Typography variant="body2">Rider Tip: ₹{cleanTip}</Typography>}
                <Typography variant="subtitle1" fontWeight={800} sx={{ color: CHAI_THEME.primary, pt: 0.5 }}>
                  Total Payable: ₹{grandTotal}
                </Typography>
              </Stack>
            </Paper>

            {(customerForm.name || customerForm.phone || customerForm.address) && (
              <Button
                type="button"
                size="small"
                variant="text"
                startIcon={<DeleteOutline />}
                onClick={handleClearSavedProfile}
                sx={{ color: CHAI_THEME.inkMuted, alignSelf: 'flex-start' }}
              >
                Clear Saved Customer Details
              </Button>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            type="button"
            disabled={placingOrder}
            onClick={() => setCheckoutOpen(false)}
            sx={{ color: CHAI_THEME.inkMuted }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={placingOrder || (isScheduledOrder && !scheduledSlot)}
            sx={{
              bgcolor: isScheduledOrder ? '#B45309' : CHAI_THEME.primary,
              fontWeight: 800,
              borderRadius: 2,
              '&:hover': { bgcolor: CHAI_THEME.primaryHover },
            }}
          >
            {placingOrder
              ? 'Please wait...'
              : `${isScheduledOrder ? 'Schedule Order' : 'Place Order'} (₹${grandTotal})`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Track Order Dialog */}
      <Dialog
        open={trackOpen}
        onClose={() => setTrackOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, bgcolor: CHAI_THEME.surface } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: CHAI_THEME.ink }}>Track Your Order</DialogTitle>
        <DialogContent dividers sx={{ borderColor: CHAI_THEME.border }}>
          <Box component="form" onSubmit={handleTrackOrder} sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <TextField
              fullWidth
              size="small"
              label="Order Number (e.g. ORD-1024)"
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value)}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={trackingLoading}
              sx={{
                bgcolor: CHAI_THEME.primary,
                fontWeight: 700,
                '&:hover': { bgcolor: CHAI_THEME.primaryHover },
              }}
            >
              {trackingLoading ? 'Searching...' : 'Track'}
            </Button>
          </Box>

          {trackedOrder && (
            <Paper
              elevation={0}
              sx={{
                p: 2,
                borderRadius: 2.5,
                bgcolor: CHAI_THEME.surfaceWarm,
                border: `1px solid ${CHAI_THEME.border}`,
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                <Box>
                  <Typography variant="subtitle1" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
                    Order #{trackedOrder.orderNumber} — {trackedOrder.status}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.25, color: CHAI_THEME.inkMuted }}>
                    Total: <strong>₹{trackedOrder.totalAmount}</strong> ({trackedOrder.paymentMethod})
                  </Typography>
                </Box>

                {canCustomerCancelOrder(trackedOrder) && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<Cancel />}
                    onClick={() => openCancelOrderDialog(trackedOrder)}
                    sx={{ fontWeight: 700, borderRadius: 2 }}
                  >
                    Cancel Order
                  </Button>
                )}
              </Stack>

              <OrderLiveInfo order={trackedOrder} storeConfig={storeConfig} />

              {renderOrderPaymentAndStatusAlert(trackedOrder, storeConfig)}

              <CustomerOrderTrackerBox
                order={trackedOrder}
                onOrderLiveUpdate={handleTrackedOrderLiveUpdate}
              />

              {trackedRider && (trackedRider.name || trackedRider.phone) && !isOrderDispatched(trackedOrder) && (
                <Typography variant="body2" sx={{ mt: 1, fontWeight: 700, color: CHAI_THEME.ink }}>
                  Rider: {trackedRider.name || 'Assigned'}{' '}
                  {trackedRider.phone ? `(${trackedRider.phone})` : ''}
                </Typography>
              )}
            </Paper>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 1.5 }}>
          <Button component={Link} to="/orders" sx={{ color: CHAI_THEME.primary, fontWeight: 700 }}>
            Order History
          </Button>
          <Button onClick={() => setTrackOpen(false)} sx={{ color: CHAI_THEME.inkMuted }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Customer Cancel Order Confirmation Dialog */}
      <Dialog
        open={Boolean(cancelTargetOrder)}
        onClose={() => !cancellingOrder && setCancelTargetOrder(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          component: 'form',
          onSubmit: handleConfirmCancelOrder,
          sx: { borderRadius: 3, bgcolor: CHAI_THEME.surface },
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#991B1B' }}>
          Order #{cancelTargetOrder?.orderNumber} Cancel Karein?
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: CHAI_THEME.border }}>
          <Stack spacing={1.5}>
            <Typography variant="body2" sx={{ color: CHAI_THEME.inkMuted }}>
              Kya aap sach me apna order (₹{cancelTargetOrder?.totalAmount || 0}) cancel karna chahte hain?
            </Typography>

            <Box>
              <Typography variant="caption" fontWeight={700} sx={{ color: CHAI_THEME.ink }}>
                Cancel karne ka reason chunein:
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                {CANCEL_REASON_PRESETS.map((preset) => (
                  <Chip
                    key={preset}
                    size="small"
                    clickable
                    label={preset}
                    onClick={() => setCancelReason(preset)}
                    sx={{
                      fontWeight: 600,
                      bgcolor: cancelReason === preset ? '#FEE2E2' : CHAI_THEME.surfaceWarm,
                      color: cancelReason === preset ? '#991B1B' : CHAI_THEME.ink,
                      border: `1px solid ${
                        cancelReason === preset ? '#EF4444' : CHAI_THEME.border
                      }`,
                    }}
                  />
                ))}
              </Stack>
            </Box>

            <TextField
              fullWidth
              size="small"
              multiline
              rows={2}
              label="Reason (Optional)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />

            {cancelTargetOrder?.paymentMethod === 'UPI' &&
              ['Paid', 'Pending Verification'].includes(cancelTargetOrder?.paymentStatus) && (
                <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.78rem' }}>
                  Agar aapne UPI payment kar di hai, toh verification ke baad refund process kiya jayega.
                </Alert>
              )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            type="button"
            disabled={cancellingOrder}
            onClick={() => setCancelTargetOrder(null)}
            sx={{ color: CHAI_THEME.inkMuted, fontWeight: 700 }}
          >
            Nahi, Order Rakhein
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="error"
            disabled={cancellingOrder}
            sx={{ fontWeight: 800, borderRadius: 2 }}
          >
            {cancellingOrder ? 'Cancelling...' : 'Haan, Cancel Karein'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Direct UPI Payment Modal */}
      {DirectUpiPaymentModal && (
        <DirectUpiPaymentModal
          open={upiModalOpen}
          onClose={() => setUpiModalOpen(false)}
          onPayLaterCod={handlePayLaterSwitchToCod}
          order={placedOrder}
          amount={placedOrder?.totalAmount ?? grandTotal ?? 0}
          upiId={storeConfig?.upiId}
          payeeName={storeConfig?.storeName || storeConfig?.businessName || 'Indori Tea Night'}
          submitting={confirmingPayment}
          onConfirmPaid={({ paymentRef: refVal, customerUpiId: upiVal }) =>
            handleConfirmUpiPaid(placedOrder, { paymentRef: refVal, upiIdValue: upiVal })
          }
        />
      )}

      {/* Cancellation & Refund Policy Dialog */}
      <Dialog
        open={policyOpen}
        onClose={() => setPolicyOpen(false)}
        maxWidth="md"
        fullWidth
        scroll="paper"
      >
        <RefundPolicyPage onBack={() => setPolicyOpen(false)} />
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        onClose={(_, reason) => {
          if (reason === 'clickaway') return;
          setToast((t) => ({ ...t, open: false }));
        }}
      >
        <Alert severity={toast.severity || 'info'} variant="filled" sx={{ width: '100%' }}>
          {toast.message}
        </Alert>
      </Snackbar>

      {/* Storefront Footer */}
      <StoreFooter
        onOpenPolicy={() => setPolicyOpen(true)}
        instagramUrl={storeConfig?.instagramUrl || 'https://www.instagram.com/'}
        whatsappUrl={storeConfig?.whatsappUrl || 'https://wa.me/916263615262'}
        websiteUrl={storeConfig?.websiteUrl || 'https://indoriteanight.vercel.app'}
      />
    </Box>
  );
}