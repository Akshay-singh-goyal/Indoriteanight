import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Button,
  TextField,
  Chip,
  Paper,
  Stack,
  Tabs,
  Tab,
  Collapse,
  CircularProgress,
  Snackbar,
  Alert,
  InputAdornment,
  Divider,
} from '@mui/material';
import {
  ArrowBack,
  Receipt,
  Replay,
  ExpandMore,
  ExpandLess,
  Search,
  LocalCafe,
  Phone,
} from '@mui/icons-material';
import { erpApi } from '../services/api';

const CART_STORAGE_KEY = 'ck_customer_cart_v1';
const CUSTOMER_PROFILE_STORAGE_KEY = 'ck_customer_profile_v1';
const ORDER_HISTORY_STORAGE_KEY = 'ck_order_history_v1';

const CHAI_THEME = {
  bgCanvas: '#FDF8F2',
  surface: '#FFFFFF',
  surfaceWarm: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412',
  primaryHover: '#7C2D12',
  secondary: '#D97706',
  ink: '#29150A',
  inkMuted: '#6F4E37',
};

const TABS = [
  { id: 'ALL', label: 'Sab' },
  { id: 'ACTIVE', label: 'Active' },
  { id: 'DELIVERED', label: 'Delivered' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

/* ---------------- helpers ---------------- */
const norm = (value) => String(value ?? '').trim().toLowerCase();
const isRejected = (order) => ['rejected', 'cancelled', 'canceled'].includes(norm(order?.status));
const isDelivered = (order) => norm(order?.status) === 'delivered';
const isTerminal = (order) => isRejected(order) || isDelivered(order);
const tsOf = (order) => {
  const timestamp = new Date(order?.createdAt || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
};
const getOrderNumber = (order) => String(order?.orderNumber ?? '').trim();
const toPositiveNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
}

function getOrderTip(order) {
  const amount = Number(order?.tipAmount ?? order?.delivery?.tipAmount ?? order?.deliveryMeta?.tipAmount ?? 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function buildLineKey(productId, variantName, addOns, note) {
  const addonKey = (addOns || []).map((a) => (typeof a === 'string' ? a : a.name)).sort().join(',');
  return `${productId}::${variantName || 'STD'}::${addonKey}::${String(note || '').trim()}`;
}

// Purane order ko CURRENT menu ke rate par cart mein badlo. Unavailable items skip.
function buildCartFromOrder(order, products) {
  const lines = [];
  const skipped = [];
  const safeProducts = Array.isArray(products) ? products : [];
  const orderItems = Array.isArray(order?.items) ? order.items : [];
  orderItems.forEach((it) => {
    const productIdFromOrder = it?.productId ?? it?.product?._id ?? it?.product?.id;
    const prod = safeProducts.find((p) => String(p?._id ?? p?.id) === String(productIdFromOrder));
    if (!prod || prod.inStock === false) {
      skipped.push(it?.name || 'Unavailable item');
      return;
    }
    const variants = Array.isArray(prod.variants) ? prod.variants : [];
    const availableAddOns = Array.isArray(prod.addOns) ? prod.addOns : [];
    const variantObj = variants.find((v) => v.name === it?.variant);
    const addOns = (Array.isArray(it?.addOns) ? it.addOns : [])
      .map((a) => {
        const nm = typeof a === 'string' ? a : a?.name;
        const cur = availableAddOns.find((x) => x.name === nm);
        return cur ? { name: cur.name, price: Number(cur.price || 0) } : null;
      })
      .filter(Boolean);
    const unitPrice =
      Math.max(0, Number(prod.price) || 0) +
      (Number(variantObj?.priceDelta) || 0) +
      addOns.reduce((sum, addOn) => sum + (Number(addOn.price) || 0), 0);
    const note = String(it?.note || '').trim();
    const productId = prod._id || prod.id;
    lines.push({
      lineKey: buildLineKey(productId, it.variant, addOns, note),
      productId,
      name: prod.name,
      image: prod.image || '',
      isVeg: prod.isVeg !== false,
      variant: it?.variant || '',
      addOns,
      note,
      unitPrice,
      foodCost: Number(prod.foodCost || 0),
      qty: toPositiveNumber(it?.qty, 1),
    });
  });
  return { lines, skipped };
}

function mergeLinesIntoSavedCart(lines) {
  const saved = readJson(CART_STORAGE_KEY, []);
  const next = Array.isArray(saved) ? [...saved] : [];
  (Array.isArray(lines) ? lines : []).forEach((line) => {
    const index = next.findIndex((item) => item?.lineKey === line.lineKey);
    if (index >= 0) {
      next[index] = {
        ...next[index],
        qty: toPositiveNumber(next[index]?.qty, 0) + toPositiveNumber(line.qty, 1),
      };
    } else {
      next.push({ ...line, qty: toPositiveNumber(line.qty, 1) });
    }
  });
  writeJson(CART_STORAGE_KEY, next);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const inr = (n) => `₹${Number(n || 0).toFixed(2)}`;

// Printable invoice (browser ke print dialog se PDF save ho jata hai)
function openInvoice(order, storeConfig) {
  if (!order) return false;
  const w = window.open('', '_blank', 'width=860,height=940');
  if (!w) return false;

  const cust = order.customerSnapshot || order.customer || {};
  const rows = (order.items || [])
    .map((i, idx) => {
      const qty = Number(i.qty || 1);
      const price = Number(i.price || 0);
      const extras = [i.variant, ...(i.addOns || []).map((a) => (typeof a === 'string' ? a : a.name))]
        .filter(Boolean)
        .join(', ');
      return `<tr><td>${idx + 1}</td><td>${esc(i.name)}${extras ? `<div class="sub">${esc(extras)}</div>` : ''}</td><td class="r">${qty}</td><td class="r">${inr(price)}</td><td class="r">${inr(qty * price)}</td></tr>`;
    })
    .join('');

  const subtotal = Number(order.subtotal ?? order.totalAmount ?? 0);
  const discount = Number(order.discountAmount ?? order.discount ?? 0);
  const deliveryFee = Number(order.deliveryFee || 0);
  const tax = Number(order.taxAmount || 0);
  const tip = getOrderTip(order);
  const gstPct = Number(storeConfig?.taxPercentage ?? 5);

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(order.orderNumber)}</title>
<style>
*{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;color:#29150A;margin:0;padding:32px;background:#fff}
.top{display:flex;justify-content:space-between;border-bottom:3px solid #9A3412;padding-bottom:14px}
h1{margin:0;font-size:22px;color:#9A3412}.muted{color:#6F4E37;font-size:12px;line-height:1.5}
.tag{font-size:26px;font-weight:800;text-align:right}
.meta{display:flex;justify-content:space-between;margin:18px 0;gap:20px}
.box{background:#FFF7ED;border:1px solid #EAD7C0;border-radius:10px;padding:12px 14px;flex:1;font-size:13px;line-height:1.55}
table{width:100%;border-collapse:collapse;margin-top:6px;font-size:13px}
th{background:#29150A;color:#fff;text-align:left;padding:9px}td{padding:9px;border-bottom:1px solid #EAD7C0;vertical-align:top}
.r{text-align:right}.sub{font-size:11px;color:#6F4E37}
.tot{margin-left:auto;width:290px;margin-top:14px;font-size:13px}
.tot div{display:flex;justify-content:space-between;padding:4px 0}
.grand{border-top:2px solid #29150A;margin-top:6px;padding-top:8px!important;font-weight:800;font-size:16px;color:#9A3412}
.foot{margin-top:34px;text-align:center;font-size:12px;color:#6F4E37}
@media print{body{padding:12px}}
</style></head><body>
<div class="top"><div><h1>${esc(storeConfig?.businessName || 'Kulhad & Masala Chai')}</h1>
<div class="muted">${esc(storeConfig?.address || '')}${storeConfig?.phone ? `<br>Phone: ${esc(storeConfig.phone)}` : ''}${storeConfig?.gstin ? `<br>GSTIN: ${esc(storeConfig.gstin)}` : ''}</div></div>
<div><div class="tag">INVOICE</div><div class="muted" style="text-align:right">#${esc(order.orderNumber)}<br>${esc(formatDateTime(order.createdAt))}</div></div></div>
<div class="meta">
<div class="box"><strong>Billed To</strong><br>${esc(cust.name)}<br>${esc(cust.phone)}<br>${esc(cust.address)}${cust.area ? `, ${esc(cust.area)}` : ''}</div>
<div class="box"><strong>Order Info</strong><br>Status: ${esc(order.status)}<br>Payment: ${esc(order.paymentMethod || 'UPI')} (${esc(order.paymentStatus || 'Pending')})${order.paymentMeta?.paymentRef ? `<br>UTR: ${esc(order.paymentMeta.paymentRef)}` : ''}${order.isScheduled ? `<br>Scheduled: ${esc(formatDateTime(order.scheduledFor))}` : ''}</div></div>
<table><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
<div class="tot">
<div><span>Subtotal</span><span>${inr(subtotal)}</span></div>
${discount > 0 ? `<div><span>Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ''}</span><span>-${inr(discount)}</span></div>` : ''}
<div><span>Delivery Fee</span><span>${deliveryFee > 0 ? inr(deliveryFee) : 'FREE'}</span></div>
<div><span>GST (${gstPct}%)</span><span>${inr(tax)}</span></div>
${tip > 0 ? `<div><span>Delivery Partner Tip</span><span>${inr(tip)}</span></div>` : ''}
<div class="grand"><span>Grand Total</span><span>${inr(order.totalAmount)}</span></div></div>
<div class="foot">Dhanyawad! Phir milenge ☕<br>Yeh computer-generated invoice hai.</div>
<script>window.onload=function(){setTimeout(function(){window.print()},350)}</script>
</body></html>`;

  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

/* ---------------- page ---------------- */
export default function OrderHistoryPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState(() => readJson(CUSTOMER_PROFILE_STORAGE_KEY, {})?.phone || '');
  const [phoneInput, setPhoneInput] = useState(phone);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [storeConfig, setStoreConfig] = useState(null);
  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('ALL');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState('');
  const [toast, setToast] = useState({ open: false, severity: 'info', message: '' });
  const requestIdRef = useRef(0);
  const showToast = useCallback((severity, message) => setToast({ open: true, severity, message }), []);

  useEffect(() => {
    let isMounted = true;

    const loadStorefront = async () => {
      try {
        const response = await erpApi.getStorefrontConfig();
        if (!isMounted) return;
        setStoreConfig(response?.settings || null);
        setProducts(Array.isArray(response?.products) ? response.products : []);
      } catch (error) {
        // Order history should remain usable even if menu/config loading fails.
        if (isMounted) setProducts([]);
      }
    };

    loadStorefront();
    return () => { isMounted = false; };
  }, []);

  const loadOrders = useCallback(
    async (phoneValue) => {
      const requestId = ++requestIdRef.current;
      setLoading(true);

      const ordersByNumber = new Map();
      const addOrder = (order) => {
        const orderNumber = getOrderNumber(order);
        if (order && orderNumber) ordersByNumber.set(orderNumber, order);
      };

      try {
        // 1) Fetch this customer's server-side order history, when supported.
        const cleanPhone = String(phoneValue || '').replace(/\D/g, '').slice(-10);
        if (cleanPhone.length === 10 && typeof erpApi.getCustomerOrders === 'function') {
          try {
            const response = await erpApi.getCustomerOrders(cleanPhone);
            const serverOrders = Array.isArray(response?.orders) ? response.orders : [];
            serverOrders.forEach(addOrder);
          } catch (error) {
            showToast('warning', error?.message || 'Server history load nahi ho payi. Local orders check kar rahe hain.');
          }
        }

        // 2) Check order numbers saved on this device and fetch their latest status.
        const savedHistory = readJson(ORDER_HISTORY_STORAGE_KEY, []);
        const localOrderNumbers = Array.isArray(savedHistory)
          ? [...new Set(savedHistory.map((entry) => {
              if (typeof entry === 'string' || typeof entry === 'number') return String(entry);
              return getOrderNumber(entry);
            }).filter(Boolean))]
          : [];

        const missingOrderNumbers = localOrderNumbers.filter((number) => !ordersByNumber.has(number));
        const trackedResults = await Promise.allSettled(
          missingOrderNumbers.map((number) => erpApi.trackOrder(number))
        );

        trackedResults.forEach((result) => {
          if (result.status === 'fulfilled') addOrder(result.value?.order);
        });

        if (requestId === requestIdRef.current) {
          setOrders([...ordersByNumber.values()].sort((a, b) => tsOf(b) - tsOf(a)));
        }
      } catch (error) {
        if (requestId === requestIdRef.current) {
          showToast('error', error?.message || 'Orders load nahi ho paaye. Dobara try karein.');
          setOrders([...ordersByNumber.values()].sort((a, b) => tsOf(b) - tsOf(a)));
        }
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadOrders(phone);
  }, [phone, loadOrders]);

  const handleSavePhone = (e) => {
    e.preventDefault();
    const clean = phoneInput.replace(/\D/g, '');
    if (clean.length !== 10) {
      showToast('warning', 'Sahi 10-digit mobile number daalein.');
      return;
    }
    const profile = readJson(CUSTOMER_PROFILE_STORAGE_KEY, {}) || {};
    writeJson(CUSTOMER_PROFILE_STORAGE_KEY, { ...profile, phone: clean });
    setPhone(clean);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === 'ACTIVE' && isTerminal(o)) return false;
      if (tab === 'DELIVERED' && !isDelivered(o)) return false;
      if (tab === 'CANCELLED' && !isRejected(o)) return false;
      if (!q) return true;
      return (
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        (Array.isArray(o.items) ? o.items : []).some((i) => String(i?.name || '').toLowerCase().includes(q))
      );
    });
  }, [orders, tab, query]);

  const stats = useMemo(() => {
    const delivered = orders.filter(isDelivered);
    return { count: delivered.length, spent: delivered.reduce((s, o) => s + Number(o.totalAmount || 0), 0) };
  }, [orders]);

  const handleRepeat = (order) => {
    if (!Array.isArray(products) || products.length === 0) {
      showToast('warning', 'Menu abhi load ho raha hai. Thodi der baad dobara try karein.');
      return;
    }
    const { lines, skipped } = buildCartFromOrder(order, products);
    if (lines.length === 0) {
      showToast('error', 'Is order ke items abhi available nahi hain.');
      return;
    }
    mergeLinesIntoSavedCart(lines);
    if (skipped.length) {
      showToast('warning', `${skipped.join(', ')} available nahi hai, baaki cart mein add ho gaye.`);
      setTimeout(() => navigate('/'), 1400);
    } else {
      navigate('/');
    }
  };

  const handleInvoice = (order) => {
    if (!openInvoice(order, storeConfig)) {
      showToast('warning', 'Popup blocked hai — invoice kholne ke liye popup allow karein.');
    }
  };

  const statusColor = (o) => (isRejected(o) ? 'error' : isDelivered(o) ? 'success' : 'warning');

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: CHAI_THEME.bgCanvas, color: CHAI_THEME.ink, pb: 6 }}>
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
        <Container maxWidth="md" sx={{ py: 1.25, px: { xs: 1.5, sm: 3 }, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button component={Link} to="/" startIcon={<ArrowBack />} sx={{ color: CHAI_THEME.ink, fontWeight: 700, minWidth: 0 }}>
            Menu
          </Button>
          <Box sx={{ flex: 1 }}>
            <Typography variant="subtitle1" fontWeight={800}>
              Meri Orders
            </Typography>
            <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted }}>
              {storeConfig?.businessName || 'Kulhad & Masala Chai'}
            </Typography>
          </Box>
          <LocalCafe sx={{ color: CHAI_THEME.primary }} />
        </Container>
      </Paper>

      <Container maxWidth="md" sx={{ pt: 2.5, px: { xs: 1.5, sm: 3 } }}>
        {!phone && (
          <Paper elevation={0} sx={{ p: 2, mb: 2, borderRadius: 3, border: `1px solid ${CHAI_THEME.border}`, bgcolor: CHAI_THEME.surface }}>
            <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>
              Apni saari orders dekhne ke liye mobile number daalein
            </Typography>
            <Box component="form" onSubmit={handleSavePhone} sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="10-digit mobile number"
                value={phoneInput}
                aria-label="10-digit mobile number"
                inputProps={{ inputMode: 'numeric', maxLength: 10 }}
                onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                InputProps={{ startAdornment: <InputAdornment position="start"><Phone fontSize="small" /></InputAdornment> }}
              />
              <Button type="submit" variant="contained" sx={{ bgcolor: CHAI_THEME.primary, fontWeight: 700, '&:hover': { bgcolor: CHAI_THEME.primaryHover } }}>
                Dikhao
              </Button>
            </Box>
          </Paper>
        )}

        {orders.length > 0 && (
          <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
            {[
              { label: 'Total Orders', value: orders.length },
              { label: 'Delivered', value: stats.count },
              { label: 'Total Kharcha', value: `₹${stats.spent}` },
            ].map((s) => (
              <Paper key={s.label} elevation={0} sx={{ flex: 1, p: 1.5, textAlign: 'center', borderRadius: 3, border: `1px solid ${CHAI_THEME.border}`, bgcolor: CHAI_THEME.surface }}>
                <Typography variant="h6" fontWeight={800} sx={{ color: CHAI_THEME.primary }}>
                  {s.value}
                </Typography>
                <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted, fontWeight: 600 }}>
                  {s.label}
                </Typography>
              </Paper>
            ))}
          </Stack>
        )}

        <Paper elevation={0} sx={{ p: 1.5, mb: 2, borderRadius: 3, border: `1px solid ${CHAI_THEME.border}`, bgcolor: CHAI_THEME.surface }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Order number ya item search karein"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" sx={{ color: CHAI_THEME.primary }} /></InputAdornment> }}
            sx={{ mb: 1, '& .MuiOutlinedInput-root': { borderRadius: 2.5, bgcolor: CHAI_THEME.bgCanvas } }}
          />
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 38,
              '& .MuiTab-root': { minHeight: 38, fontWeight: 700, textTransform: 'none' },
              '& .Mui-selected': { color: `${CHAI_THEME.primary} !important` },
              '& .MuiTabs-indicator': { bgcolor: CHAI_THEME.primary },
            }}
          >
            {TABS.map((t) => (
              <Tab key={t.id} value={t.id} label={t.label} />
            ))}
          </Tabs>
        </Paper>

        {loading ? (
          <Box sx={{ py: 7, textAlign: 'center' }}>
            <CircularProgress sx={{ color: CHAI_THEME.primary }} />
          </Box>
        ) : filtered.length === 0 ? (
          <Paper elevation={0} sx={{ p: 5, textAlign: 'center', borderRadius: 3, border: `1px solid ${CHAI_THEME.border}`, bgcolor: CHAI_THEME.surface }}>
            <LocalCafe sx={{ fontSize: 42, color: CHAI_THEME.border }} />
            <Typography variant="body1" fontWeight={700} sx={{ mt: 1, color: CHAI_THEME.inkMuted }}>
              Abhi tak koi order nahi mila.
            </Typography>
            <Button component={Link} to="/" variant="contained" sx={{ mt: 2, bgcolor: CHAI_THEME.primary, fontWeight: 700, '&:hover': { bgcolor: CHAI_THEME.primaryHover } }}>
              Chai Order Karein
            </Button>
          </Paper>
        ) : (
          <Stack spacing={1.75}>
            {filtered.map((o) => {
              const expanded = openId === (o._id || o.orderNumber);
              const key = o._id || o.orderNumber;
              return (
                <Paper key={key} elevation={0} sx={{ p: 2, borderRadius: 3, border: `1px solid ${CHAI_THEME.border}`, bgcolor: CHAI_THEME.surface }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" fontWeight={800}>
                        #{o.orderNumber}
                      </Typography>
                      <Typography variant="caption" sx={{ color: CHAI_THEME.inkMuted }}>
                        {formatDateTime(o.createdAt)}
                        {o.isScheduled ? ` • Scheduled: ${formatDateTime(o.scheduledFor)}` : ''}
                      </Typography>
                    </Box>
                    <Chip size="small" color={statusColor(o)} label={o.status} sx={{ fontWeight: 700 }} />
                  </Stack>

                  <Typography variant="body2" sx={{ mt: 1, color: CHAI_THEME.inkMuted }} noWrap={!expanded}>
                    {(Array.isArray(o.items) ? o.items : []).map((i) => `${i?.name || 'Item'} x${toPositiveNumber(i?.qty, 1)}`).join(', ')}
                  </Typography>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mt: 0.5, color: CHAI_THEME.primary }}>
                    {inr(o.totalAmount)} • {o.paymentMethod || 'Payment details unavailable'}
                  </Typography>

                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<Replay />}
                      onClick={() => handleRepeat(o)}
                      sx={{ bgcolor: CHAI_THEME.primary, fontWeight: 700, borderRadius: 2, '&:hover': { bgcolor: CHAI_THEME.primaryHover } }}
                    >
                      Repeat Order
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Receipt />}
                      onClick={() => handleInvoice(o)}
                      sx={{ borderColor: CHAI_THEME.border, color: CHAI_THEME.ink, fontWeight: 700, borderRadius: 2 }}
                    >
                      Invoice
                    </Button>
                    <Button
                      size="small"
                      variant="text"
                      endIcon={expanded ? <ExpandLess /> : <ExpandMore />}
                      onClick={() => setOpenId(expanded ? '' : key)}
                      sx={{ color: CHAI_THEME.inkMuted, fontWeight: 700 }}
                    >
                      Details
                    </Button>
                  </Stack>

                  <Collapse in={expanded} unmountOnExit>
                    <Divider sx={{ my: 1.5, borderColor: CHAI_THEME.border }} />
                    <Box sx={{ fontSize: '0.85rem', color: CHAI_THEME.inkMuted, lineHeight: 1.7 }}>
                      <div>Subtotal: {inr(o.subtotal ?? o.totalAmount)}</div>
                      <div>Delivery Fee: {Number(o.deliveryFee) > 0 ? inr(o.deliveryFee) : 'FREE'}</div>
                      {Number(o.taxAmount) > 0 && <div>Tax: {inr(o.taxAmount)}</div>}
                      {getOrderTip(o) > 0 && <div>Rider Tip: ₹{getOrderTip(o)}</div>}
                      <div>Payment: {o.paymentMethod || 'N/A'} ({o.paymentStatus || 'Pending'})</div>
                      {(o.customerSnapshot?.address || o.customer?.address) && (
                        <div>Address: {o.customerSnapshot?.address || o.customer?.address}</div>
                      )}
                      {isRejected(o) && o.cancellationReason && <div>Reason: {o.cancellationReason}</div>}
                    </Box>
                    {!isTerminal(o) && (
                      <Button
                        size="small"
                        sx={{ mt: 1, fontWeight: 700, color: CHAI_THEME.primary }}
                        onClick={() => {
                          try {
                            localStorage.setItem('ck_active_order_number_v1', o.orderNumber);
                          } catch {
                            // ignore storage errors
                          }
                          navigate('/');
                        }}
                      >
                        Live status dekhein
                      </Button>
                    )}
                  </Collapse>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Container>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
      >
        <Alert severity={toast.severity} variant="filled" sx={{ width: '100%' }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}