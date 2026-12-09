import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  Typography,
  Button,
  Stack,
} from '@mui/material';
import { Schedule, AccessTime } from '@mui/icons-material';
import {
  ORDER_SOURCES,
  ORDER_STATUSES,
  isOrderCod,
  isOrderPaymentVerified,
  isOrderAcceptedOrBeyond,
  hasKitchenStartedPrep,
  hasFoodPrepared,
  isOrderDeliveryRejected,
  getOrderAssignedRiderName,
  getLastRejectionLog,
} from './adminConstants';

function getOrderScheduleTimestamp(ord) {
  const raw = ord?.scheduledFor || ord?.scheduledAt || ord?.deliverySlot || null;
  if (!raw) return null;
  const ts = new Date(raw).getTime();
  return Number.isNaN(ts) ? null : ts;
}

function isOrderScheduled(ord) {
  return Boolean(ord?.isScheduled || getOrderScheduleTimestamp(ord));
}

function formatScheduledSlot(ts) {
  if (!ts) return 'Slot pending';
  const d = new Date(ts);
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000);

  const dayLabel =
    d.toDateString() === now.toDateString()
      ? 'Aaj'
      : d.toDateString() === tomorrow.toDateString()
      ? 'Kal'
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

  const timeLabel = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return `${dayLabel}, ${timeLabel}`;
}

function getScheduleUrgencyInfo(ts, nowMs, isTerminal) {
  if (!ts || isTerminal) return null;
  const diffMins = Math.round((ts - nowMs) / 60000);

  if (diffMins < 0) {
    const lateMins = Math.abs(diffMins);
    const lateText =
      lateMins >= 60
        ? `${Math.floor(lateMins / 60)}h ${lateMins % 60}m late`
        : `${lateMins}m late`;
    return {
      color: 'error',
      label: `Time Nikal Gaya (${lateText})`,
    };
  }

  if (diffMins <= 45) {
    return {
      color: 'warning',
      label: diffMins <= 5 ? 'Abhi Ready Karein!' : `${diffMins}m me dena hai`,
    };
  }

  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return {
    color: 'info',
    label: hrs > 0 ? `${hrs}h ${mins}m baad dena hai` : `${mins}m baad dena hai`,
  };
}

export default function LiveOrdersTab({
  orderSourceFilter,
  setOrderSourceFilter,
  orderStatusFilter,
  setOrderStatusFilter,
  orderSearch,
  setOrderSearch,
  orderPage,
  setOrderPage,
  totalOrderPages,
  paginatedOrders = [],
  filteredOrders = [],
  setSelectedOrder,
  handleVerifyOrderPayment,
  handleOrderStatusChange,
  setRejectModal,
  openDeliveryAssignModal,
  handleRefundOrder,
}) {
  const [scheduledOnly, setScheduledOnly] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Har 30 sec me countdown refresh taaki "kitni der me dena hai" accurate rahe
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const allScheduledOrders = useMemo(() => {
    const base = filteredOrders.length > 0 ? filteredOrders : paginatedOrders;
    return base
      .filter(isOrderScheduled)
      .sort((a, b) => (getOrderScheduleTimestamp(a) || 0) - (getOrderScheduleTimestamp(b) || 0));
  }, [filteredOrders, paginatedOrders]);

  const activeScheduledCount = useMemo(
    () =>
      allScheduledOrders.filter(
        (o) => !['Delivered', 'Cancelled', 'Rejected', 'Refunded'].includes(o.status)
      ).length,
    [allScheduledOrders]
  );

  const displayedOrders = scheduledOnly ? allScheduledOrders : paginatedOrders;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper
        className="ck-card"
        sx={{
          p: 2,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1.5,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <FormControl size="small" sx={{ minWidth: 165 }}>
            <InputLabel>Source</InputLabel>
            <Select
              label="Source"
              value={orderSourceFilter}
              onChange={(e) => {
                setOrderSourceFilter(e.target.value);
                setOrderPage(1);
              }}
            >
              <MenuItem value="All">All Sources</MenuItem>
              {ORDER_SOURCES.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 165 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={orderStatusFilter}
              onChange={(e) => {
                setOrderStatusFilter(e.target.value);
                setOrderPage(1);
              }}
            >
              <MenuItem value="All">All Statuses</MenuItem>
              {ORDER_STATUSES.map((st) => (
                <MenuItem key={st} value={st}>
                  {st}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Chip
            clickable
            icon={<Schedule fontSize="small" />}
            label={`Scheduled Only (${activeScheduledCount})`}
            color={scheduledOnly ? 'warning' : 'default'}
            variant={scheduledOnly ? 'filled' : 'outlined'}
            onClick={() => setScheduledOnly((prev) => !prev)}
            sx={{ fontWeight: 700, height: 36 }}
          />
        </Box>

        <TextField
          size="small"
          placeholder="Search Order ID, Customer, Phone..."
          value={orderSearch}
          onChange={(e) => {
            setOrderSearch(e.target.value);
            setOrderPage(1);
          }}
          sx={{ minWidth: 250 }}
        />
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Order ID &amp; Schedule</TableCell>
              <TableCell>Source</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Items</TableCell>
              <TableCell>Amount &amp; Payment Check</TableCell>
              <TableCell>Kitchen &amp; Rider Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {displayedOrders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                  {scheduledOnly
                    ? 'Koi scheduled order nahi hai.'
                    : 'No orders match the active filter.'}
                </TableCell>
              </TableRow>
            ) : (
              displayedOrders.map((ord) => {
                const isCod = isOrderCod(ord);
                const isPaymentVerified = isOrderPaymentVerified(ord);
                const accepted = isOrderAcceptedOrBeyond(ord);
                const prepStarted = hasKitchenStartedPrep(ord);
                const foodPrepared = hasFoodPrepared(ord);
                const tipVal = Number(ord.tipAmount ?? ord.delivery?.tipAmount ?? 0) || 0;
                const riderRejected = isOrderDeliveryRejected(ord);
                const riderName = getOrderAssignedRiderName(ord);
                const lastRejectLog = getLastRejectionLog(ord);
                const isNew = ['new', 'pending', 'placed'].includes(
                  String(ord.status || '').trim().toLowerCase()
                );
                const isTerminal = ['Delivered', 'Cancelled', 'Rejected', 'Refunded'].includes(
                  ord.status
                );
                const canAssignRider = isPaymentVerified && accepted && !isTerminal;

                const isScheduled = isOrderScheduled(ord);
                const scheduledTs = getOrderScheduleTimestamp(ord);
                const scheduledLabel = formatScheduledSlot(scheduledTs);
                const urgencyInfo = isScheduled
                  ? getScheduleUrgencyInfo(scheduledTs, nowMs, isTerminal)
                  : null;

                const kitchenBadgeLabel = isNew
                  ? 'Kitchen: Waiting Accept'
                  : foodPrepared
                  ? 'Kitchen: Food Prepared'
                  : prepStarted
                  ? 'Kitchen: Preparing'
                  : 'Kitchen: Accepted';

                const riderBadgeLabel = riderRejected
                  ? `Rider Rejected${lastRejectLog?.partnerName ? `: ${lastRejectLog.partnerName}` : ''}`
                  : ord.deliveryStage
                  ? `Rider: ${ord.deliveryStage}${riderName ? ` (${riderName})` : ''}`
                  : riderName
                  ? `Rider: ${riderName}`
                  : 'Rider: Not Assigned';

                return (
                  <TableRow
                    key={ord._id}
                    hover
                    sx={
                      isScheduled && !isTerminal
                        ? { bgcolor: 'rgba(245, 158, 11, 0.06)' }
                        : undefined
                    }
                  >
                    <TableCell sx={{ fontWeight: 700 }}>
                      <Typography variant="body2" fontWeight={800}>
                        {ord.orderNumber}
                      </Typography>
                      {isScheduled && (
                        <Stack spacing={0.4} alignItems="flex-start" sx={{ mt: 0.5 }}>
                          <Chip
                            size="small"
                            icon={<Schedule sx={{ fontSize: '14px !important' }} />}
                            label="SCHEDULED"
                            color="warning"
                            sx={{ height: 20, fontSize: '0.66rem', fontWeight: 800 }}
                          />
                          <Typography
                            variant="caption"
                            sx={{ color: '#92400E', fontWeight: 700, display: 'block' }}
                          >
                            Kab dena hai: {scheduledLabel}
                          </Typography>
                        </Stack>
                      )}
                    </TableCell>

                    <TableCell>
                      <Chip size="small" label={ord.source} variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {ord.customerSnapshot?.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {ord.customerSnapshot?.phone}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {(ord.items || []).map((i, idx) => (
                        <Typography key={idx} variant="caption" display="block">
                          {i.qty}× {i.name} {i.variant ? `(${i.variant})` : ''}
                        </Typography>
                      ))}
                      {ord.cookingInstructions && (
                        <Typography variant="caption" color="warning.main" display="block">
                          Note: {ord.cookingInstructions}
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        ₹{ord.totalAmount}
                        {tipVal > 0 && (
                          <Typography
                            component="span"
                            variant="caption"
                            color="warning.dark"
                            fontWeight={700}
                            sx={{ ml: 0.75 }}
                          >
                            (Tip ₹{tipVal})
                          </Typography>
                        )}
                      </Typography>

                      <Box
                        sx={{
                          mt: 0.4,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.5,
                          flexWrap: 'wrap',
                        }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {ord.paymentMethod} •
                        </Typography>
                        <Chip
                          size="small"
                          label={
                            isCod
                              ? ord.paymentStatus === 'Paid (COD Collected)'
                                ? 'COD Collected'
                                : 'COD'
                              : isPaymentVerified
                              ? 'Payment Verified'
                              : ord.paymentStatus || 'Verify Payment First'
                          }
                          color={
                            isPaymentVerified &&
                            (!isCod || ord.paymentStatus === 'Paid (COD Collected)')
                              ? 'success'
                              : isCod
                              ? 'warning'
                              : 'error'
                          }
                          sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                        />
                      </Box>

                      {(ord.paymentMeta?.paymentRef || ord.paymentMeta?.customerUpiId) && (
                        <Typography
                          variant="caption"
                          color="primary.main"
                          display="block"
                          sx={{ mt: 0.35, fontWeight: 600 }}
                        >
                          {ord.paymentMeta?.paymentRef ? `UTR: ${ord.paymentMeta.paymentRef}` : ''}
                          {ord.paymentMeta?.paymentRef && ord.paymentMeta?.customerUpiId
                            ? ' • '
                            : ''}
                          {ord.paymentMeta?.customerUpiId
                            ? `UPI: ${ord.paymentMeta.customerUpiId}`
                            : ''}
                        </Typography>
                      )}

                      {ord.refundStatus && ord.refundStatus !== 'None' && (
                        <Typography variant="caption" color="error.main" display="block">
                          Refund: {ord.refundStatus}
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell>
                      <Stack spacing={0.5} alignItems="flex-start">
                        <Chip
                          size="small"
                          label={ord.status}
                          color={
                            ord.status === 'Delivered'
                              ? 'success'
                              : ['Cancelled', 'Rejected', 'Refunded'].includes(ord.status)
                              ? 'error'
                              : 'warning'
                          }
                        />

                        {isScheduled && (
                          <Chip
                            size="small"
                            icon={<AccessTime sx={{ fontSize: '14px !important' }} />}
                            label={
                              urgencyInfo
                                ? `${scheduledLabel} • ${urgencyInfo.label}`
                                : `Scheduled: ${scheduledLabel}`
                            }
                            color={urgencyInfo?.color || 'warning'}
                            variant={urgencyInfo?.color === 'error' ? 'filled' : 'outlined'}
                            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 800 }}
                          />
                        )}

                        {isScheduled && isNew && (
                          <Typography
                            variant="caption"
                            sx={{ color: '#B45309', fontWeight: 700, fontSize: '0.68rem' }}
                          >
                            Scheduled time se pehle Accept karein (nahi toh auto-cancel).
                          </Typography>
                        )}

                        {!['Cancelled', 'Rejected', 'Refunded'].includes(ord.status) && (
                          <>
                            <Chip
                              size="small"
                              variant="outlined"
                              label={kitchenBadgeLabel}
                              color={
                                foodPrepared ? 'success' : prepStarted ? 'warning' : 'default'
                              }
                              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                            />
                            <Chip
                              size="small"
                              variant={riderRejected ? 'filled' : 'outlined'}
                              label={riderBadgeLabel}
                              color={
                                riderRejected
                                  ? 'error'
                                  : ord.deliveryStage === 'Delivered'
                                  ? 'success'
                                  : riderName
                                  ? 'primary'
                                  : 'default'
                              }
                              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                            />
                          </>
                        )}
                        {ord.cancellationReason && (
                          <Typography variant="caption" color="error.main" display="block">
                            Reason: {ord.cancellationReason}
                          </Typography>
                        )}
                      </Stack>
                    </TableCell>

                    <TableCell align="right">
                      <Box
                        sx={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          gap: 0.75,
                          flexWrap: 'wrap',
                        }}
                      >
                        <Button size="small" variant="outlined" onClick={() => setSelectedOrder(ord)}>
                          Details
                        </Button>

                        {/* Step 1: Verify UPI/Online Payment BEFORE Accept or any next step */}
                        {!isCod && !isPaymentVerified && !isTerminal && (
                          <Button
                            size="small"
                            variant="contained"
                            color="info"
                            onClick={() => handleVerifyOrderPayment(ord)}
                            sx={{ fontWeight: 700 }}
                          >
                            Verify Payment
                          </Button>
                        )}

                        {/* Step 2: Accept (locked until payment verified) or Reject */}
                        {isNew && (
                          <>
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              disabled={!isPaymentVerified}
                              title={
                                !isPaymentVerified
                                  ? 'Pehle UPI payment verify karein tabhi Accept hoga'
                                  : 'Accept Order'
                              }
                              onClick={() => handleOrderStatusChange(ord._id, 'Accepted')}
                            >
                              Accept
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              onClick={() =>
                                setRejectModal({
                                  open: true,
                                  order: ord,
                                  reason: !isPaymentVerified
                                    ? 'Payment not received / could not be verified.'
                                    : '',
                                })
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}

                        {/* Step 3: Kitchen Prep (only after payment verified + accepted) */}
                        {isPaymentVerified && accepted && !prepStarted && !isTerminal && (
                          <Button
                            size="small"
                            variant="contained"
                            color="secondary"
                            onClick={() =>
                              handleOrderStatusChange(ord._id, 'Preparing', {
                                note: 'Kitchen started preparing food',
                              })
                            }
                          >
                            Start Prep
                          </Button>
                        )}

                        {/* Step 4: Food Prepared (available even if rider arrived early) */}
                        {isPaymentVerified &&
                          accepted &&
                          prepStarted &&
                          !foodPrepared &&
                          !isTerminal && (
                            <Button
                              size="small"
                              variant="contained"
                              color="primary"
                              onClick={() =>
                                handleOrderStatusChange(ord._id, 'Ready for Pickup', {
                                  note: 'Food Prepared by Kitchen',
                                })
                              }
                            >
                              Food Prepared
                            </Button>
                          )}

                        {/* Step 5: Assign Online Rider (only after payment verified + accepted) */}
                        {canAssignRider && (
                          <Button
                            size="small"
                            variant={riderRejected ? 'contained' : 'outlined'}
                            color={riderRejected ? 'error' : 'primary'}
                            onClick={() =>
                              openDeliveryAssignModal(
                                ord,
                                riderRejected
                                  ? `Previous rider (${
                                      lastRejectLog?.partnerName || riderName || 'Rider'
                                    }) ne order reject kiya${
                                      lastRejectLog?.note ? `: ${lastRejectLog.note}` : ''
                                    }. Dusra ONLINE partner chunein.`
                                  : ''
                              )
                            }
                          >
                            {riderRejected
                              ? 'Assign Another Rider'
                              : riderName
                              ? 'Change Rider'
                              : 'Assign Rider'}
                          </Button>
                        )}

                        {/* Step 6: Admin Dispatch / Mark Delivered fallback */}
                        {isPaymentVerified &&
                          foodPrepared &&
                          !['Out for Delivery', 'Rider at Doorstep', 'Delivered'].includes(
                            ord.status
                          ) &&
                          !isTerminal && (
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => handleOrderStatusChange(ord._id, 'Out for Delivery')}
                            >
                              Dispatch
                            </Button>
                          )}

                        {isPaymentVerified &&
                          ['Out for Delivery', 'Rider at Doorstep'].includes(ord.status) && (
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              onClick={() => handleOrderStatusChange(ord._id, 'Delivered')}
                            >
                              Mark Delivered
                            </Button>
                          )}

                        {['Cancelled', 'Rejected'].includes(ord.status) &&
                          ord.refundStatus !== 'Processed' &&
                          isPaymentVerified &&
                          !isCod && (
                            <Button
                              size="small"
                              color="warning"
                              onClick={() => handleRefundOrder(ord)}
                            >
                              Refund
                            </Button>
                          )}
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {!scheduledOnly && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary">
            Showing {paginatedOrders.length} of {filteredOrders.length} orders (Page {orderPage} of{' '}
            {totalOrderPages})
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" disabled={orderPage <= 1} onClick={() => setOrderPage((p) => p - 1)}>
              Prev
            </Button>
            <Button
              size="small"
              disabled={orderPage >= totalOrderPages}
              onClick={() => setOrderPage((p) => p + 1)}
            >
              Next
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}