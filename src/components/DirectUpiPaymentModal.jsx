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
  LocalShipping,
} from '@mui/icons-material';

const CHAI_MODAL_THEME = {
  bgCanvas: '#FDF8F2',
  surface: '#FFFFFF',
  surfaceWarm: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412',
  primaryHover: '#7C2D12',
  secondary: '#D97706',
  secondaryHover: '#B45309',
  ink: '#29150A',
  inkMuted: '#6F4E37',
};

export function buildUpiPayUri({
  upiId,
  payeeName = 'Indori Tea Night',
  amount = 0,
  orderNumber = '',
}) {
  const cleanUpi = String(upiId || '').trim();
  const cleanAmount = Math.max(1, Number(amount) || 0);
  if (!cleanUpi) return '';

  const params = new URLSearchParams({
    pa: cleanUpi,
    pn: String(payeeName || 'Indori Tea Night').trim().slice(0, 50),
    am: String(cleanAmount),
    cu: 'INR',
    tn: orderNumber ? `Order ${orderNumber}` : 'Indori Tea Night Order',
  });

  return `upi://pay?${params.toString()}`;
}

export default function DirectUpiPaymentModal({
  open,
  onClose,
  onPayLaterCod,
  order,
  amount: propAmount,
  upiId = '',
  payeeName = 'Indori Tea Night',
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
  const amount = Number(order?.totalAmount ?? propAmount ?? 0);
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
      // Ignore clipboard permission errors
    }
  };

  const handleConfirmClick = () => {
    if (!onConfirmPaid) return;
    onConfirmPaid({
      paymentRef: paymentRef.trim(),
      customerUpiId: customerUpiId.trim(),
    });
  };

  const handlePayLaterClick = async () => {
    if (submitting) return;
    if (typeof onPayLaterCod === 'function') {
      await onPayLaterCod(order);
      return;
    }
    onClose?.();
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : handlePayLaterClick}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 3.5,
          m: { xs: 1.5, sm: 3 },
          bgcolor: CHAI_MODAL_THEME.bgCanvas,
          color: CHAI_MODAL_THEME.ink,
          border: `1px solid ${CHAI_MODAL_THEME.border}`,
          overflow: 'hidden',
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          py: 1.75,
          px: 2.25,
          background: `linear-gradient(135deg, ${CHAI_MODAL_THEME.surfaceWarm} 0%, ${CHAI_MODAL_THEME.bgCanvas} 100%)`,
        }}
      >
        <Box>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Payment sx={{ color: CHAI_MODAL_THEME.primary }} fontSize="small" />
            <Typography variant="h6" fontWeight={800} sx={{ color: CHAI_MODAL_THEME.ink, lineHeight: 1.2 }}>
              Direct UPI Payment
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.6 }} flexWrap="wrap" useFlexGap>
            {orderNumber && (
              <Chip
                size="small"
                label={`#${orderNumber}`}
                sx={{
                  height: 22,
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  bgcolor: CHAI_MODAL_THEME.surface,
                  color: CHAI_MODAL_THEME.inkMuted,
                  border: `1px solid ${CHAI_MODAL_THEME.border}`,
                }}
              />
            )}
            <Typography variant="body2" sx={{ color: CHAI_MODAL_THEME.inkMuted, fontWeight: 700 }}>
              Payable:{' '}
              <Box component="span" sx={{ color: CHAI_MODAL_THEME.primary, fontWeight: 900 }}>
                ₹{amount}
              </Box>
            </Typography>
          </Stack>
        </Box>

        <IconButton
          size="small"
          onClick={handlePayLaterClick}
          disabled={submitting}
          aria-label="Close and switch to COD"
          sx={{ color: CHAI_MODAL_THEME.inkMuted }}
        >
          <Close fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ borderColor: CHAI_MODAL_THEME.border, px: 2.25, py: 2 }}>
        <Stack spacing={1.75}>
          <Alert
            severity="info"
            sx={{
              borderRadius: 2.5,
              fontSize: '0.78rem',
              py: 0.75,
              bgcolor: CHAI_MODAL_THEME.surfaceWarm,
              color: CHAI_MODAL_THEME.ink,
              border: `1px solid ${CHAI_MODAL_THEME.border}`,
              '& .MuiAlert-icon': { color: CHAI_MODAL_THEME.secondary },
            }}
          >
            UPI app se pay karein ya QR scan karein, phir <strong>I Have Paid</strong> dabayein. Baad mein pay karna ho toh <strong>Pay Later (COD)</strong> chunein.
          </Alert>

          {/* Payee UPI ID Card */}
          <Box
            sx={{
              p: 1.4,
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
              <Typography variant="caption" sx={{ color: CHAI_MODAL_THEME.inkMuted, fontWeight: 600 }} display="block">
                Payee UPI ID • {payeeName}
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
              label={copiedField === 'upi' ? 'Copied' : 'Copy'}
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
            <Stack spacing={0.5}>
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
                  minHeight: 44,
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
                sx={{ fontWeight: 700, color: CHAI_MODAL_THEME.inkMuted, fontSize: '0.75rem' }}
              >
                {copiedField === 'link' ? 'UPI Intent Link Copied' : 'Copy UPI Intent Link'}
              </Button>
            </Stack>
          )}

          {/* QR Code Scanner Box */}
          {qrDataUrl && (
            <Box
              sx={{
                p: 1.75,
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
                alt={`UPI QR Code for Order ${orderNumber || amount}`}
                sx={{
                  width: 176,
                  height: 176,
                  borderRadius: 2,
                  border: `1px solid ${CHAI_MODAL_THEME.border}`,
                  display: 'inline-block',
                }}
              />
              <Typography
                variant="caption"
                display="block"
                sx={{ mt: 0.6, color: CHAI_MODAL_THEME.inkMuted }}
              >
                PhonePe, GPay, Paytm ya kisi bhi UPI app se scan karein
              </Typography>
            </Box>
          )}

          <Divider sx={{ borderColor: CHAI_MODAL_THEME.border }} />

          {/* Optional Payment Proof Fields */}
          <Stack spacing={1.25}>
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
          </Stack>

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
              Share Order on WhatsApp
            </Button>
          )}
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          px: 2.25,
          py: 1.5,
          bgcolor: CHAI_MODAL_THEME.surfaceWarm,
          gap: 1,
          justifyContent: 'space-between',
        }}
      >
        <Button
          variant="outlined"
          onClick={handlePayLaterClick}
          disabled={submitting}
          startIcon={<LocalShipping fontSize="small" />}
          sx={{
            color: CHAI_MODAL_THEME.ink,
            borderColor: CHAI_MODAL_THEME.border,
            bgcolor: CHAI_MODAL_THEME.surface,
            fontWeight: 800,
            borderRadius: 2,
            textTransform: 'none',
            '&:hover': {
              borderColor: CHAI_MODAL_THEME.primary,
              bgcolor: '#FEF3C7',
            },
          }}
        >
          Pay Later (COD)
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
            textTransform: 'none',
            '&:hover': { bgcolor: CHAI_MODAL_THEME.secondaryHover, color: '#FFFDF9' },
          }}
        >
          {submitting ? 'Saving...' : `I Have Paid ₹${amount}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}