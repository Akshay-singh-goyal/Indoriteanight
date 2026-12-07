import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  IconButton,
  Button,
  Link,
  Divider,
} from '@mui/material';
import {
  Coffee,
  Instagram,
  MessageCircle,
  Globe,
  FileText,
  Clock,
  Bike,
} from 'lucide-react';

const FOOTER_THEME = {
  surface: '#FFFFFF',
  warmSurface: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412',
  primaryHover: '#7C2D12',
  ink: '#29150A',
  inkMuted: '#6F4E37',
};

function normalizeHref(url, fallback = '/') {
  const value = String(url || '').trim();
  if (!value) return fallback;
  if (value.startsWith('/') || /^https?:\/\//i.test(value)) {
    return value;
  }
  return `https://${value}`;
}

export default function StoreFooter({
  onOpenPolicy,
  instagramUrl = 'https://instagram.com/',
  whatsappUrl = 'https://wa.me/919999999999',
  websiteUrl = '/',
  deliveryPartnerUrl = '/delivery-partner',
}) {
  const safeInstagram = normalizeHref(instagramUrl, 'https://instagram.com/');
  const safeWhatsapp = normalizeHref(whatsappUrl, 'https://wa.me/919999999999');
  const safeWebsite = normalizeHref(websiteUrl, '/');
  const safeDeliveryPartner = normalizeHref(deliveryPartnerUrl, '/delivery-partner');

  const isExternalPartner = /^https?:\/\//i.test(safeDeliveryPartner);

  const handlePolicyClick = (e) => {
    if (onOpenPolicy) {
      e.preventDefault();
      onOpenPolicy();
    }
  };

  return (
    <Box component="footer" sx={{ mt: 4, pb: 3 }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2, sm: 3 },
          borderRadius: 3.5,
          bgcolor: FOOTER_THEME.surface,
          border: `1px solid ${FOOTER_THEME.border}`,
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
        >
          {/* Brand & Indore Late-Night Info */}
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: 2,
                  bgcolor: FOOTER_THEME.warmSurface,
                  border: `1px solid ${FOOTER_THEME.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: FOOTER_THEME.primary,
                }}
              >
                <Coffee size={16} />
              </Box>
              <Typography variant="subtitle1" fontWeight={800} sx={{ color: FOOTER_THEME.ink }}>
                Indori Tea Night
              </Typography>
            </Stack>

            <Typography
              variant="caption"
              sx={{ color: FOOTER_THEME.inkMuted, display: 'block', mt: 0.6 }}
            >
              Kulhad chai, bun maska &amp; late-night snacks in Indore (Vijay Nagar, Palasia, Geeta Bhawan, LIG).
            </Typography>

            <Stack direction="row" spacing={0.6} alignItems="center" sx={{ mt: 0.6 }}>
              <Clock size={12} color={FOOTER_THEME.primary} />
              <Typography variant="caption" sx={{ color: FOOTER_THEME.primary, fontWeight: 700 }}>
                Open Nightly: 10:30 PM – 3:30 AM • Min Order ₹120
              </Typography>
            </Stack>
          </Box>

          {/* Delivery Partner CTA, Policy Link & Social Media Icons */}
          <Stack
            direction="row"
            spacing={1.25}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <Button
              size="small"
              variant="outlined"
              component="a"
              href={safeDeliveryPartner}
              target={isExternalPartner ? '_blank' : undefined}
              rel={isExternalPartner ? 'noopener noreferrer' : undefined}
              startIcon={<Bike size={15} />}
              sx={{
                borderColor: FOOTER_THEME.primary,
                color: FOOTER_THEME.primary,
                fontWeight: 800,
                fontSize: '0.8rem',
                borderRadius: 2,
                textTransform: 'none',
                '&:hover': {
                  bgcolor: FOOTER_THEME.warmSurface,
                  borderColor: FOOTER_THEME.primaryHover,
                },
              }}
            >
              Become an ITN Delivery Partner
            </Button>

            <Link
              href="/refund-policy"
              onClick={handlePolicyClick}
              underline="hover"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.6,
                px: 1.4,
                py: 0.75,
                borderRadius: 2,
                bgcolor: FOOTER_THEME.warmSurface,
                border: `1px solid ${FOOTER_THEME.border}`,
                color: FOOTER_THEME.primary,
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <FileText size={14} />
              Cancellation &amp; Refund Policy
            </Link>

            <IconButton
              size="small"
              component="a"
              href={safeInstagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              sx={{
                bgcolor: FOOTER_THEME.warmSurface,
                border: `1px solid ${FOOTER_THEME.border}`,
                color: FOOTER_THEME.ink,
                '&:hover': { bgcolor: '#FEF3C7', color: FOOTER_THEME.primary },
              }}
            >
              <Instagram size={16} />
            </IconButton>

            <IconButton
              size="small"
              component="a"
              href={safeWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              sx={{
                bgcolor: FOOTER_THEME.warmSurface,
                border: `1px solid ${FOOTER_THEME.border}`,
                color: FOOTER_THEME.ink,
                '&:hover': { bgcolor: '#FEF3C7', color: FOOTER_THEME.primary },
              }}
            >
              <MessageCircle size={16} />
            </IconButton>

            <IconButton
              size="small"
              component="a"
              href={safeWebsite}
              target={/^https?:\/\//i.test(safeWebsite) ? '_blank' : undefined}
              rel={/^https?:\/\//i.test(safeWebsite) ? 'noopener noreferrer' : undefined}
              aria-label="Storefront Home"
              sx={{
                bgcolor: FOOTER_THEME.warmSurface,
                border: `1px solid ${FOOTER_THEME.border}`,
                color: FOOTER_THEME.ink,
                '&:hover': { bgcolor: '#FEF3C7', color: FOOTER_THEME.primary },
              }}
            >
              <Globe size={16} />
            </IconButton>
          </Stack>
        </Stack>

        <Divider sx={{ my: 1.75, borderColor: FOOTER_THEME.border }} />

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={0.5}
        >
          <Typography variant="caption" sx={{ color: FOOTER_THEME.inkMuted }}>
            © {new Date().getFullYear()} Indori Tea Night. All rights reserved.
          </Typography>
          <Typography variant="caption" sx={{ color: FOOTER_THEME.inkMuted }}>
            Late-Night Kulhad Chai &amp; Bun Maska • Indore
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
}