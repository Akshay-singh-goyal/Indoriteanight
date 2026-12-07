import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  IconButton,
  Chip,
  TextField,
  MenuItem,
  Switch,
  FormControlLabel,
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
} from 'lucide-react';
import { io } from 'socket.io-client';
import { http } from '../services/api';

const PARTNER_STORAGE_KEY = 'tapri_delivery_partner_phone_v1';
const ADMIN_EMERGENCY_PHONE = '919999999999'; // Apna admin emergency number daalein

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

const STAGE_FLOW = [
  { key: 'Assigned', label: 'New Order Assigned' },
  { key: 'Accepted', label: 'Order Accepted' },
  { key: 'ArrivedAtRestaurant', label: 'Arrived at Kitchen' },
  { key: 'PickedUp', label: 'Order Picked Up' },
  { key: 'ReachedCustomer', label: 'Reached Customer Location' },
  { key: 'Delivered', label: 'Delivered' },
];

// Built-in Web Audio API Loud Ringing Bell (No external MP3 needed)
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
  } catch (_) {}
}

export default function DeliveryPartnerDashboard() {
  const [partner, setPartner] = useState(null);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [loginPhone, setLoginPhone] = useState(
    () => localStorage.getItem(PARTNER_STORAGE_KEY) || ''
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
  const [notices, setNotices] = useState([]);
  const [tabIndex, setTabIndex] = useState(0); // 0: Active Orders, 1: Noticeboard, 2: History

  const [profileOpen, setProfileOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [bannerAlert, setBannerAlert] = useState('');

  const audioCtxRef = useRef(null);

  // Check if any assigned order is waiting for Accept/Reject -> ring long bell
  const pendingIncomingOrder = activeOrders.find((o) => o.deliveryStage === 'Assigned');

  useEffect(() => {
    if (!pendingIncomingOrder) return;

    playAlarmChime(audioCtxRef);
    const bellInterval = setInterval(() => {
      playAlarmChime(audioCtxRef);
    }, 1800);

    return () => clearInterval(bellInterval);
  }, [pendingIncomingOrder?._id]);

  const loadPartnerDashboard = useCallback(async (partnerId) => {
    if (!partnerId) return;
    try {
      const res = await http.get(`/delivery-partners/${partnerId}/dashboard`);
      if (res?.success) {
        setPartner(res.partner);
        setActiveOrders(res.activeOrders || []);
        setHistoryOrders(res.historyOrders || []);
        setNotices(res.notices || []);
      }
    } catch (_) {}
  }, []);

  // Auto-login if phone stored in localStorage
  useEffect(() => {
    const saved = localStorage.getItem(PARTNER_STORAGE_KEY);
    if (!saved) return;

    (async () => {
      setLoading(true);
      try {
        const res = await http.get(`/delivery-partners/by-phone/${saved}`);
        if (res?.success && res.partner) {
          setPartner(res.partner);
          await loadPartnerDashboard(res.partner._id);
        }
      } catch (_) {
      } finally {
        setLoading(false);
      }
    })();
  }, [loadPartnerDashboard]);

  // Real-time Socket.IO connection for instant order alerts & noticeboard updates
  useEffect(() => {
    if (!partner?._id) return;

    const socketUrl =
      import.meta?.env?.VITE_API_URL?.replace(/\/api\/?$/, '') ||
      window.location.origin;
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });

    socket.on('delivery:order_assigned', (payload) => {
      if (String(payload?.partnerId) === String(partner._id)) {
        loadPartnerDashboard(partner._id);
        setTabIndex(0);
      }
    });

    socket.on('delivery:stage_updated', () => {
      loadPartnerDashboard(partner._id);
    });

    socket.on('delivery:notices_updated', () => {
      loadPartnerDashboard(partner._id);
    });

    return () => {
      socket.disconnect();
    };
  }, [partner?._id, loadPartnerDashboard]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setBannerAlert('');
    setLoading(true);
    try {
      const res = await http.get(`/delivery-partners/by-phone/${loginPhone}`);
      if (res?.success && res.partner) {
        localStorage.setItem(PARTNER_STORAGE_KEY, res.partner.phone);
        setPartner(res.partner);
        await loadPartnerDashboard(res.partner._id);
      }
    } catch (err) {
      setBannerAlert(
        err?.response?.data?.message ||
          'Number registered nahi mila. Neeche "New Partner Registration" karein.'
      );
      setRegForm((p) => ({ ...p, phone: loginPhone }));
      setAuthMode('register');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setBannerAlert('');
    setLoading(true);
    try {
      const res = await http.post('/delivery-partners/register', regForm);
      if (res?.success && res.partner) {
        localStorage.setItem(PARTNER_STORAGE_KEY, res.partner.phone);
        setPartner(res.partner);
        await loadPartnerDashboard(res.partner._id);
      }
    } catch (err) {
      setBannerAlert(err?.response?.data?.message || 'Registration fail ho gayi.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleOnline = async (checked) => {
    if (!partner?._id) return;
    // Unlock browser audio on user gesture so incoming bell works reliably
    playAlarmChime(audioCtxRef);

    try {
      const res = await http.patch(`/delivery-partners/${partner._id}/status`, {
        isOnline: checked,
      });
      if (res?.success && res.partner) {
        setPartner(res.partner);
      }
    } catch (err) {
      setBannerAlert(err?.response?.data?.message || 'Status update nahi ho paaya.');
    }
  };

  const handleStageUpdate = async (orderId, nextStage) => {
    if (!partner?._id) return;
    setActionLoadingId(orderId);
    setBannerAlert('');
    try {
      const res = await http.patch(
        `/delivery-partners/${partner._id}/orders/${orderId}/stage`,
        { stage: nextStage }
      );
      if (res?.success) {
        await loadPartnerDashboard(partner._id);
      }
    } catch (err) {
      setBannerAlert(err?.response?.data?.message || 'Order status update fail hua.');
    } finally {
      setActionLoadingId('');
    }
  };

  // Opens WhatsApp directly with pre-filled live location request message for customer
  const handleRequestCustomerLocationWhatsApp = (order) => {
    const digits = String(order.customerPhone || '').replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setBannerAlert('Customer ka valid 10-digit WhatsApp number available nahi hai.');
      return;
    }

    const msg =
      `Namaste ${order.customerName || 'Ji'}, main *Indori Night Tea* se aapka delivery partner (${partner?.name || 'Rider'}) bol raha hoon. ` +
      `Aapka Order *#${order.orderNumber || ''}* lekar aa raha hoon. ` +
      `Kripya apni *Current Live Location* WhatsApp par share kar dein taaki main jaldi pahunch sakoon.`;

    const waUrl = `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleLogout = () => {
    localStorage.removeItem(PARTNER_STORAGE_KEY);
    setPartner(null);
    setActiveOrders([]);
    setHistoryOrders([]);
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
                Indori Night Tea — Rider Portal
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
                  onChange={(e) => setLoginPhone(e.target.value)}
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
                  onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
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
      {/* Top Header with Online/Offline Toggle, Profile & Emergency Call */}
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
                <Typography variant="subtitle1" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                  {partner.name}
                </Typography>
                <Typography variant="caption" sx={{ color: RIDER_THEME.inkMuted }}>
                  {partner.vehicleType} {partner.vehicleNumber ? `• ${partner.vehicleNumber}` : ''} •
                  Delivered: {partner.totalDeliveredCount || 0} | Earned: ₹{partner.totalEarnings || 0}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Paper
                elevation={0}
                sx={{
                  px: 1.25,
                  py: 0.25,
                  borderRadius: 99,
                  bgcolor: partner.isOnline ? '#DCFCE7' : '#FEE2E2',
                  border: `1px solid ${partner.isOnline ? '#86EFAC' : '#FCA5A5'}`,
                }}
              >
                <FormControlLabel
                  sx={{ m: 0 }}
                  control={
                    <Switch
                      size="small"
                      color="success"
                      checked={Boolean(partner.isOnline)}
                      onChange={(e) => handleToggleOnline(e.target.checked)}
                    />
                  }
                  label={
                    <Typography
                      variant="caption"
                      fontWeight={800}
                      sx={{ color: partner.isOnline ? '#166534' : '#991B1B' }}
                    >
                      {partner.isOnline ? 'ONLINE' : 'OFFLINE'}
                    </Typography>
                  }
                />
              </Paper>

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
                    Customer: <strong>{pendingIncomingOrder.customerName}</strong> • Your Payout:{' '}
                    <strong>₹{pendingIncomingOrder.riderPayout || 30}</strong>
                  </Typography>
                </Box>
              </Stack>

              <Stack direction="row" spacing={1}>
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

        {!partner.isOnline && (
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>
            Aap abhi <strong>OFFLINE</strong> hain. Naye orders receive karne ke liye upar se{' '}
            <strong>ONLINE</strong> switch on karein.
          </Alert>
        )}

        {bannerAlert && (
          <Alert severity="warning" sx={{ mb: 2, borderRadius: 2.5 }} onClose={() => setBannerAlert('')}>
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
                  Online rahein—admin assign karte hi bell bajegi aur poori order details yahan dikhengi.
                </Typography>
              </Paper>
            ) : (
              activeOrders.map((order) => {
                const stage = order.deliveryStage || 'Assigned';
                const busy = actionLoadingId === order._id;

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
                    {/* Top Row: Order # + Payout Highlight */}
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

                      {/* Delivery Partner Payout Badge */}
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

                    {/* Customer Details + Direct Call + WhatsApp Location Button */}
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
                          <Typography variant="subtitle1" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                            {order.customerName}
                          </Typography>
                          <Typography variant="body2" sx={{ color: RIDER_THEME.inkMuted }}>
                            Phone: <strong>{order.customerPhone}</strong>
                          </Typography>
                          <Typography variant="body2" sx={{ color: RIDER_THEME.ink, mt: 0.4 }}>
                            Address: {order.deliveryAddress}
                            {order.area ? ` (${order.area})` : ''}
                          </Typography>
                          {order.cookingInstructions && (
                            <Typography variant="caption" sx={{ color: RIDER_THEME.primary, fontWeight: 700 }}>
                              Note: {order.cookingInstructions}
                            </Typography>
                          )}
                        </Box>

                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          {/* Direct Call Icon Button */}
                          <Button
                            size="small"
                            variant="contained"
                            component="a"
                            href={`tel:${order.customerPhone}`}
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

                          {/* Want Customer Live Location on WhatsApp */}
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

                    {/* Order Items & Bill Collection Info */}
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" fontWeight={800} sx={{ color: RIDER_THEME.ink, mb: 0.75 }}>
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

                      <Alert
                        severity={order.paymentMethod === 'COD' ? 'warning' : 'success'}
                        sx={{ borderRadius: 2 }}
                      >
                        {order.paymentMethod === 'COD' ? (
                          <>
                            <strong>CASH ON DELIVERY (COD):</strong> Customer se{' '}
                            <strong>₹{order.totalAmount}</strong> cash collect karein.
                          </>
                        ) : (
                          <>
                            <strong>ONLINE / UPI ORDER (₹{order.totalAmount}):</strong> Payment mode{' '}
                            {order.paymentMethod} ({order.paymentStatus || 'Check with Admin'}).
                          </>
                        )}
                      </Alert>
                    </Box>

                    {/* Step-by-Step Delivery Action Buttons (Synced with Customer & Admin) */}
                    <Box>
                      <Typography variant="caption" fontWeight={800} sx={{ color: RIDER_THEME.inkMuted, display: 'block', mb: 1 }}>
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

                        {stage === 'ReachedCustomer' && (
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
                        )}
                      </Stack>
                    </Box>
                  </Paper>
                );
              })
            )}
          </Stack>
        )}

        {/* TAB 1: NOTICEBOARD (OFFERS & INCENTIVES) */}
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
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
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

        {/* TAB 2: TOTAL ORDER HISTORY */}
        {tabIndex === 2 && (
          <Stack spacing={1.5}>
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
              historyOrders.map((h) => (
                <Paper
                  key={h._id}
                  elevation={0}
                  sx={{
                    p: 1.75,
                    borderRadius: 3,
                    bgcolor: RIDER_THEME.surface,
                    border: `1px solid ${RIDER_THEME.border}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Box>
                    <Typography variant="subtitle2" fontWeight={800} sx={{ color: RIDER_THEME.ink }}>
                      Order #{h.orderNumber} — {h.customerName}
                    </Typography>
                    <Typography variant="caption" sx={{ color: RIDER_THEME.inkMuted }}>
                      {h.deliveryAddress} • Stage: {h.deliveryStage}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={`Payout ₹${h.riderPayout || 30}`}
                    sx={{ bgcolor: '#DCFCE7', color: '#166534', fontWeight: 800 }}
                  />
                </Paper>
              ))
            )}
          </Stack>
        )}
      </Box>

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
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            color="error"
            startIcon={<LogOut size={15} />}
            onClick={handleLogout}
          >
            Logout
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