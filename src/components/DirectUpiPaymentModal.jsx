import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Stack,
  TextField,
  Alert,
  Chip,
  Divider,
  IconButton,
} from '@mui/material';
import {
  QrCode2,
  Launch,
  ContentCopy,
  CheckCircle,
  Close,
  WhatsApp,
  Payment,
} from '@mui/icons-material';

const CHAI_MODAL_THEME = {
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

export function buildUpiPayUri({
  upiId,
  payeeName = 'Kulhad & Masala Chai',
  amount = 0,
  orderNumber = '',
}) {
  const cleanUpi = String(upiId || '').trim();
  const cleanAmount = Math.max(1, Number(amount) || 0);
  if (!cleanUpi) return '';

  const params = new URLSearchParams({
    pa: cleanUpi,
    pn: String(payeeName || 'Chai House').trim().slice(0, 50),
    am: String(cleanAmount),
    cu: 'INR',
    tn: orderNumber ? `Order ${orderNumber}` : 'Chai & Food Order',
  });

  return `upi://pay?${params.toString()}`;
}

export default function DirectUpiPaymentModal({
  open,
  onClose,
  order,
  upiId = '',
  payeeName = 'Kulhad & Masala Chai',
  whatsappUrl = '',
  onConfirmPaid,
  submitting = false,
}) {
  const [paymentRef, setPaymentRef] = useState('');
  const [customerUpiId, setCustomerUpiId] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedField, setCopiedField] = useState('');

  const resolvedUpiId =
    String(upiId || import.meta.env.VITE_DIRECT_UPI_ID || '').trim() || 'merchant@upi';
  const amount = Number(order?.totalAmount || 0);
  const orderNumber = order?.orderNumber || '';

  const upiUri = useMemo(
    () => buildUpiPayUri({ upiId: resolvedUpiId, payeeName, amount, orderNumber }),
    [resolvedUpiId, payeeName, amount, orderNumber]
  );

  useEffect(() => {
    if (!open) {
      setCopiedField('');
      return;
    }
    setPaymentRef('');
    setCustomerUpiId('');
  }, [open, orderNumber]);

  useEffect(() => {
    let active = true;
    if (!open || !upiUri) {
      setQrDataUrl('');
      return () => {
        active = false;
      };
    }

    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: {
        dark: CHAI_MODAL_THEME.ink,
        light: CHAI_MODAL_THEME.surface,
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [open, upiUri]);

  const handleCopy = async (text, key) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConfirmClick = () => {
    if (!onConfirmPaid) return;
    onConfirmPaid({
      paymentRef: paymentRef.trim(),
      customerUpiId: customerUpiId.trim(),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 3.5,
          m: { xs: 1.5, sm: 3 },
          bgcolor: CHAI_MODAL_THEME.bgCanvas,
          color: CHAI_MODAL_THEME.ink,
          border: `1px solid ${CHAI_MODAL_THEME.border}`,
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pb: 1.5,
          background: `linear-gradient(135deg, ${CHAI_MODAL_THEME.surfaceWarm} 0%, ${CHAI_MODAL_THEME.bgCanvas} 100%)`,
        }}
      >
        <Box>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Payment sx={{ color: CHAI_MODAL_THEME.primary }} fontSize="small" />
            <Typography variant="h6" fontWeight={800} sx={{ color: CHAI_MODAL_THEME.ink }}>
              Direct UPI Payment
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ color: CHAI_MODAL_THEME.inkMuted, fontWeight: 600 }}>
            Order #{orderNumber} • Payable:{' '}
            <strong style={{ color: CHAI_MODAL_THEME.primary }}>₹{amount}</strong>
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={submitting}>
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ borderColor: CHAI_MODAL_THEME.border }}>
        <Stack spacing={2}>
          <Alert
            severity="info"
            sx={{
              borderRadius: 2.5,
              fontSize: '0.8rem',
              bgcolor: CHAI_MODAL_THEME.surfaceWarm,
              color: CHAI_MODAL_THEME.ink,
              border: `1px solid ${CHAI_MODAL_THEME.border}`,
              '& .MuiAlert-icon': { color: CHAI_MODAL_THEME.secondary },
            }}
          >
            Mobile par <strong>Open UPI App</strong> tap karein (PhonePe / GPay / Paytm) ya neeche
            diya <strong>QR Code</strong> scan karein. Pay karne ke baad{' '}
            <strong>I Have Paid</strong> dabayein.
          </Alert>

          {/* Payee UPI ID Card */}
          <Box
            sx={{
              p: 1.5,
              borderRadius: 2.5,
              bgcolor: CHAI_MODAL_THEME.surface,
              border: `1px solid ${CHAI_MODAL_THEME.border}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: CHAI_MODAL_THEME.inkMuted }} display="block">
                Payee UPI ID ({payeeName})
              </Typography>
              <Typography variant="subtitle2" fontWeight={800} noWrap sx={{ color: CHAI_MODAL_THEME.ink }}>
                {resolvedUpiId}
              </Typography>
            </Box>
            <Chip
              size="small"
              icon={
                copiedField === 'upi' ? (
                  <CheckCircle fontSize="small" />
                ) : (
                  <ContentCopy fontSize="small" />
                )
              }
              label={copiedField === 'upi' ? 'Copied' : 'Copy UPI'}
              clickable
              onClick={() => handleCopy(resolvedUpiId, 'upi')}
              sx={{
                fontWeight: 700,
                bgcolor: copiedField === 'upi' ? '#ECFDF5' : CHAI_MODAL_THEME.surfaceWarm,
                color: copiedField === 'upi' ? '#065F46' : CHAI_MODAL_THEME.primary,
                border: `1px solid ${CHAI_MODAL_THEME.border}`,
              }}
            />
          </Box>

          {/* Direct UPI Intent Action */}
          {upiUri && (
            <Stack spacing={0.75}>
              <Button
                fullWidth
                variant="contained"
                size="large"
                component="a"
                href={upiUri}
                startIcon={<Launch />}
                sx={{
                  borderRadius: 2.5,
                  fontWeight: 800,
                  minHeight: 46,
                  bgcolor: CHAI_MODAL_THEME.primary,
                  color: '#FFFDF9',
                  boxShadow: '0 6px 14px rgba(154, 52, 18, 0.2)',
                  '&:hover': { bgcolor: CHAI_MODAL_THEME.primaryHover },
                }}
              >
                Open UPI App &amp; Pay ₹{amount}
              </Button>

              <Button
                fullWidth
                size="small"
                variant="text"
                startIcon={
                  copiedField === 'link' ? (
                    <CheckCircle fontSize="small" />
                  ) : (
                    <ContentCopy fontSize="small" />
                  )
                }
                onClick={() => handleCopy(upiUri, 'link')}
                sx={{ fontWeight: 700, color: CHAI_MODAL_THEME.inkMuted }}
              >
                {copiedField === 'link' ? 'UPI Payment Link Copied' : 'Copy UPI Intent Link'}
              </Button>
            </Stack>
          )}

          {/* QR Code Scanner Box */}
          {qrDataUrl && (
            <Box
              sx={{
                p: 2,
                borderRadius: 2.5,
                bgcolor: CHAI_MODAL_THEME.surface,
                border: `1px solid ${CHAI_MODAL_THEME.border}`,
                textAlign: 'center',
              }}
            >
              <Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center" mb={1}>
                <QrCode2 fontSize="small" sx={{ color: CHAI_MODAL_THEME.primary }} />
                <Typography variant="caption" fontWeight={800} sx={{ color: CHAI_MODAL_THEME.ink }}>
                  Scan QR Code • ₹{amount}
                </Typography>
              </Stack>
              <Box
                component="img"
                src={qrDataUrl}
                alt={`UPI QR Code for Order ${orderNumber}`}
                sx={{
                  width: 190,
                  height: 190,
                  borderRadius: 2.5,
                  border: `1px solid ${CHAI_MODAL_THEME.border}`,
                  display: 'inline-block',
                }}
              />
              <Typography
                variant="caption"
                display="block"
                sx={{ mt: 0.75, color: CHAI_MODAL_THEME.inkMuted }}
              >
                PhonePe, Google Pay, Paytm ya kisi bhi UPI scanner se scan karein
              </Typography>
            </Box>
          )}

          <Divider sx={{ borderColor: CHAI_MODAL_THEME.border }} />

          <TextField
            size="small"
            fullWidth
            label="Your UPI ID (Optional)"
            placeholder="e.g. name@okaxis or 98xxxxxxx@ybl"
            value={customerUpiId}
            onChange={(e) => setCustomerUpiId(e.target.value)}
            sx={{
              '& .MuiOutlinedInput-root': {
                bgcolor: CHAI_MODAL_THEME.surface,
                borderRadius: 2,
                '&.Mui-focused fieldset': { borderColor: CHAI_MODAL_THEME.primary },
              },
            }}
          />

          <TextField
            size="small"
            fullWidth
            label="UTR / UPI Reference No. (Optional)"
            placeholder="e.g. 434198765432"
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
            sx={{
              '& .MuiOutlinedInput-root': {
                bgcolor: CHAI_MODAL_THEME.surface,
                borderRadius: 2,
                '&.Mui-focused fieldset': { borderColor: CHAI_MODAL_THEME.primary },
              },
            }}
          />

          {whatsappUrl && (
            <Button
              fullWidth
              variant="outlined"
              color="success"
              component="a"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              startIcon={<WhatsApp />}
              sx={{ borderRadius: 2.5, fontWeight: 700, bgcolor: CHAI_MODAL_THEME.surface }}
            >
              Share Bill &amp; Payment Info on WhatsApp
            </Button>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2, bgcolor: CHAI_MODAL_THEME.surfaceWarm }}>
        <Button
          onClick={onClose}
          disabled={submitting}
          sx={{ color: CHAI_MODAL_THEME.inkMuted, fontWeight: 700 }}
        >
          Pay Later
        </Button>
        <Button
          variant="contained"
          disabled={submitting}
          startIcon={<CheckCircle />}
          onClick={handleConfirmClick}
          sx={{
            fontWeight: 800,
            borderRadius: 2,
            bgcolor: CHAI_MODAL_THEME.secondary,
            color: CHAI_MODAL_THEME.ink,
            '&:hover': { bgcolor: '#F59E0B' },
          }}
        >
          {submitting ? 'Saving...' : `I Have Paid ₹${amount}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}