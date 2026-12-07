import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Stack,
  TextField,
  MenuItem,
  Button,
  Chip,
  Typography,
  Paper,
  Alert,
} from '@mui/material';
import { Bike, Clock, Send } from 'lucide-react';
import { io } from 'socket.io-client';
import { http } from '../services/api';

export default function AdminOrderAssignBlock({ order, onOrderUpdated }) {
  const [partners, setPartners] = useState([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState(
    order?.assignedPartnerId || order?.rider?.partnerId || ''
  );
  const [riderPayout, setRiderPayout] = useState(order?.riderPayout ?? 30);
  const [assigning, setAssigning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const fetchPartners = useCallback(async () => {
    try {
      const res = await http.get('/delivery-partners');
      if (res?.success) {
        setPartners(res.partners || []);
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    fetchPartners();
  }, [fetchPartners]);

  // Live online/offline & stage updates in Admin
  useEffect(() => {
    const socketUrl =
      import.meta?.env?.VITE_API_URL?.replace(/\/api\/?$/, '') ||
      window.location.origin;
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });

    socket.on('delivery:partners_updated', () => {
      fetchPartners();
    });

    socket.on('delivery:stage_updated', (payload) => {
      if (String(payload?.orderId) === String(order?._id) && payload?.order) {
        onOrderUpdated?.(payload.order);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [fetchPartners, order?._id, onOrderUpdated]);

  const handleAssignPartner = async () => {
    if (!order?._id || !selectedPartnerId) return;
    const chosen = partners.find((p) => String(p._id) === String(selectedPartnerId));
    if (!chosen?.isOnline) {
      setStatusMsg('Yeh delivery partner OFFLINE hai. Sirf ONLINE partner assign karein.');
      return;
    }

    setAssigning(true);
    setStatusMsg('');
    try {
      const res = await http.post('/delivery-partners/assign-order', {
        orderId: order._id,
        partnerId: selectedPartnerId,
        riderPayout: Number(riderPayout) || 30,
      });
      if (res?.success && res.order) {
        onOrderUpdated?.(res.order);
        setStatusMsg(`Assigned to ${chosen.name}`);
      }
    } catch (err) {
      setStatusMsg(err?.response?.data?.message || 'Assign karne mein error aaya.');
    } finally {
      setAssigning(false);
    }
  };

  const logs = Array.isArray(order?.deliveryLogs) ? order.deliveryLogs : [];

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        mt: 1.5,
        borderRadius: 2.5,
        bgcolor: '#FFF7ED',
        border: '1px solid #EAD7C0',
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Bike size={16} color="#9A3412" />
          <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#29150A' }}>
            Delivery Partner Assignment
          </Typography>
        </Stack>
        <Chip
          size="small"
          label={`Stage: ${order?.deliveryStage || 'Unassigned'}`}
          sx={{ fontWeight: 800, bgcolor: '#FEF3C7', color: '#9A3412' }}
        />
      </Stack>

      {statusMsg && (
        <Alert severity="info" sx={{ mb: 1.25, py: 0.25, borderRadius: 2 }}>
          {statusMsg}
        </Alert>
      )}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
        <TextField
          select
          size="small"
          label="Select Online Delivery Partner"
          value={selectedPartnerId}
          onChange={(e) => setSelectedPartnerId(e.target.value)}
          sx={{ flex: 2, bgcolor: '#FFFFFF' }}
        >
          <MenuItem value="">-- Choose Partner --</MenuItem>
          {partners
            .filter((p) => p.isRegistered !== false)
            .map((p) => (
              <MenuItem key={p._id} value={p._id} disabled={!p.isOnline}>
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" width="100%">
                  <Typography variant="body2" fontWeight={p.isOnline ? 700 : 500}>
                    {p.name} ({p.phone})
                  </Typography>
                  <Chip
                    size="small"
                    label={p.isOnline ? 'Online' : '(Offline)'}
                    color={p.isOnline ? 'success' : 'default'}
                    sx={{ height: 20, fontSize: '0.7rem', fontWeight: 800 }}
                  />
                </Stack>
              </MenuItem>
            ))}
        </TextField>

        <TextField
          size="small"
          type="number"
          label="Payout (₹)"
          value={riderPayout}
          onChange={(e) => setRiderPayout(e.target.value)}
          sx={{ width: { xs: '100%', sm: 110 }, bgcolor: '#FFFFFF' }}
        />

        <Button
          variant="contained"
          size="small"
          startIcon={<Send size={14} />}
          disabled={assigning || !selectedPartnerId}
          onClick={handleAssignPartner}
          sx={{
            bgcolor: '#9A3412',
            fontWeight: 800,
            px: 2,
            '&:hover': { bgcolor: '#7C2D12' },
          }}
        >
          {assigning ? 'Assigning...' : 'Assign'}
        </Button>
      </Stack>

      {/* Rider Action History / Timestamps for Admin */}
      {logs.length > 0 && (
        <Box sx={{ mt: 1.5, pt: 1.25, borderTop: '1px dashed #EAD7C0' }}>
          <Typography variant="caption" fontWeight={800} sx={{ color: '#6F4E37', display: 'block', mb: 0.5 }}>
            Rider Activity Log
          </Typography>
          <Stack spacing={0.5}>
            {logs.map((entry, idx) => (
              <Stack key={idx} direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="caption" fontWeight={700} sx={{ color: '#29150A' }}>
                  • {entry.label || entry.stage} {entry.partnerName ? `(${entry.partnerName})` : ''}
                </Typography>
                <Stack direction="row" spacing={0.4} alignItems="center">
                  <Clock size={11} color="#6F4E37" />
                  <Typography variant="caption" sx={{ color: '#6F4E37' }}>
                    {entry.timestamp
                      ? new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </Typography>
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Box>
      )}
    </Paper>
  );
}