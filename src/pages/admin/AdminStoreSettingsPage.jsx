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
} from '@mui/material';
import { erpApi as namedErpApi, socket } from '../../services/api';

function normalizeForm(incoming, prev) {
  if (!incoming) return prev;
  const resolvedOpen =
    incoming.isKitchenOpen !== undefined
      ? Boolean(incoming.isKitchenOpen)
      : incoming.isOpen !== undefined
      ? Boolean(incoming.isOpen)
      : prev.isKitchenOpen;

  return {
    ...prev,
    storeName: incoming.storeName || incoming.businessName || prev.storeName || 'Indori Tea Night',
    openingTime: incoming.openingTime || prev.openingTime || '22:30',
    closingTime: incoming.closingTime || prev.closingTime || '03:30',
    defaultEtaMins: Math.min(
      180,
      Math.max(5, Number(incoming.defaultEtaMins ?? prev.defaultEtaMins) || 30)
    ),
    isKitchenOpen: resolvedOpen,
    closedMessage:
      incoming.closedMessage !== undefined
        ? String(incoming.closedMessage ?? '')
        : prev.closedMessage,
  };
}

export default function AdminStoreSettingsPage({
  erpApi,
  onSaved,
  fetchAllData,
}) {
  const apiClient = erpApi || namedErpApi;

  const [form, setForm] = useState({
    storeName: 'Indori Tea Night',
    openingTime: '22:30',
    closingTime: '03:30',
    defaultEtaMins: 30,
    isKitchenOpen: true,
    closedMessage: 'Kitchen is currently closed. You can schedule an order.',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;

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
    if (!socket?.on) return;
    const onSettingsUpdated = (updatedSettings) => {
      if (updatedSettings) {
        setForm((prev) => normalizeForm(updatedSettings, prev));
      }
    };
    socket.on('store:settings_updated', onSettingsUpdated);
    socket.on('store:updated', onSettingsUpdated);
    return () => {
      socket.off('store:settings_updated', onSettingsUpdated);
      socket.off('store:updated', onSettingsUpdated);
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!apiClient?.updateStoreSettings) {
      setFeedback({ type: 'error', message: 'erpApi.updateStoreSettings is not configured.' });
      return;
    }

    const cleanName = String(form.storeName || '').trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Store / Kitchen Name cannot be empty.' });
      return;
    }

    try {
      setSaving(true);
      setFeedback({ type: '', message: '' });

      const cleanEta = Math.min(180, Math.max(5, Number(form.defaultEtaMins) || 30));
      const payload = {
        storeName: cleanName,
        businessName: cleanName,
        openingTime: form.openingTime || '22:30',
        closingTime: form.closingTime || '03:30',
        defaultEtaMins: cleanEta,
        isKitchenOpen: Boolean(form.isKitchenOpen),
        isOpen: Boolean(form.isKitchenOpen),
        closedMessage: String(form.closedMessage || '').trim(),
      };

      const res = await apiClient.updateStoreSettings(payload);
      const updated = res?.settings || res?.data?.settings || payload;
      setForm((prev) => normalizeForm(updated, prev));
      setFeedback({ type: 'success', message: 'Store timings, ETA & kitchen status saved.' });

      if (typeof onSaved === 'function') {
        await onSaved(updated);
      }
      if (typeof fetchAllData === 'function') {
        await fetchAllData(true);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to save store settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Paper
        sx={{
          p: 3,
          borderRadius: 3,
          maxWidth: 640,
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
    <Paper sx={{ p: 3, borderRadius: 3, maxWidth: 640 }}>
      <Typography variant="h6" fontWeight={800} gutterBottom>
        Kitchen Timings, ETA &amp; Live Status
      </Typography>

      {feedback.message && (
        <Alert
          severity={feedback.type || 'info'}
          onClose={() => setFeedback({ type: '', message: '' })}
          sx={{ mb: 2, borderRadius: 2 }}
        >
          {feedback.message}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSave}>
        <Stack spacing={2}>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(form.isKitchenOpen)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isKitchenOpen: e.target.checked }))
                }
              />
            }
            label={
              form.isKitchenOpen
                ? 'Kitchen is OPEN (Accepting Orders)'
                : 'Kitchen is CLOSED (Scheduling Only)'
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
              onChange={(e) => setForm((prev) => ({ ...prev, openingTime: e.target.value }))}
            />
            <TextField
              label="Closing Time"
              type="time"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={form.closingTime}
              onChange={(e) => setForm((prev) => ({ ...prev, closingTime: e.target.value }))}
            />
          </Stack>

          <TextField
            label="Default Delivery ETA (Minutes)"
            type="number"
            inputProps={{ min: 5, max: 180 }}
            fullWidth
            value={form.defaultEtaMins}
            onChange={(e) => setForm((prev) => ({ ...prev, defaultEtaMins: e.target.value }))}
          />

          <TextField
            label="Closed Banner Message"
            fullWidth
            multiline
            rows={2}
            value={form.closedMessage}
            onChange={(e) => setForm((prev) => ({ ...prev, closedMessage: e.target.value }))}
          />

          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </Stack>
      </Box>
    </Paper>
  );
}