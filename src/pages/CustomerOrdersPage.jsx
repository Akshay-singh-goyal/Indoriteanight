import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  AccessTime,
  ArrowBack,
  Cancel,
  CheckCircle,
  LocalShipping,
  Phone,
  ReceiptLong,
  Refresh,
  Restaurant,
  Schedule,
  Search,
} from '@mui/icons-material';
import { erpApi, joinOrderRoom, socket } from '../services/api';

const ORDER_THEME = {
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

const normalizePhone = (value = '') => String(value || '').replace(/\D/g, '').slice(-10);

function getSavedPhone() {
  try {
    const directPhone = normalizePhone(localStorage.getItem('ck_customer_phone') || '');
    if (directPhone.length === 10) return directPhone;

    const guestKeys = ['ck_guest_profile', 'ck_erp_guest', 'guestCustomer', 'customerProfile'];
    for (const key of guestKeys) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const p = normalizePhone(parsed?.phone || parsed?.mobile || '');
      if (p.length === 10) return p;
    }
  } catch {
    // Ignore storage read errors
  }
  return '';
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function getStatusChipStyle(status, autoCancelled) {
  const s = String(status || '').toLowerCase();
  if (autoCancelled || s.includes('cancel') || s.includes('reject')) {
    return { bgcolor: '#FEF2F2', color: '#991B1B', border: '1px solid #FECACA' };
  }
  if (s.includes('deliver')) {
    return { bgcolor: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0' };
  }
  if (s.includes('schedule')) {
    return { bgcolor: '#EFF6FF', color: '#1E40AF', border: '1px solid #BFDBFE' };
  }
  if (s.includes('prepar') || s.includes('dispatch') || s.includes('delivery') || s.includes('rider')) {
    return { bgcolor: '#FFFBEB', color: '#92400E', border: '1px solid #FDE68A' };
  }
  return { bgcolor: '#FFF7ED', color: '#9A3412', border: '1px solid #EAD7C0' };
}

export default function CustomerOrdersPage() {
  const navigate = useNavigate();
  const initialPhone = useMemo(() => getSavedPhone(), []);

  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [activePhone, setActivePhone] = useState(initialPhone);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [liveNotice, setLiveNotice] = useState('');

  const fetchOrdersByPhone = useCallback(async (rawPhone) => {
    const cleanPhone = normalizePhone(rawPhone);
    if (cleanPhone.length !== 10) {
      setError('Kripya valid 10-digit mobile number daalein.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setActivePhone(cleanPhone);
      try {
        localStorage.setItem('ck_customer_phone', cleanPhone);
      } catch {
        // Ignore storage write errors
      }

      const res = await erpApi.getCustomerOrders(cleanPhone);
      const list = Array.isArray(res?.orders)
        ? res.orders
        : Array.isArray(res)
        ? res
        : [];
      setOrders(list);
    } catch (err) {
      setError(err?.message || 'Orders fetch nahi ho paye.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialPhone.length === 10) {
      fetchOrdersByPhone(initialPhone);
    }
  }, [initialPhone, fetchOrdersByPhone]);

  // Join scoped customer room + order rooms and listen for real-time order:updated events
  useEffect(() => {
    if (!socket) return;

    const orderIds = orders.map((o) => o?._id).filter(Boolean);
    if (activePhone.length === 10 || orderIds.length > 0) {
      joinOrderRoom({ phone: activePhone });
      orderIds.forEach((id) => joinOrderRoom({ orderId: id }));
    }

    const handleOrderUpdated = (updatedOrder) => {
      if (!updatedOrder || !updatedOrder._id) return;

      const updatedPhone = normalizePhone(
        updatedOrder.customerPhone || updatedOrder.customerSnapshot?.phone || ''
      );
      const matchesPhone = activePhone.length === 10 && updatedPhone === activePhone;
      const matchesExistingOrder = orders.some(
        (item) => String(item._id) === String(updatedOrder._id)
      );

      if (!matchesPhone && !matchesExistingOrder) return;

      setOrders((prev) => {
        const idx = prev.findIndex((item) => String(item._id) === String(updatedOrder._id));
        if (idx === -1) {
          return matchesPhone ? [updatedOrder, ...prev] : prev;
        }
        const next = [...prev];
        next[idx] = { ...next[idx], ...updatedOrder };
        return next;
      });

      setLiveNotice(
        `Order #${updatedOrder.orderNumber || ''} updated: ${updatedOrder.status || 'Status changed'}`
      );
    };

    const handleConnect = () => {
      if (activePhone.length === 10) {
        joinOrderRoom({ phone: activePhone });
      }
      orders.forEach((o) => {
        if (o?._id) joinOrderRoom({ orderId: o._id });
      });
    };

    socket.on('order:updated', handleOrderUpdated);
    socket.on('connect', handleConnect);

    return () => {
      socket.off('order:updated', handleOrderUpdated);
      socket.off('connect', handleConnect);
    };
  }, [activePhone, orders]);

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchOrdersByPhone(phoneInput);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: ORDER_THEME.bgCanvas,
        color: ORDER_THEME.ink,
        pb: 6,
      }}
    >
      {/* Top Header Bar */}
      <Paper
        elevation={0}
        sx={{
          borderBottom: `1px solid ${ORDER_THEME.border}`,
          bgcolor: ORDER_THEME.surface,
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <Container maxWidth="md" sx={{ py: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <IconButton
                onClick={() => navigate('/')}
                size="small"
                sx={{
                  bgcolor: ORDER_THEME.surfaceWarm,
                  color: ORDER_THEME.primary,
                  border: `1px solid ${ORDER_THEME.border}`,
                }}
              >
                <ArrowBack fontSize="small" />
              </IconButton>
              <Box>
                <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                  My Orders &amp; Live Tracker
                </Typography>
                <Typography variant="caption" sx={{ color: ORDER_THEME.inkMuted }}>
                  Order history, ETA, dispatch status &amp; real-time updates
                </Typography>
              </Box>
            </Stack>

            <Button
              variant="contained"
              size="small"
              onClick={() => navigate('/')}
              startIcon={<Restaurant fontSize="small" />}
              sx={{
                borderRadius: 2,
                fontWeight: 800,
                textTransform: 'none',
                bgcolor: ORDER_THEME.primary,
                '&:hover': { bgcolor: ORDER_THEME.primaryHover },
              }}
            >
              Order Menu
            </Button>
          </Stack>
        </Container>
      </Paper>

      <Container maxWidth="md" sx={{ pt: 3 }}>
        {/* Phone Lookup Card */}
        <Paper
          elevation={0}
          sx={{
            p: 2.25,
            borderRadius: 3,
            bgcolor: ORDER_THEME.surface,
            border: `1px solid ${ORDER_THEME.border}`,
            mb: 2.5,
          }}
        >
          <Box component="form" onSubmit={handleSubmit}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                fullWidth
                size="small"
                label="Mobile Number (10 digits)"
                placeholder="e.g. 9826000000"
                value={phoneInput}
                onChange={(e) => setPhoneInput(normalizePhone(e.target.value))}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Phone fontSize="small" sx={{ color: ORDER_THEME.primary }} />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2.5,
                    bgcolor: ORDER_THEME.bgCanvas,
                  },
                }}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={loading}
                startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <Search />}
                sx={{
                  minWidth: { xs: '100%', sm: 145 },
                  borderRadius: 2.5,
                  fontWeight: 800,
                  textTransform: 'none',
                  bgcolor: ORDER_THEME.primary,
                  '&:hover': { bgcolor: ORDER_THEME.primaryHover },
                }}
              >
                {loading ? 'Loading...' : 'Find Orders'}
              </Button>
            </Stack>
          </Box>
        </Paper>

        {liveNotice && (
          <Alert
            severity="info"
            onClose={() => setLiveNotice('')}
            sx={{ mb: 2, borderRadius: 2.5, fontWeight: 600 }}
          >
            {liveNotice}
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
            {error}
          </Alert>
        )}

        {/* Orders List Header */}
        {activePhone.length === 10 && (
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1.5 }}
          >
            <Typography variant="subtitle1" fontWeight={800}>
              Orders for +91 {activePhone} ({orders.length})
            </Typography>
            <Button
              size="small"
              startIcon={<Refresh fontSize="small" />}
              onClick={() => fetchOrdersByPhone(activePhone)}
              disabled={loading}
              sx={{ fontWeight: 700, color: ORDER_THEME.primary, textTransform: 'none' }}
            >
              Refresh
            </Button>
          </Stack>
        )}

        {/* Loading State */}
        {loading && orders.length === 0 && (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <CircularProgress sx={{ color: ORDER_THEME.primary }} />
            <Typography variant="body2" sx={{ mt: 1.5, color: ORDER_THEME.inkMuted }}>
              Fetching your order history...
            </Typography>
          </Box>
        )}

        {/* Empty State */}
        {!loading && activePhone.length === 10 && orders.length === 0 && !error && (
          <Paper
            elevation={0}
            sx={{
              p: 4,
              textAlign: 'center',
              borderRadius: 3,
              bgcolor: ORDER_THEME.surface,
              border: `1px solid ${ORDER_THEME.border}`,
            }}
          >
            <ReceiptLong sx={{ fontSize: 40, color: ORDER_THEME.inkMuted, mb: 1 }} />
            <Typography variant="subtitle1" fontWeight={800}>
              Is number par koi order nahi mila
            </Typography>
            <Typography variant="body2" sx={{ color: ORDER_THEME.inkMuted, mt: 0.5, mb: 2 }}>
              Naya order place karne ke liye menu par jayein.
            </Typography>
            <Button
              variant="contained"
              onClick={() => navigate('/')}
              sx={{
                borderRadius: 2.5,
                fontWeight: 800,
                textTransform: 'none',
                bgcolor: ORDER_THEME.primary,
                '&:hover': { bgcolor: ORDER_THEME.primaryHover },
              }}
            >
              Explore Menu
            </Button>
          </Paper>
        )}

        {/* Orders Cards */}
        <Stack spacing={2}>
          {orders.map((order) => {
            const statusStyle = getStatusChipStyle(order.status, order.autoCancelled);
            const items = Array.isArray(order.items) ? order.items : [];
            const etaText = formatDateTime(order.estimatedDeliveryAt);
            const scheduledText = formatDateTime(order.scheduledFor);
            const dispatchedText = formatDateTime(order.delivery?.dispatchedAt);

            return (
              <Card
                key={order._id || order.orderNumber}
                elevation={0}
                sx={{
                  borderRadius: 3,
                  bgcolor: ORDER_THEME.surface,
                  border: `1px solid ${ORDER_THEME.border}`,
                }}
              >
                <CardContent sx={{ p: 2.25 }}>
                  {/* Top Row: Order Number & Status */}
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    spacing={1}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <Box>
                      <Typography variant="subtitle1" fontWeight={900}>
                        Order #{order.orderNumber}
                      </Typography>
                      <Typography variant="caption" sx={{ color: ORDER_THEME.inkMuted }}>
                        Placed: {formatDateTime(order.createdAt)} • {order.paymentMethod || 'COD'} (
                        {order.paymentStatus || 'Pending'})
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                      {order.isScheduled && (
                        <Chip
                          size="small"
                          icon={<Schedule fontSize="small" />}
                          label="Scheduled"
                          sx={{
                            fontWeight: 700,
                            bgcolor: '#EFF6FF',
                            color: '#1E40AF',
                            border: '1px solid #BFDBFE',
                          }}
                        />
                      )}
                      {order.autoCancelled && (
                        <Chip
                          size="small"
                          icon={<Cancel fontSize="small" />}
                          label="Auto-Cancelled"
                          sx={{
                            fontWeight: 700,
                            bgcolor: '#FEF2F2',
                            color: '#991B1B',
                            border: '1px solid #FECACA',
                          }}
                        />
                      )}
                      <Chip
                        size="small"
                        icon={<CheckCircle fontSize="small" />}
                        label={order.status || 'Placed'}
                        sx={{ fontWeight: 800, ...statusStyle }}
                      />
                    </Stack>
                  </Stack>

                  {/* Schedule / ETA / Dispatch Info Strip */}
                  {(scheduledText || etaText || dispatchedText || order.autoCancelReason) && (
                    <Box
                      sx={{
                        mt: 1.5,
                        p: 1.25,
                        borderRadius: 2,
                        bgcolor: ORDER_THEME.surfaceWarm,
                        border: `1px solid ${ORDER_THEME.border}`,
                      }}
                    >
                      <Stack spacing={0.5}>
                        {scheduledText && (
                          <Typography variant="caption" fontWeight={700} sx={{ color: '#1E40AF' }}>
                            Scheduled For: {scheduledText}
                          </Typography>
                        )}
                        {etaText && !order.autoCancelled && order.status !== 'Delivered' && (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <AccessTime sx={{ fontSize: 15, color: ORDER_THEME.primary }} />
                            <Typography variant="caption" fontWeight={700} sx={{ color: ORDER_THEME.ink }}>
                              Estimated Delivery: {etaText}
                              {order.etaMins ? ` (~${order.etaMins} mins)` : ''}
                            </Typography>
                          </Stack>
                        )}
                        {dispatchedText && (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <LocalShipping sx={{ fontSize: 15, color: '#065F46' }} />
                            <Typography variant="caption" fontWeight={700} sx={{ color: '#065F46' }}>
                              Dispatched At: {dispatchedText}
                            </Typography>
                          </Stack>
                        )}
                        {order.autoCancelReason && (
                          <Typography variant="caption" fontWeight={700} sx={{ color: '#991B1B' }}>
                            Reason: {order.autoCancelReason}
                          </Typography>
                        )}
                      </Stack>
                    </Box>
                  )}

                  <Divider sx={{ my: 1.5, borderColor: ORDER_THEME.border }} />

                  {/* Items Summary */}
                  <Stack spacing={0.5}>
                    {items.map((item, idx) => (
                      <Stack
                        key={`${item.productId || item.name}-${idx}`}
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography variant="body2" fontWeight={600}>
                          {item.qty} × {item.name}
                        </Typography>
                        <Typography variant="body2" fontWeight={700}>
                          ₹{Number(item.price || 0) * Number(item.qty || 1)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>

                  <Divider sx={{ my: 1.5, borderColor: ORDER_THEME.border }} />

                  {/* Bottom Row: Address & Total */}
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1}
                  >
                    <Typography variant="caption" sx={{ color: ORDER_THEME.inkMuted }}>
                      {order.customerSnapshot?.address || ''}
                      {order.customerSnapshot?.area ? ` • ${order.customerSnapshot.area}` : ''}
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={900} sx={{ color: ORDER_THEME.primary }}>
                      Total: ₹{Number(order.totalAmount || 0)}
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      </Container>
    </Box>
  );
}