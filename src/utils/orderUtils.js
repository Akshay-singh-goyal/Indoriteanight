// Shared helpers for storefront + order history

export const MIN_ORDER_SUBTOTAL = 120;
export const TIP_PRESETS = [0, 10, 20, 30, 50];
export const CART_STORAGE_KEY = 'ck_customer_cart_v1';
export const CUSTOMER_PROFILE_STORAGE_KEY = 'ck_customer_profile_v1';
export const LAST_ORDER_STORAGE_KEY = 'ck_last_order_number_v1';
export const ACTIVE_ORDER_STORAGE_KEY = 'ck_active_order_number_v1';
export const ORDER_HISTORY_STORAGE_KEY = 'ck_order_history_v1';

export const CHAI_THEME = {
  bgCanvas: '#FDF8F2',
  surface: '#FFFFFF',
  surfaceWarm: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412',
  primaryHover: '#7C2D12',
  secondary: '#D97706',
  ink: '#29150A',
  inkMuted: '#6F4E37',
  badgeVegBg: '#ECFDF5',
  badgeVegText: '#065F46',
  badgeNonVegBg: '#FEF2F2',
  badgeNonVegText: '#991B1B',
};

/* ---------- safe storage ---------- */
export function safeGet(key, fallback = '') {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}
export function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
export function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
export function safeGetJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function getSavedOrderNumbers() {
  const list = safeGetJson(ORDER_HISTORY_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}
export function saveOrderToHistory(orderNumber) {
  if (!orderNumber) return;
  const list = getSavedOrderNumbers().filter((n) => n !== orderNumber);
  list.unshift(orderNumber);
  safeSet(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
}

/* ---------- status helpers ---------- */
export const norm = (s) => String(s || '').trim().toLowerCase();

export function isOrderWaitingForKitchenAcceptance(order) {
  if (!order) return false;
  return ['new', 'pending', 'placed'].includes(norm(order.status));
}
export function isRejectedOrder(order) {
  return ['rejected', 'cancelled', 'canceled'].includes(norm(order?.status));
}
export function isDeliveredOrder(order) {
  return norm(order?.status) === 'delivered';
}
export function isTerminalOrder(order) {
  return isRejectedOrder(order) || isDeliveredOrder(order);
}
// Admin "Dispatch" => Out for Delivery. ETA timer stops from here.
export function isDispatchedOrder(order) {
  if (!order) return false;
  return (
    ['out for delivery', 'dispatched', 'delivered'].includes(norm(order.status)) ||
    Boolean(order.delivery?.dispatchedAt || order.dispatchedAt)
  );
}

export function getRiderDetails(order) {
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

export function getOrderTip(order) {
  if (!order) return 0;
  return Number(order.tipAmount ?? order.delivery?.tipAmount ?? order.deliveryMeta?.tipAmount ?? 0) || 0;
}

/* ---------- time helpers ---------- */
export function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatDateTime(value) {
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

export function getScheduledAt(order) {
  if (!order?.isScheduled || !order?.scheduledFor) return 0;
  const t = new Date(order.scheduledFor).getTime();
  return Number.isNaN(t) ? 0 : t;
}

// ETA = explicit server value, else (created or scheduled time) + estimated minutes
export function getOrderEtaTime(order, storeConfig) {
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

/* ---------- schedule slots ---------- */
function parseHM(str, fallbackMin) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(str || ''));
  if (!m) return fallbackMin;
  return Number(m[1]) * 60 + Number(m[2]);
}

// Slots (15 min) in the next 24h that fall inside the kitchen's operating window.
// Needs storeConfig.openingTime / closingTime as "HH:mm" (defaults 22:00 -> 07:30).
export function buildScheduleSlots(storeConfig, now = new Date()) {
  const open = parseHM(storeConfig?.openingTime, 22 * 60);
  const close = parseHM(storeConfig?.closingTime, 7 * 60 + 30);
  const overnight = close <= open;
  const inWindow = (min) => (overnight ? min >= open || min < close : min >= open && min < close);
  const step = 15;
  const lead = Number(storeConfig?.scheduleLeadMins || 30);

  const start = new Date(now.getTime() + lead * 60000);
  start.setSeconds(0, 0);
  start.setMinutes(Math.ceil(start.getMinutes() / step) * step);

  const end = now.getTime() + 24 * 3600000;
  const todayStr = now.toDateString();
  const tomorrowStr = new Date(now.getTime() + 86400000).toDateString();
  const slots = [];

  for (let t = start.getTime(); t <= end && slots.length < 64; t += step * 60000) {
    const d = new Date(t);
    const min = d.getHours() * 60 + d.getMinutes();
    if (!inWindow(min)) continue;
    const day =
      d.toDateString() === todayStr ? 'Aaj' : d.toDateString() === tomorrowStr ? 'Kal' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    slots.push({ value: d.toISOString(), label: `${day}, ${time}` });
  }
  return slots;
}

/* ---------- cart helpers ---------- */
export function buildLineKey(productId, variantName, addOns, note) {
  const addonKey = (addOns || [])
    .map((a) => (typeof a === 'string' ? a : a.name))
    .sort()
    .join(',');
  return `${productId}::${variantName || 'STD'}::${addonKey}::${String(note || '').trim()}`;
}

// Re-price a past order using the CURRENT menu. Unavailable items are skipped.
export function buildCartFromOrder(order, products) {
  const lines = [];
  const skipped = [];
  (order?.items || []).forEach((it) => {
    const prod = (products || []).find((p) => String(p._id || p.id) === String(it.productId));
    if (!prod || prod.inStock === false) {
      skipped.push(it.name);
      return;
    }
    const variantObj = (prod.variants || []).find((v) => v.name === it.variant);
    const addOns = (it.addOns || [])
      .map((a) => {
        const nm = typeof a === 'string' ? a : a.name;
        const cur = (prod.addOns || []).find((x) => x.name === nm);
        return cur ? { name: cur.name, price: Number(cur.price || 0) } : null;
      })
      .filter(Boolean);
    const unitPrice =
      Number(prod.price || 0) +
      Number(variantObj?.priceDelta || 0) +
      addOns.reduce((s, a) => s + a.price, 0);
    const note = String(it.note || '').trim();
    const productId = prod._id || prod.id;
    lines.push({
      lineKey: buildLineKey(productId, it.variant, addOns, note),
      productId,
      name: prod.name,
      image: prod.image || '',
      isVeg: prod.isVeg !== false,
      variant: it.variant || '',
      addOns,
      note,
      unitPrice,
      foodCost: Number(prod.foodCost || 0),
      qty: Number(it.qty || 1),
    });
  });
  return { lines, skipped };
}

export function mergeLinesIntoSavedCart(lines) {
  const cart = safeGetJson(CART_STORAGE_KEY, []);
  const next = Array.isArray(cart) ? [...cart] : [];
  lines.forEach((l) => {
    const idx = next.findIndex((c) => c.lineKey === l.lineKey);
    if (idx > -1) next[idx] = { ...next[idx], qty: next[idx].qty + l.qty };
    else next.push(l);
  });
  safeSet(CART_STORAGE_KEY, JSON.stringify(next));
  return next;
}

/* ---------- WhatsApp links ---------- */
export function buildWhatsAppOrderLink(order) {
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

export function buildWhatsAppSupportLink(order, storeConfig) {
  const raw =
    storeConfig?.supportWhatsApp || storeConfig?.phone || import.meta.env.VITE_SUPPORT_WHATSAPP || '';
  const digits = String(raw).replace(/\D/g, '');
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

/* ---------- invoice (print / save as PDF) ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const inr = (n) => `₹${Number(n || 0).toFixed(2)}`;

export function openInvoice(order, storeConfig) {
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
.tag{font-size:26px;font-weight:800;text-align:right;color:#29150A}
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