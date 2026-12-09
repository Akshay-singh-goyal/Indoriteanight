import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  Alert,
  CircularProgress,
  Chip,
  Divider,
} from '@mui/material';
import { Lock, LockOpen, AccessTime, Schedule, Save } from '@mui/icons-material';
import { erpApi as namedErpApi, socket, connectSocket } from '../../services/api';

function formatTime12h(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return hhmm || '';
  let h = Number(m[1]);
  const mins = m[2];
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mins} ${ampm}`;
}

function normalizeForm(incoming, prev) {
  if (!incoming) return prev;
  const resolvedOpen =
    incoming.isOpen !== undefined
      ? Boolean(incoming.isOpen)
      : incoming.isKitchenOpen !== undefined
      ? Boolean(incoming.isKitchenOpen)
      : incoming.isClosed !== undefined
      ? !Boolean(incoming.isClosed)
      : prev.isKitchenOpen;

  const openTime = incoming.openingTime || prev.openingTime || '22:30';
  const closeTime = incoming.closingTime || prev.closingTime || '03:30';

  return {
    ...prev,
    storeName: incoming.storeName || incoming.businessName || prev.storeName || 'Indori Tea Night',
    openingTime: openTime,
    closingTime: closeTime,
    operatingHoursText:
      incoming.operatingHoursText ||
      prev.operatingHoursText ||
      `${formatTime12h(openTime)} - ${formatTime12h(closeTime)}`,
    scheduleLeadMins: Math.min(
      180,
      Math.max(10, Number(incoming.scheduleLeadMins ?? prev.scheduleLeadMins) || 30)
    ),
    defaultEtaMins: Math.min(
      180,
      Math.max(5, Number(incoming.defaultEtaMins ?? prev.defaultEtaMins) || 30)
    ),
    isKitchenOpen: resolvedOpen,
    temporaryPause:
      incoming.temporaryPause !== undefined
        ? Boolean(incoming.temporaryPause)
        : prev.temporaryPause,
    pauseReason:
      incoming.pauseReason !== undefined ? String(incoming.pauseReason ?? '') : prev.pauseReason,
    closedMessage:
      incoming.closedMessage !== undefined
        ? String(incoming.closedMessage ?? '')
        : prev.closedMessage,
  };
}

export default function AdminStoreSettingsPage({ erpApi, onSaved, fetchAllData }) {
  const apiClient = erpApi || namedErpApi;

  const [form, setForm] = useState({
    storeName: 'Indori Tea Night',
    openingTime: '22:30',
    closingTime: '03:30',
    operatingHoursText: '10:30 PM - 03:30 AM',
    scheduleLeadMins: 30,
    defaultEtaMins: 30,
    isKitchenOpen: true,
    temporaryPause: false,
    pauseReason: '',
    closedMessage: 'Kitchen is currently closed. You can schedule an order.',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;
    connectSocket?.();

    if (!apiClient?.getStoreSettings) {
      setLoading(false);
      setFeedback({
        type: 'error',
        message: 'erpApi.getStoreSettings is not configured.',
      });
      return () => {
        active = false;
      };
    }

    setLoading(true);
    apiClient
      .getStoreSettings()
      .then((res) => {
        if (!active) return;
        const incoming = res?.settings || res?.data?.settings || (res?.storeName ? res : null);
        if (incoming) {
          setForm((prev) => normalizeForm(incoming, prev));
        }
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'warning',
            message: err?.message || 'Using default store settings until server responds.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [apiClient]);

  // Keep form synced with real-time socket updates
  useEffect(() => {
    if (!socket?.on) return undefined;
    const onSettingsUpdated = (updatedSettings) => {
      if (updatedSettings) {
        const next = updatedSettings?.settings || updatedSettings;
        setForm((prev) => normalizeForm(next, prev));
      }
    };
    socket.on('store:settings_updated', onSettingsUpdated);
    socket.on('store:updated', onSettingsUpdated);
    return () => {
      socket.off('store:settings_updated', onSettingsUpdated);
      socket.off('store:updated', onSettingsUpdated);
    };
  }, []);

  const persistSettings = async (overrideFields = {}, successMessage) => {
    if (!apiClient?.updateStoreSettings) {
      setFeedback({ type: 'error', message: 'erpApi.updateStoreSettings is not configured.' });
      return false;
    }

    const merged = { ...form, ...overrideFields };
    const cleanName = String(merged.storeName || '').trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Store / Kitchen Name cannot be empty.' });
      return false;
    }

    const cleanOpen = Boolean(merged.isKitchenOpen);
    const cleanPause = Boolean(merged.temporaryPause);
    const cleanEta = Math.min(180, Math.max(5, Number(merged.defaultEtaMins) || 30));
    const cleanLead = Math.min(180, Math.max(10, Number(merged.scheduleLeadMins) || 30));
    const computedHoursText =
      String(merged.operatingHoursText || '').trim() ||
      `${formatTime12h(merged.openingTime)} - ${formatTime12h(merged.closingTime)}`;

    const payload = {
      storeName: cleanName,
      businessName: cleanName,
      openingTime: merged.openingTime || '22:30',
      closingTime: merged.closingTime || '03:30',
      operatingHoursText: computedHoursText,
      scheduleLeadMins: cleanLead,
      defaultEtaMins: cleanEta,
      isKitchenOpen: cleanOpen,
      isOpen: cleanOpen,
      isClosed: !cleanOpen,
      temporaryPause: cleanPause,
      pauseReason: String(merged.pauseReason || '').trim(),
      closedMessage: String(merged.closedMessage || '').trim(),
    };

    const res = await apiClient.updateStoreSettings(payload);
    const updated = res?.settings || res?.data?.settings || payload;
    setForm((prev) => normalizeForm(updated, prev));

    if (successMessage) {
      setFeedback({ type: 'success', message: successMessage });
    }

    if (typeof onSaved === 'function') {
      await onSaved(updated);
    }
    if (typeof fetchAllData === 'function') {
      await fetchAllData(true);
    }
    return true;
  };

  // Instant 1-click Open / Close / Pause handler
  const handleQuickStatusChange = async ({ nextOpen, nextPause = false }) => {
    if (togglingStatus || saving) return;
    try {
      setTogglingStatus(true);
      setFeedback({ type: '', message: '' });

      const msg =
        nextOpen && !nextPause
          ? 'Kitchen OPEN ho gaya — ab customers live order kar sakte hain!'
          : nextPause
          ? 'Kitchen Temporarily PAUSED — customers sirf schedule kar sakte hain.'
          : 'Kitchen CLOSED kar diya gaya — storefront par Closed banner & Schedule dikh raha hai.';

      await persistSettings(
        { isKitchenOpen: nextOpen, temporaryPause: nextPause },
        msg
      );
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to update kitchen status.',
      });
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || togglingStatus) return;
    try {
      setSaving(true);
      setFeedback({ type: '', message: '' });
      await persistSettings({}, 'Store timings, ETA & kitchen status saved.');
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to save store settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const effectiveOpen = Boolean(form.isKitchenOpen && !form.temporaryPause);

  if (loading) {
    return (
      <Paper
        sx={{
          p: 3,
          borderRadius: 3,
          maxWidth: 680,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <CircularProgress size={20} />
        <Typography variant="body2" color="text.secondary">
          Loading kitchen settings...
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 3, borderRadius: 3, maxWidth: 680 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        sx={{ mb: 2 }}
      >
        <Typography variant="h6" fontWeight={800}>
          Kitchen Timings, ETA &amp; Live Status
        </Typography>

        <Chip
          icon={effectiveOpen ? <LockOpen /> : <Lock />}
          label={
            effectiveOpen
              ? 'LIVE: OPEN'
              : form.temporaryPause
              ? 'PAUSED (Schedule Only)'
              : 'CLOSED (Schedule Only)'
          }
          color={effectiveOpen ? 'success' : 'error'}
          sx={{ fontWeight: 800 }}
        />
      </Stack>

      {feedback.message && (
        <Alert
          severity={feedback.type || 'info'}
          onClose={() => setFeedback({ type: '', message: '' })}
          sx={{ mb: 2, borderRadius: 2 }}
        >
          {feedback.message}
        </Alert>
      )}

      {/* 1-CLICK LIVE OPEN / CLOSE / PAUSE CONTROLS */}
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          mb: 2.5,
          borderRadius: 2.5,
          bgcolor: effectiveOpen ? '#F0FDF4' : '#FEF2F2',
          borderColor: effectiveOpen ? '#86EFAC' : '#FCA5A5',
        }}
      >
        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
          Quick Kitchen Open / Close Control (Instant Update)
        </Typography>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <Button
            fullWidth
            variant={effectiveOpen ? 'contained' : 'outlined'}
            color="success"
            disabled={togglingStatus || saving}
            startIcon={<LockOpen />}
            onClick={() => handleQuickStatusChange({ nextOpen: true, nextPause: false })}
            sx={{ fontWeight: 800 }}
          >
            {effectiveOpen ? 'Kitchen is OPEN' : 'Open Kitchen Now'}
          </Button>

          <Button
            fullWidth
            variant={!form.isKitchenOpen ? 'contained' : 'outlined'}
            color="error"
            disabled={togglingStatus || saving}
            startIcon={<Lock />}
            onClick={() => handleQuickStatusChange({ nextOpen: false, nextPause: false })}
            sx={{ fontWeight: 800 }}
          >
            {!form.isKitchenOpen ? 'Kitchen is CLOSED' : 'Close Kitchen'}
          </Button>

          <Button
            fullWidth
            variant={form.temporaryPause ? 'contained' : 'outlined'}
            color="warning"
            disabled={togglingStatus || saving}
            startIcon={<Schedule />}
            onClick={() =>
              handleQuickStatusChange({
                nextOpen: form.isKitchenOpen,
                nextPause: !form.temporaryPause,
              })
            }
            sx={{ fontWeight: 800 }}
          >
            {form.temporaryPause ? 'Resume Pause' : 'Temp Pause'}
          </Button>
        </Stack>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Close ya Pause karne par Customer Website par &quot;Kitchen Closed&quot; banner dikhega aur
          customers apna order aage ke time slot ke liye schedule kar sakenge.
        </Typography>
      </Paper>

      <Box component="form" onSubmit={handleSave}>
        <Stack spacing={2}>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(form.isKitchenOpen)}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isKitchenOpen: e.target.checked,
                    temporaryPause: e.target.checked ? false : prev.temporaryPause,
                  }))
                }
              />
            }
            label={
              form.isKitchenOpen
                ? 'Kitchen Status: OPEN (Accepting Immediate & Scheduled Orders)'
                : 'Kitchen Status: CLOSED (Customers Can Schedule Only)'
            }
          />

          <TextField
            label="Store / Kitchen Name"
            fullWidth
            required
            value={form.storeName}
            onChange={(e) => setForm((prev) => ({ ...prev, storeName: e.target.value }))}
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Opening Time"
              type="time"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={form.openingTime}
              onChange={(e) => {
                const val = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  openingTime: val,
                  operatingHoursText: `${formatTime12h(val)} - ${formatTime12h(prev.closingTime)}`,
                }));
              }}
            />
            <TextField
              label="Closing Time"
              type="time"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={form.closingTime}
              onChange={(e) => {
                const val = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  closingTime: val,
                  operatingHoursText: `${formatTime12h(prev.openingTime)} - ${formatTime12h(val)}`,
                }));
              }}
            />
          </Stack>

          <TextField
            label="Operating Hours Text (Shown on Storefront)"
            fullWidth
            value={form.operatingHoursText}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, operatingHoursText: e.target.value }))
            }
            InputProps={{
              startAdornment: <AccessTime fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Default Delivery ETA (Minutes)"
              type="number"
              inputProps={{ min: 5, max: 180 }}
              fullWidth
              value={form.defaultEtaMins}
              onChange={(e) => setForm((prev) => ({ ...prev, defaultEtaMins: e.target.value }))}
            />
            <TextField
              label="Schedule Lead Time (Minutes)"
              type="number"
              inputProps={{ min: 10, max: 180 }}
              fullWidth
              value={form.scheduleLeadMins}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, scheduleLeadMins: e.target.value }))
              }
            />
          </Stack>

          <TextField
            label="Pause / Close Reason (Optional)"
            fullWidth
            placeholder="e.g. Heavy rain / Stock restock — opening at 11:00 PM"
            value={form.pauseReason}
            onChange={(e) => setForm((prev) => ({ ...prev, pauseReason: e.target.value }))}
          />

          <TextField
            label="Closed Banner Message"
            fullWidth
            multiline
            rows={2}
            value={form.closedMessage}
            onChange={(e) => setForm((prev) => ({ ...prev, closedMessage: e.target.value }))}
          />

          <Divider />

          <Button
            type="submit"
            variant="contained"
            size="large"
            startIcon={<Save />}
            disabled={saving || togglingStatus}
            sx={{ fontWeight: 800 }}
          >
            {saving ? 'Saving...' : 'Save All Settings'}
          </Button>
        </Stack>
      </Box>
    </Paper>
  );
}