import React, { useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Stack,
  Typography,
  FormControlLabel,
  Switch,
  Chip,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Alert,
  CircularProgress,
  TextField,
  IconButton,
} from '@mui/material';
import { Add, Delete } from '@mui/icons-material';
import {
  getPartnerOnlineState,
  isOrderDeliveryRejected,
  getOrderAssignedRiderName,
  getOrderAssignedRiderPhone,
  getLastRejectionLog,
} from './adminConstants';
import { deliverySystemApi } from './deliverySystemApi';

export default function DeliveryManagementTab({
  orders,
  deliveryPartners,
  onlineDeliveryPartners,
  deliveryNotices,
  autoReassignOnReject,
  setAutoReassignOnReject,
  openDeliveryAssignModal,
  onRefreshPartners,
  showToast,
}) {
  const [partnerFilter, setPartnerFilter] = useState('ALL'); // ALL | ONLINE | OFFLINE
  const [historyModal, setHistoryModal] = useState({
    open: false,
    loading: false,
    partner: null,
    activeOrders: [],
    historyOrders: [],
  });
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    message: '',
    badge: 'Incentive',
    bonusAmount: '',
  });
  const [submittingNotice, setSubmittingNotice] = useState(false);

  const filteredPartners = useMemo(() => {
    if (partnerFilter === 'ONLINE') {
      return (deliveryPartners || []).filter((p) => getPartnerOnlineState(p).isOnline);
    }
    if (partnerFilter === 'OFFLINE') {
      return (deliveryPartners || []).filter((p) => !getPartnerOnlineState(p).isOnline);
    }
    return deliveryPartners || [];
  }, [deliveryPartners, partnerFilter]);

  const handleOpenHistory = async (partner) => {
    const pid = partner._id || partner.id;
    setHistoryModal({
      open: true,
      loading: true,
      partner,
      activeOrders: [],
      historyOrders: [],
    });

    try {
      const res = await deliverySystemApi.getPartnerDashboard(pid);
      setHistoryModal({
        open: true,
        loading: false,
        partner: res?.partner || partner,
        activeOrders: res?.activeOrders || [],
        historyOrders: res?.historyOrders || [],
      });
    } catch (err) {
      const matchingOrders = (orders || []).filter((o) => {
        const logsMatch = (o.deliveryLogs || []).some(
          (l) => String(l.partnerId) === String(pid)
        );
        return (
          String(o.assignedPartnerId) === String(pid) ||
          String(o.rider?.partnerId) === String(pid) ||
          logsMatch
        );
      });
      setHistoryModal({
        open: true,
        loading: false,
        partner,
        activeOrders: matchingOrders.filter((o) => o.deliveryStage !== 'Delivered'),
        historyOrders: matchingOrders,
      });
      showToast?.('warning', err?.message || 'Loaded cached order history.');
    }
  };

  const handleTogglePartnerOnline = async (partner) => {
    try {
      const pid = partner._id || partner.id;
      await deliverySystemApi.togglePartnerStatus(pid, !partner.isOnline);
      showToast?.(
        'success',
        `${partner.name} ab ${!partner.isOnline ? 'ONLINE' : 'OFFLINE'} ho gaya.`
      );
      onRefreshPartners?.();
    } catch (err) {
      showToast?.('error', err?.message || 'Status update failed.');
    }
  };

  const handleCreateNotice = async (e) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.message.trim()) return;
    setSubmittingNotice(true);
    try {
      await deliverySystemApi.createNotice({
        title: noticeForm.title.trim(),
        message: noticeForm.message.trim(),
        badge: noticeForm.badge.trim() || 'Incentive',
        bonusAmount: Number(noticeForm.bonusAmount) || 0,
      });
      setNoticeForm({ title: '', message: '', badge: 'Incentive', bonusAmount: '' });
      showToast?.('success', 'Delivery notice published.');
      onRefreshPartners?.();
    } catch (err) {
      showToast?.('error', err?.message || 'Failed to publish notice.');
    } finally {
      setSubmittingNotice(false);
    }
  };

  const handleDeleteNotice = async (id) => {
    try {
      await deliverySystemApi.deleteNotice(id);
      showToast?.('success', 'Notice deleted.');
      onRefreshPartners?.();
    } catch (err) {
      showToast?.('error', err?.message || 'Delete failed.');
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Registered Delivery Partners Directory */}
      <Paper className="ck-card" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          gap={1.5}
        >
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>
              Registered Delivery Partners ({deliveryPartners.length}) • Online:{' '}
              {onlineDeliveryPartners.length}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              DeliveryPartnerSystem mein registered sabhi riders, unka live Online/Offline status, aur poori history yahan dikhti hai.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <FormControlLabel
              control={
                <Switch
                  checked={autoReassignOnReject}
                  onChange={(e) => setAutoReassignOnReject(e.target.checked)}
                />
              }
              label="Auto-Assign Next Rider on Reject"
            />
            {onRefreshPartners && (
              <Button size="small" variant="outlined" onClick={onRefreshPartners}>
                Refresh Riders
              </Button>
            )}
          </Stack>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap">
          <Chip
            clickable
            label={`All Registered (${deliveryPartners.length})`}
            color={partnerFilter === 'ALL' ? 'primary' : 'default'}
            onClick={() => setPartnerFilter('ALL')}
            sx={{ fontWeight: 700 }}
          />
          <Chip
            clickable
            label={`Online (${onlineDeliveryPartners.length})`}
            color={partnerFilter === 'ONLINE' ? 'success' : 'default'}
            onClick={() => setPartnerFilter('ONLINE')}
            sx={{ fontWeight: 700 }}
          />
          <Chip
            clickable
            label={`Offline (${deliveryPartners.length - onlineDeliveryPartners.length})`}
            color={partnerFilter === 'OFFLINE' ? 'warning' : 'default'}
            onClick={() => setPartnerFilter('OFFLINE')}
            sx={{ fontWeight: 700 }}
          />
        </Stack>

        {filteredPartners.length === 0 ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Koi registered delivery partner nahi mila. Delivery Partner page par registration hone ke baad wo yahan automatically dikhenge.
          </Alert>
        ) : (
          <TableContainer sx={{ mt: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Partner Name &amp; Address</TableCell>
                  <TableCell>Phone &amp; Emergency</TableCell>
                  <TableCell>Vehicle &amp; UPI</TableCell>
                  <TableCell>Live Online Status</TableCell>
                  <TableCell>Delivered / Earnings</TableCell>
                  <TableCell>Last Active</TableCell>
                  <TableCell align="right">History</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredPartners.map((partner) => {
                  const st = getPartnerOnlineState(partner);
                  return (
                    <TableRow key={partner._id || partner.id || partner.phone} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={800}>
                          {partner.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {partner.area || 'Indore'} • {partner.address || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {partner.phone}
                        </Typography>
                        {partner.alternatePhone && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            Alt: {partner.alternatePhone}
                          </Typography>
                        )}
                        {partner.emergencyContactPhone && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            SOS: {partner.emergencyContactName || ''} ({partner.emergencyContactPhone})
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {partner.vehicleType || 'Bike'}{' '}
                          {partner.vehicleNumber ? `• ${partner.vehicleNumber}` : ''}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          UPI: {partner.upiId || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <Chip
                            size="small"
                            label={st.label}
                            color={st.isOnline ? 'success' : 'default'}
                            sx={{ fontWeight: 700 }}
                          />
                          <Switch
                            size="small"
                            checked={st.isOnline}
                            onChange={() => handleTogglePartnerOnline(partner)}
                          />
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}>
                          {partner.totalDeliveredCount || 0} Delivered
                        </Typography>
                        <Typography variant="caption" color="success.main" fontWeight={700}>
                          ₹{Number(partner.totalEarnings || 0).toLocaleString('en-IN')} Earned
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {partner.lastActiveAt
                            ? new Date(partner.lastActiveAt).toLocaleString()
                            : '—'}
                        </Typography>
                        {partner.currentOrderId && (
                          <Chip
                            size="small"
                            color="warning"
                            label="On Active Delivery"
                            sx={{ mt: 0.4, display: 'flex', width: 'fit-content' }}
                          />
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => handleOpenHistory(partner)}
                        >
                          Full History
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Orders Delivery Table */}
      <TableContainer component={Paper} className="ck-card">
        <Box sx={{ p: 2, pb: 1 }}>
          <Typography variant="subtitle1" fontWeight={800}>
            Order Delivery Assignments
          </Typography>
        </Box>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Order</TableCell>
              <TableCell>Assigned Rider</TableCell>
              <TableCell>Delivery Stage</TableCell>
              <TableCell>Payout / Charge</TableCell>
              <TableCell>Order Status</TableCell>
              <TableCell align="right">Assign</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders
              .filter((o) => !['Rejected', 'Cancelled'].includes(o.status))
              .map((o) => {
                const riderRejected = isOrderDeliveryRejected(o);
                const riderName = getOrderAssignedRiderName(o);
                const riderPhone = getOrderAssignedRiderPhone(o);
                const rejectLog = getLastRejectionLog(o);

                return (
                  <TableRow key={o._id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{o.orderNumber}</TableCell>
                    <TableCell>
                      {riderName || 'Unassigned'} {riderPhone ? `(${riderPhone})` : ''}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          riderRejected
                            ? `Rejected${rejectLog?.partnerName ? ` (${rejectLog.partnerName})` : ''}`
                            : o.deliveryStage || (riderName ? 'Assigned' : 'Pending')
                        }
                        color={
                          riderRejected
                            ? 'error'
                            : o.deliveryStage === 'Delivered'
                            ? 'success'
                            : o.deliveryStage
                            ? 'primary'
                            : 'default'
                        }
                      />
                    </TableCell>
                    <TableCell>₹{o.riderPayout ?? o.deliveryFee ?? 0}</TableCell>
                    <TableCell>
                      <Chip size="small" label={o.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant={riderRejected ? 'contained' : 'outlined'}
                        color={riderRejected ? 'error' : 'primary'}
                        onClick={() =>
                          openDeliveryAssignModal(
                            o,
                            riderRejected
                              ? `Previous rider (${
                                  rejectLog?.partnerName || riderName || 'Rider'
                                }) ne order reject kar diya${
                                  rejectLog?.note ? `: ${rejectLog.note}` : ''
                                }. Dusra ONLINE partner assign karein.`
                              : ''
                          )
                        }
                      >
                        {riderRejected ? 'Assign Another' : 'Manage Delivery'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Delivery Partner Noticeboard (Incentives & Offers) */}
      <Paper className="ck-card" sx={{ p: 2 }}>
        <Typography variant="subtitle1" fontWeight={800} gutterBottom>
          Delivery Partner Noticeboard (Offers &amp; Incentives)
        </Typography>
        <Box
          component="form"
          onSubmit={handleCreateNotice}
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}
        >
          <TextField
            size="small"
            required
            label="Title"
            value={noticeForm.title}
            onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
          />
          <TextField
            size="small"
            required
            label="Message"
            sx={{ minWidth: 240, flex: 1 }}
            value={noticeForm.message}
            onChange={(e) => setNoticeForm({ ...noticeForm, message: e.target.value })}
          />
          <TextField
            size="small"
            label="Badge"
            sx={{ width: 120 }}
            value={noticeForm.badge}
            onChange={(e) => setNoticeForm({ ...noticeForm, badge: e.target.value })}
          />
          <TextField
            size="small"
            type="number"
            label="Bonus ₹"
            sx={{ width: 110 }}
            value={noticeForm.bonusAmount}
            onChange={(e) => setNoticeForm({ ...noticeForm, bonusAmount: e.target.value })}
          />
          <Button
            type="submit"
            variant="contained"
            size="small"
            disabled={submittingNotice}
            startIcon={<Add />}
          >
            {submittingNotice ? 'Posting...' : 'Post Notice'}
          </Button>
        </Box>

        {(deliveryNotices || []).length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Abhi koi active notice nahi hai.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {deliveryNotices.map((n) => (
              <Paper
                key={n._id}
                variant="outlined"
                sx={{
                  p: 1.25,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="body2" fontWeight={800}>
                      {n.title}
                    </Typography>
                    <Chip size="small" label={n.badge || 'Incentive'} color="warning" />
                    {Number(n.bonusAmount) > 0 && (
                      <Chip size="small" label={`+₹${n.bonusAmount}`} color="success" />
                    )}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {n.message}
                  </Typography>
                </Box>
                <IconButton size="small" color="error" onClick={() => handleDeleteNotice(n._id)}>
                  <Delete fontSize="small" />
                </IconButton>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      {/* Partner Full History Modal */}
      <Dialog
        open={historyModal.open}
        onClose={() => setHistoryModal((m) => ({ ...m, open: false }))}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          Delivery Partner Full History — {historyModal.partner?.name}
        </DialogTitle>
        <DialogContent dividers>
          {historyModal.loading ? (
            <Box sx={{ py: 5, textAlign: 'center' }}>
              <CircularProgress />
            </Box>
          ) : historyModal.partner ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Stack direction="row" spacing={2} flexWrap="wrap" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2">
                      <strong>Phone:</strong> {historyModal.partner.phone || '—'}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Address:</strong> {historyModal.partner.address || '—'} (
                      {historyModal.partner.area || 'Indore'})
                    </Typography>
                    <Typography variant="body2">
                      <strong>Vehicle:</strong> {historyModal.partner.vehicleType || 'Bike'}{' '}
                      {historyModal.partner.vehicleNumber
                        ? `(${historyModal.partner.vehicleNumber})`
                        : ''}
                    </Typography>
                    <Typography variant="body2">
                      <strong>UPI ID:</strong> {historyModal.partner.upiId || '—'}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="body2">
                      <strong>Status:</strong>{' '}
                      {historyModal.partner.isOnline ? 'ONLINE' : 'OFFLINE'}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Active Orders:</strong> {historyModal.activeOrders.length}
                    </Typography>
                    <Typography variant="body2" color="success.main">
                      <strong>Total Delivered:</strong>{' '}
                      {historyModal.partner.totalDeliveredCount || 0}
                    </Typography>
                    <Typography variant="body2" color="primary.main">
                      <strong>Total Earnings:</strong> ₹
                      {Number(historyModal.partner.totalEarnings || 0).toLocaleString('en-IN')}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>

              <Divider />

              <Typography variant="subtitle2" fontWeight={800}>
                Order &amp; Delivery Logs History ({historyModal.historyOrders.length})
              </Typography>

              {historyModal.historyOrders.length === 0 ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ py: 3, textAlign: 'center' }}
                >
                  Is delivery partner ki abhi tak koi order history nahi mili.
                </Typography>
              ) : (
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Order #</TableCell>
                        <TableCell>Date</TableCell>
                        <TableCell>Customer</TableCell>
                        <TableCell>Order Amt</TableCell>
                        <TableCell>Payout</TableCell>
                        <TableCell>Partner Stages / Logs</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {historyModal.historyOrders.map((ord) => {
                        const pid = String(historyModal.partner._id || historyModal.partner.id);
                        const partnerLogs = (ord.deliveryLogs || []).filter(
                          (l) => String(l.partnerId) === pid
                        );
                        return (
                          <TableRow key={ord._id}>
                            <TableCell sx={{ fontWeight: 700 }}>{ord.orderNumber}</TableCell>
                            <TableCell>
                              {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : '—'}
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">
                                {ord.customerSnapshot?.name || 'Customer'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {ord.customerSnapshot?.phone || ''}
                              </Typography>
                            </TableCell>
                            <TableCell>₹{ord.totalAmount || 0}</TableCell>
                            <TableCell>₹{ord.riderPayout || 30}</TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                label={ord.deliveryStage || ord.status}
                                color={
                                  ord.deliveryStage === 'Delivered'
                                    ? 'success'
                                    : partnerLogs.some((l) => l.stage === 'Rejected')
                                    ? 'error'
                                    : 'warning'
                                }
                                sx={{ mb: 0.5 }}
                              />
                              {partnerLogs.map((l, idx) => (
                                <Typography
                                  key={idx}
                                  variant="caption"
                                  display="block"
                                  color={l.stage === 'Rejected' ? 'error.main' : 'text.secondary'}
                                >
                                  • {l.stage} ({l.timestamp ? new Date(l.timestamp).toLocaleTimeString() : ''})
                                  {l.note ? ` — ${l.note}` : ''}
                                </Typography>
                              ))}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryModal((m) => ({ ...m, open: false }))}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}