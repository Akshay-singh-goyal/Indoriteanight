import React, { useState, useEffect, useMemo, useRef } from 'react';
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
} from '@mui/material';
import {
  ShoppingBag,
  Add,
  Remove,
  Close,
  Search,
  AdminPanelSettings,
  AccessTime,
  CheckCircle,
  LocalCafe,
  TrackChanges,
  DeliveryDining,
  HourglassTop,
  WhatsApp,
  LocalOffer,
  DeleteOutline,
} from '@mui/icons-material';
import { erpApi, socket, connectSocket } from '../services/api';
import BannerAndStoriesSection from '../components/BannerAndStoriesSection';
import DirectUpiPaymentModal from '../components/DirectUpiPaymentModal';
import StoreFooter from '../components/StoreFooter';
import RefundPolicyPage from './RefundPolicyPage';
import CustomerOrderTrackerBox from '../components/CustomerOrderTrackerBox';

const MIN_ORDER_SUBTOTAL = 120;
const TIP_PRESETS = [0, 10, 20, 30, 50];
const CART_STORAGE_KEY = 'ck_customer_cart_v1';
const CUSTOMER_PROFILE_STORAGE_KEY = 'ck_customer_profile_v1';
const LAST_ORDER_STORAGE_KEY = 'ck_last_order_number_v1';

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

function loadSavedCustomerForm() {
  try {
    const saved = localStorage.getItem(CUSTOMER_PROFILE_STORAGE_KEY);
    if (!saved) return DEFAULT_CUSTOMER_FORM;
    const parsed = JSON.parse(saved);
    return {
      ...DEFAULT_CUSTOMER_FORM,
      name: parsed.name || '',
      phone: parsed.phone || '',
      address: parsed.address || '',
      area: parsed.area || '',
      paymentMethod: parsed.paymentMethod || 'UPI',
    };
  } catch {
    return DEFAULT_CUSTOMER_FORM;
  }
}

function isOrderWaitingForKitchenAcceptance(order) {
  if (!order) return false;
  const st = String(order.status || '').trim().toLowerCase();
  return st === 'new' || st === 'pending' || st === 'placed';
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
      : '\n\n⏳ *Waiting for kitchen accept you order*';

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
          {order.cancellationReason || 'Payment verify nahi ho payi ya order reject kiya gaya.'}
          {' — '}
          Adhik jankari ke liye <strong>WhatsApp Support</strong> par baat karein.
        </Alert>
      )}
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

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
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

  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [upiPaymentRef, setUpiPaymentRef] = useState('');
  const [customerUpiId, setCustomerUpiId] = useState('');
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  const [placedOrder, setPlacedOrder] = useState(null);
  const [mergingIntoOrderId, setMergingIntoOrderId] = useState('');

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

  const showToast = (severity, message) => {
    setToast({ open: true, severity, message });
  };

  // Keep latest order state accessible inside persistent socket listeners
  const placedOrderRef = useRef(placedOrder);
  const trackedOrderRef = useRef(trackedOrder);
  const mergingIntoOrderIdRef = useRef(mergingIntoOrderId);

  useEffect(() => {
    placedOrderRef.current = placedOrder;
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
        phone: customerForm.phone || '',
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

  const loadStorefront = async () => {
    setLoading(true);
    try {
      const res = await erpApi.getStorefrontConfig();
      setStoreConfig(res.settings || null);
      setCategories(Array.isArray(res.categories) ? res.categories : []);
      setProducts(Array.isArray(res.products) ? res.products : []);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStorefront();
    connectSocket();

    const handleStoreUpdate = (updated) => {
      if (updated) setStoreConfig(updated);
    };
    const handleMenuUpdate = () => {
      loadStorefront();
    };
    const handleOrderUpdate = (ord) => {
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
                ord.cancellationReason || 'Payment verify nahi ho payi.'
              }`
            );
          } else {
            showToast('info', `Order ${ord.orderNumber} status: ${ord.status}`);
          }
        }

        const rider = getRiderDetails(ord);
        if (rider?.name) {
          showToast(
            'info',
            `Delivery Partner Assigned: ${rider.name}${rider.phone ? ` (${rider.phone})` : ''}`
          );
        }
      }

      if (isSameTrackedOrder) {
        setTrackedOrder(ord);
      }
    };

    socket.on('store:updated', handleStoreUpdate);
    socket.on('menu:updated', handleMenuUpdate);
    socket.on('order:updated', handleOrderUpdate);

    return () => {
      socket.off('store:updated', handleStoreUpdate);
      socket.off('menu:updated', handleMenuUpdate);
      socket.off('order:updated', handleOrderUpdate);
    };
  }, []);

  const handleTrackedOrderLiveUpdate = (liveOrder) => {
    if (!liveOrder) return;
    setTrackedOrder(liveOrder);
    if (
      placedOrder &&
      (liveOrder._id === placedOrder._id || liveOrder.orderNumber === placedOrder.orderNumber)
    ) {
      setPlacedOrder(liveOrder);
    }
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
      const nextOrder = res?.order || orderObj;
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
      showToast('warning', `Order place ho gaya hai, par payment status update nahi hua: ${err.message}`);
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
    if (!product.inStock) {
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
    const variantObj = (product.variants || []).find((v) => v.name === variantName);
    const unitPrice = Number(product.price || 0) + Number(variantObj?.priceDelta || 0);
    const addonsTotal = (addonsList || []).reduce((sum, a) => sum + Number(a.price || 0), 0);
    const finalUnitPrice = unitPrice + addonsTotal;

    const lineKey = `${product._id || product.id}::${variantName || 'STD'}::${(addonsList || [])
      .map((a) => a.name)
      .sort()
      .join(',')}::${note.trim()}`;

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
          productId: product._id || product.id,
          name: product.name,
          image: product.image || '',
          isVeg: product.isVeg !== false,
          variant: variantName || '',
          addOns: addonsList || [],
          note: note.trim(),
          unitPrice: finalUnitPrice,
          foodCost: Number(product.foodCost || 0),
          qty: 1,
        },
      ];
    });

    showToast(
      'success',
      mergingIntoOrderId ? `${product.name} same bill ke liye add kiya gaya.` : `${product.name} cart mein add hua.`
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
        .map((item) => (item.lineKey === lineKey ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.qty || 1), 0),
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
    return Number(appliedCoupon.discountAmount || 0);
  }, [appliedCoupon, subtotal]);

  const cleanTip = Math.max(0, Number(tipAmount) || 0);

  const taxAmount = useMemo(() => {
    const gstPct = Number(storeConfig?.taxPercentage ?? 5);
    const taxable = Math.max(0, subtotal - discountAmount);
    return Math.round(taxable * (gstPct / 100));
  }, [storeConfig, subtotal, discountAmount]);

  const grandTotal = Math.max(0, subtotal - discountAmount + deliveryFee + taxAmount + cleanTip);
  const MIN_ORDER_AMOUNT = 120;
  const effectiveOrderAmount = Number(subtotal ?? grandTotal ?? 0);
  const isBelowMinOrder = effectiveOrderAmount < MIN_ORDER_AMOUNT;
  const amountShortForMinOrder = Math.max(0, MIN_ORDER_AMOUNT - effectiveOrderAmount);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      const res = await erpApi.validateCoupon({
        code: couponCode.trim().toUpperCase(),
        subtotal,
        phone: customerForm.phone.trim(),
      });
      setAppliedCoupon(res.coupon);
      showToast('success', `Coupon ${res.coupon.code} applied (₹${res.coupon.discountAmount} off).`);
    } catch (err) {
      setAppliedCoupon(null);
      showToast('error', err.message);
    }
  };

  const handlePlaceOrder = async (e) => {
    if (e) e.preventDefault();

    if (!meetsMinimumOrder) {
      showToast(
        'warning',
        `Minimum order subtotal ₹${MIN_ORDER_SUBTOTAL} hai. ₹${remainingForMinimum} aur add karein.`
      );
      return;
    }
    if (!isMergingSameBill) {
      if (
        !customerForm.name.trim() ||
        customerForm.phone.trim().length < 10 ||
        !customerForm.address.trim()
      ) {
        showToast('warning', 'Kripya apna naam, 10-digit mobile number aur delivery address bharein.');
        return;
      }
    }
    if (cart.length === 0) {
      showToast('warning', 'Aapka cart khali hai.');
      return;
    }

    setPlacingOrder(true);
    try {
      const payload = {
        source: 'Own Website',
        appendToOrderId: isMergingSameBill ? placedOrder._id : '',
        appendToOrderNumber: isMergingSameBill ? placedOrder.orderNumber : '',
        tipAmount: cleanTip,
        customer: {
          name: customerForm.name.trim() || placedOrder?.customerSnapshot?.name || '',
          phone: customerForm.phone.trim() || placedOrder?.customerSnapshot?.phone || '',
          address: customerForm.address.trim() || placedOrder?.customerSnapshot?.address || '',
          area:
            customerForm.area.trim() ||
            placedOrder?.customerSnapshot?.area ||
            storeConfig?.city ||
            'Main City',
        },
        cookingInstructions: customerForm.cookingInstructions.trim(),
        paymentMethod: customerForm.paymentMethod,
        couponCode: appliedCoupon?.code || '',
        items: cart.map((c) => ({
          productId: c.productId,
          name: c.name,
          qty: c.qty,
          price: c.unitPrice,
          variant: c.variant,
          addOns: c.addOns,
          note: c.note,
        })),
      };

      const res = await erpApi.createOrder(payload);
      const createdOrd = res.order;

      setPlacedOrder(createdOrd);
      setTrackedOrder(createdOrd);
      setTrackInput(createdOrd.orderNumber);
      try {
        localStorage.setItem(LAST_ORDER_STORAGE_KEY, createdOrd.orderNumber);
      } catch {
        // ignore storage errors
      }
      setCart([]);
      setTipAmount(0);
      setAppliedCoupon(null);
      setCouponCode('');
      setMergingIntoOrderId('');
      setCustomerForm((prev) => ({ ...prev, cookingInstructions: '' }));
      setCheckoutOpen(false);
      setCartOpen(false);

      if (customerForm.paymentMethod === 'UPI' && createdOrd?._id) {
        setUpiModalOpen(true);
      }

      if (res.merged) {
        showToast(
          'success',
          `Items bill ${createdOrd.orderNumber} mein add ho gaye! Updated total: ₹${createdOrd.totalAmount}`
        );
      } else {
        showToast('success', `Order ${createdOrd.orderNumber} place ho gaya!`);
      }
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleTrackOrder = async (e) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    setTrackingLoading(true);
    try {
      const res = await erpApi.trackOrder(trackInput.trim());
      setTrackedOrder(res.order);
    } catch (err) {
      setTrackedOrder(null);
      showToast('error', err.message);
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

  const isKitchenAcceptingOrders = Boolean(storeConfig?.isOpen && !storeConfig?.temporaryPause);
  const totalCartItems = cart.reduce((s, c) => s + c.qty, 0);
  const placedRider = getRiderDetails(placedOrder);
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
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography
                  variant="subtitle1"
                  fontWeight={800}
                  noWrap
                  sx={{ color: CHAI_THEME.ink, fontSize: { xs: '0.96rem', sm: '1.1rem' } }}
                >
                  {storeConfig?.businessName || 'Kulhad & Masala Chai'}
                </Typography>
                <Chip
                  size="small"
                  label={isKitchenAcceptingOrders ? 'Brewing Now' : 'Closed'}
                  sx={{
                    height: 20,
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    bgcolor: isKitchenAcceptingOrders ? '#FEF3C7' : '#FEE2E2',
                    color: isKitchenAcceptingOrders ? '#92400E' : '#991B1B',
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
                {storeConfig?.operatingHoursText || '10:00 PM – 7:30 AM • Fresh Kulhad & Snacks'}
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
              variant="contained"
              component={Link}
              to="/admin"
              startIcon={<AdminPanelSettings sx={{ fontSize: 17 }} />}
              sx={{
                bgcolor: CHAI_THEME.ink,
                color: '#FFFDF9',
                fontWeight: 700,
                borderRadius: 2,
                '&:hover': { bgcolor: '#432312' },
              }}
            >
              Admin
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
        {/* Warm Chai Welcome Strip */}
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, sm: 2.5 },
            mb: 2.5,
            borderRadius: 3.5,
            background: 'linear-gradient(120deg, #451A03 0%, #9A3412 58%, #D97706 100%)',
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
              GARAM CHAI • KULHAD & SNACKS
            </Typography>
            <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.25, mt: 0.25 }}>
              Kadak Masala Chai aur Tazaa Nashta — Seedha Aapke Darwaze Par
            </Typography>
            <Typography variant="body2" sx={{ color: '#FFEDD5', mt: 0.5, opacity: 0.92 }}>
              Min order ₹{MIN_ORDER_SUBTOTAL} • Free delivery above ₹
              {Number(storeConfig?.freeDeliveryThreshold || 199)}
            </Typography>
          </Box>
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
              flexShrink: 0,
              '&:hover': { bgcolor: '#FEF3C7' },
            }}
          >
            Explore Menu
          </Button>
        </Paper>

        <BannerAndStoriesSection onNavigateLink={handleBannerNavigate} />

        {!isKitchenAcceptingOrders && (
          <Alert severity="warning" sx={{ mb: 2, borderRadius: 2.5 }}>
            Chai & kitchen counter filhaal{' '}
            {storeConfig?.temporaryPause ? 'temporarily paused' : 'closed'} hai. Orders mein deri ho sakti hai.
          </Alert>
        )}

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
              <Box sx={{ flex: 1 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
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
                        ? 'Waiting for kitchen accept you order'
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
                  • Total Bill: <strong style={{ color: CHAI_THEME.primary }}>₹{placedOrder.totalAmount}</strong> (
                  {placedOrder.paymentMethod})
                </Typography>

                {renderOrderPaymentAndStatusAlert(placedOrder, storeConfig)}

                {placedRider && (placedRider.name || placedRider.phone) && (
                  <Box
                    sx={{
                      mt: 1.2,
                      p: 1.25,
                      borderRadius: 2,
                      bgcolor: CHAI_THEME.surfaceWarm,
                      border: `1px solid ${CHAI_THEME.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <DeliveryDining sx={{ color: CHAI_THEME.primary }} fontSize="small" />
                    <Typography variant="body2" fontWeight={700} sx={{ color: CHAI_THEME.ink }}>
                      Delivery Partner: {placedRider.name || 'Assigned'}
                      {placedRider.phone ? ` • ${placedRider.phone}` : ''}
                      {placedRider.vehicleNumber ? ` • ${placedRider.vehicleNumber}` : ''}
                    </Typography>
                  </Box>
                )}
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap">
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
                {placedOrder.paymentMethod === 'UPI' && placedOrder.paymentStatus !== 'Paid' && (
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

              <Stack direction="row" spacing={0.75} flexWrap="wrap">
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
                          bgcolor: CHAI_THEME.primary,
                          '&:hover': { bgcolor: CHAI_THEME.primaryHover },
                        }}
                      >
                        {!inStock ? 'Out of Stock' : 'Add +'}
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
                : meetsMinimumOrder
                ? 'Ready to order'
                : `Add ₹${remainingForMinimum} more (Min ₹${MIN_ORDER_SUBTOTAL})`}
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
            View Cart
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
            Add to Cart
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
              Your Chai Cart ({cart.reduce((sum, i) => sum + Number(i.qty || 1), 0)})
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
                {cart.map((item, idx) => (
                  <Paper
                    key={item.lineKey || item._id || item.id || `${item.name}-${idx}`}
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
                        <IconButton size="small" onClick={() => updateCartQty(item.lineKey ?? item._id ?? item.id, -1)}>
                          <Remove fontSize="small" />
                        </IconButton>
                        <Typography variant="body2" fontWeight={800} sx={{ px: 0.5 }}>
                          {item.qty}
                        </Typography>
                        <IconButton size="small" onClick={() => updateCartQty(item.lineKey ?? item._id ?? item.id, 1)}>
                          <Add fontSize="small" />
                        </IconButton>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>

          {/* Bottom Summary + Min ₹120 Alert */}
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
              {isBelowMinOrder && (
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
                    ₹{MIN_ORDER_AMOUNT} se kam ka order accept nahi hota. ₹{amountShortForMinOrder} aur add karein.
                  </Typography>
                </Paper>
              )}

              <Typography variant="caption" fontWeight={800} sx={{ color: CHAI_THEME.inkMuted }}>
                Delivery Partner Tip
              </Typography>
              <Stack direction="row" spacing={0.75} sx={{ my: 1 }} flexWrap="wrap">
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
                disabled={isBelowMinOrder}
                onClick={() => {
                  if (isBelowMinOrder) return;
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
                {isBelowMinOrder
                  ? `Add ₹${amountShortForMinOrder} more (Min ₹${MIN_ORDER_AMOUNT})`
                  : 'Proceed to Checkout'}
              </Button>
            </Box>
          )}
        </Box>
      </Drawer>

      {/* Checkout Dialog */}
      <Dialog
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, bgcolor: CHAI_THEME.surface } }}
      >
        <form onSubmit={handlePlaceOrder}>
          <DialogTitle sx={{ fontWeight: 800, color: CHAI_THEME.ink }}>
            {isMergingSameBill
              ? `Add Items to Bill #${placedOrder.orderNumber}`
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
                    onChange={(e) => setCustomerForm((p) => ({ ...p, phone: e.target.value }))}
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
                  variant="outlined"
                  onClick={handleApplyCoupon}
                  sx={{ borderColor: CHAI_THEME.primary, color: CHAI_THEME.primary, fontWeight: 700 }}
                >
                  Apply
                </Button>
              </Stack>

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
            <Button onClick={() => setCheckoutOpen(false)} sx={{ color: CHAI_THEME.inkMuted }}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={placingOrder}
              sx={{
                bgcolor: CHAI_THEME.primary,
                fontWeight: 800,
                borderRadius: 2,
                '&:hover': { bgcolor: CHAI_THEME.primaryHover },
              }}
            >
              {placingOrder ? 'Placing Order...' : `Place Order (₹${grandTotal})`}
            </Button>
          </DialogActions>
        </form>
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
              <Typography variant="subtitle1" fontWeight={800} sx={{ color: CHAI_THEME.ink }}>
                Order #{trackedOrder.orderNumber} — {trackedOrder.status}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5, color: CHAI_THEME.inkMuted }}>
                Total: <strong>₹{trackedOrder.totalAmount}</strong> ({trackedOrder.paymentMethod})
              </Typography>

              {renderOrderPaymentAndStatusAlert(trackedOrder, storeConfig)}

              <CustomerOrderTrackerBox
                order={trackedOrder}
                onOrderLiveUpdate={handleTrackedOrderLiveUpdate}
              />

              {trackedRider && (trackedRider.name || trackedRider.phone) && (
                <Typography variant="body2" sx={{ mt: 1, fontWeight: 700, color: CHAI_THEME.ink }}>
                  Rider: {trackedRider.name || 'Assigned'}{' '}
                  {trackedRider.phone ? `(${trackedRider.phone})` : ''}
                </Typography>
              )}
            </Paper>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 1.5 }}>
          <Button onClick={() => setTrackOpen(false)} sx={{ color: CHAI_THEME.inkMuted }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Direct UPI Payment Modal */}
      {DirectUpiPaymentModal && (
        <DirectUpiPaymentModal
          open={upiModalOpen}
          onClose={() => setUpiModalOpen(false)}
          order={placedOrder}
          amount={placedOrder?.totalAmount ?? grandTotal ?? 0}
          storeConfig={storeConfig}
          paymentRef={upiPaymentRef}
          onChangePaymentRef={setUpiPaymentRef}
          customerUpiId={customerUpiId}
          onChangeCustomerUpiId={setCustomerUpiId}
          submitting={confirmingPayment}
          onConfirmPaid={(refVal, upiVal) =>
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
        autoHideDuration={4000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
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