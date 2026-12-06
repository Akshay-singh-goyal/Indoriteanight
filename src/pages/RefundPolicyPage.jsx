import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Divider,
  Button,
  Chip,
} from '@mui/material';
import {
  ArrowLeft,
  RotateCcw,
  XCircle,
  Clock,
  ShieldCheck,
  AlertTriangle,
  UserCheck,
  PackageX,
} from 'lucide-react';

const POLICY_THEME = {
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

export default function RefundPolicyPage({ onBack }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: POLICY_THEME.canvas,
        py: { xs: 2.5, sm: 4 },
        px: { xs: 1.5, sm: 3 },
      }}
    >
      <Box sx={{ maxWidth: 880, mx: 'auto' }}>
        {onBack && (
          <Button
            startIcon={<ArrowLeft size={16} />}
            onClick={onBack}
            sx={{
              mb: 2,
              color: POLICY_THEME.ink,
              fontWeight: 700,
              borderRadius: 2.5,
            }}
          >
            Back to Storefront
          </Button>
        )}

        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, sm: 4 },
            borderRadius: 4,
            bgcolor: POLICY_THEME.surface,
            border: `1px solid ${POLICY_THEME.border}`,
          }}
        >
          <Stack spacing={1} sx={{ mb: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Chip
                size="small"
                label="Indori Night Tea"
                sx={{
                  bgcolor: POLICY_THEME.warmSurface,
                  color: POLICY_THEME.primary,
                  fontWeight: 800,
                  border: `1px solid ${POLICY_THEME.border}`,
                }}
              />
              <Typography variant="caption" sx={{ color: POLICY_THEME.inkMuted }}>
                Last Updated: December 2026 • Indore, Madhya Pradesh
              </Typography>
            </Stack>

            <Typography variant="h4" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
              Cancellation, COD &amp; Refund Policy
            </Typography>
            <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted }}>
              Freshly prepared kulhad chai, bun maska, and late-night snacks ke order rules
              (Operating Hours: 10:30 PM – 3:30 AM • Minimum Order: ₹120).
            </Typography>
          </Stack>

          <Divider sx={{ borderColor: POLICY_THEME.border, mb: 3 }} />

          <Stack spacing={3}>
            {/* Section 1: Cancellation & COD Penalty */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <XCircle size={19} color={POLICY_THEME.primary} />
                <Typography variant="h6" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
                  1. Order Cancellation &amp; COD Rules
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted, lineHeight: 1.75 }}>
                • <strong>Kitchen prep shuru hone se pehle:</strong> Order place karne ke turant
                baad (jab tak kitchen ne preparation shuru na ki ho) aap live support ya WhatsApp
                par cancellation ke liye sampark kar sakte hain.
                <br />• <strong>Prep / dispatch ke baad:</strong> Freshly prepared chai aur snacks
                ka preparation ya rider dispatch shuru hone ke baad cancellation accept nahi
                hoga.
                <br />• <strong>COD Cancellation Fee (10% Charge):</strong> Agar Cash on Delivery
                (COD) order dispatch/preparation ke baad cancel hota hai ya customer order receive
                nahi karta, toh us cancelled order ka <strong>10% penalty charge</strong> aapke
                next order par add kiya jayega.
                <br />• <strong>2 Baar COD Cancel Hone Par COD Band:</strong> Agar aapke account/phone
                par <strong>2 baar COD orders cancel</strong> hote hain, toh future orders ke liye{' '}
                <strong>Cash on Delivery (COD) band</strong> kar di jayegi aur sirf online/UPI
                payment hi available rahega.
                <br />• <strong>Wrong address / unreachable customer:</strong> Galat address,
                incomplete landmark, ya rider pahunchne par phone/location unreachable hone par
                order non-refundable/cancelled maana ja sakta hai.
              </Typography>
            </Box>

            {/* Section 2: Delivery Delay (+15 Min Buffer) & Refund Eligibility */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <RotateCcw size={19} color={POLICY_THEME.primary} />
                <Typography variant="h6" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
                  2. Delivery Delay (+15 Min Buffer) &amp; Refund Eligibility
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted, lineHeight: 1.75 }}>
                • <strong>Estimated Time + 15 Minutes Grace Buffer:</strong> Kisi kaaran se agar
                delivery mein delay hota hai, toh aapko bataye gaye estimated delivery time ke{' '}
                <strong>+15 minutes buffer</strong> ke baad aapki{' '}
                <strong>complete refund</strong> ki request valid maani jayegi (jab tak delay
                customer ki unreachable location/address ki wajah se na hua ho).
                <br />• <strong>Unprepared / undelivered paid order:</strong> Agar paid UPI order
                kitchen/store ki taraf se confirm ya deliver nahi ho pata, toh full refund diya
                jayega.
                <br />• <strong>Missing / spilled / wrong item:</strong> Delivery ke{' '}
                <strong>15 minutes</strong> ke andar clear photo ya unboxing/handover video proof ke
                saath report karne par verify karke refund ya replacement diya jayega.
              </Typography>
            </Box>

            {/* Section 3: Non-Refundable Items & Post-Handover Responsibility */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <PackageX size={19} color={POLICY_THEME.primary} />
                <Typography variant="h6" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
                  3. Non-Refundable Items &amp; Post-Delivery Responsibility
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted, lineHeight: 1.75 }}>
                • <strong>Packed Items Par Koi Refund Nahi:</strong> Sealed / packed snacks, biscuits,
                chips, beverages, ya packaged items open/tamper hone ya delivery ke baad{' '}
                <strong>koi refund nahi milega</strong> (jab tak item factory-damaged/expired na ho
                aur handover ke waqt proof na diya gaya ho).
                <br />• <strong>Delivery Boy Ke Jaane Ke Baad Ki Zimmedari:</strong> Chai ya order{' '}
                <strong>delivery boy ke jaane ke baad</strong> girne, thandi hone, spilled hone, ya
                kisi bhi damage/loss ki poori <strong>zimmedari aapki rahegi</strong>—uske baad
                kisi bhi tarah ka refund nahi milega. Kripya handover ke waqt hi order check kar
                lein.
                <br />• <strong>Late reporting / subjective taste:</strong> Delivery ke 15 minutes
                baad aane wali complaints ya sirf personal taste preference par refund apply nahi
                hoga.
              </Typography>
            </Box>

            {/* Section 4: Delivery Partner Conduct & Complaint */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <UserCheck size={19} color={POLICY_THEME.primary} />
                <Typography variant="h6" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
                  4. Delivery Partner Behaviour &amp; Strict Action
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted, lineHeight: 1.75 }}>
                • Agar aapko lagta hai ki delivery boy ne aapke saath{' '}
                <strong>galat vyavahar, misbehavior, ya rude tone</strong> ka use kiya hai, toh
                turant Order ID, time, aur details ke saath complaint karein.
                <br />• Aise mamlo mein delivery boy ke khilaaf <strong>poori sakti / strict action</strong>{' '}
                li jayegi (jisme warning, penalty, assignment suspension, ya permanent removal
                shamil ho sakta hai). Hum customers aur delivery partners dono se respectful
                behavior ki umeed rakhte hain.
              </Typography>
            </Box>

            {/* Section 5: Refund Timeline */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Clock size={19} color={POLICY_THEME.primary} />
                <Typography variant="h6" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
                  5. Refund Processing Timeline
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted, lineHeight: 1.75 }}>
                • <strong>UPI / Online Payments:</strong> Approved refunds original payment
                source/UPI account mein <strong>3 to 5 business days</strong> mein reflect hote
                hain (bank ya payment gateway processing ke anusaar).
                <br />• <strong>COD Orders:</strong> COD orders mein advance payment nahi hota,
                isliye approved cases mein replacement item ya COD dues waive-off/adjustment diya
                jata hai.
              </Typography>
            </Box>

            {/* Section 6: Support & Related Rules */}
            <Paper
              elevation={0}
              sx={{
                p: 2.25,
                borderRadius: 3,
                bgcolor: POLICY_THEME.warmSurface,
                border: `1px solid ${POLICY_THEME.border}`,
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <ShieldCheck size={19} color={POLICY_THEME.primary} />
                <Typography variant="subtitle1" fontWeight={800} sx={{ color: POLICY_THEME.ink }}>
                  6. Support &amp; General Late-Night Order Terms
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ color: POLICY_THEME.inkMuted, lineHeight: 1.75 }}>
                • Kisi bhi complaint ya refund request ke liye apna <strong>Order ID</strong>, registered
                mobile number, aur clear photo/video ke saath live chat ya WhatsApp support par
                sampark karein.
                <br />• Late-night delivery (10:30 PM – 3:30 AM) mein heavy rain, curfew/traffic
                restrictions, ya gated society/hostel entry rules ki wajah se gate/main point par
                handover karna pad sakta hai.
                <br />• Abusive language, fake/fraudulent refund claims, ya repeated no-show par
                account/phone number temporary ya permanently block kiya ja sakta hai.
              </Typography>
            </Paper>

            <Stack direction="row" spacing={1} alignItems="center" sx={{ pt: 0.5 }}>
              <AlertTriangle size={15} color={POLICY_THEME.accent} />
              <Typography variant="caption" sx={{ color: POLICY_THEME.inkMuted }}>
                Order place karke aap upar diye gaye Cancellation, COD, Refund aur Delivery rules se
                sehmat maane jaate hain.
              </Typography>
            </Stack>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}