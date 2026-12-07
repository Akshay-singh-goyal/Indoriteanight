import React, { useEffect, useRef } from 'react';
import { Paper, Typography, Stack, Chip } from '@mui/material';
import { Clock, Bike } from 'lucide-react';
import { io } from 'socket.io-client';

const STAGE_BADGES = {
  Unassigned: 'Preparing / Awaiting Rider',
  Assigned: 'Delivery Partner Assigned',
  Accepted: 'Rider Accepted Order',
  Rejected: 'Re-assigning Rider',
  ArrivedAtRestaurant: 'Rider Arrived at Kitchen',
  PickedUp: 'Order Picked Up — On The Way',
  ReachedCustomer: 'Rider Reached Your Location',
  Delivered: 'Delivered',
};

export default function CustomerOrderTrackerBox({ order, onOrderLiveUpdate }) {
  const orderId = order?._id ? String(order._id) : '';
  const orderNumber = order?.orderNumber ? String(order.orderNumber) : '';

  const onUpdateRef = useRef(onOrderLiveUpdate);
  const orderMatchRef = useRef({ orderId, orderNumber });

  useEffect(() => {
    onUpdateRef.current = onOrderLiveUpdate;
  }, [onOrderLiveUpdate]);

  useEffect(() => {
    orderMatchRef.current = { orderId, orderNumber };
  }, [orderId, orderNumber]);

  useEffect(() => {
    if (!orderId && !orderNumber) return;

    const rawApiUrl = import.meta?.env?.VITE_API_URL || '';
    const socketUrl = rawApiUrl
      ? rawApiUrl.replace(/\/api\/?$/, '')
      : window.location.origin;

    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    const handleStageEvent = (payload) => {
      const updatedOrder = payload?.order;
      if (!updatedOrder) return;

      const { orderId: currentId, orderNumber: currentNum } = orderMatchRef.current;

      const sameId =
        currentId &&
        (payload?.orderId || updatedOrder?._id) &&
        String(payload?.orderId || updatedOrder?._id) === currentId;

      const payloadOrderNum = payload?.orderNumber || updatedOrder?.orderNumber;
      const sameNum =
        currentNum &&
        payloadOrderNum &&
        String(payloadOrderNum).toLowerCase() === currentNum.toLowerCase();

      if (sameId || sameNum) {
        onUpdateRef.current?.(updatedOrder);
      }
    };

    socket.on('delivery:stage_updated', handleStageEvent);
    socket.on('delivery:order_assigned', handleStageEvent);

    return () => {
      socket.off('delivery:stage_updated', handleStageEvent);
      socket.off('delivery:order_assigned', handleStageEvent);
      socket.disconnect();
    };
  }, [orderId, orderNumber]);

  if (!order) return null;

  const currentStage = order.deliveryStage || 'Unassigned';
  const stageLabel = STAGE_BADGES[currentStage] || order.status || currentStage;
  const logs = Array.isArray(order.deliveryLogs) ? order.deliveryLogs : [];

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        mt: 1.5,
        borderRadius: 2.5,
        bgcolor: '#FFF7ED',
        border: '1px solid #EAD7C0',
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Bike size={17} color="#9A3412" />
          <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#29150A' }}>
            Live Delivery Status
          </Typography>
        </Stack>
        <Chip
          size="small"
          label={stageLabel}
          sx={{
            fontWeight: 800,
            bgcolor: '#FEF3C7',
            color: '#9A3412',
          }}
        />
      </Stack>

      {order.rider?.name && (
        <Typography
          variant="caption"
          sx={{ display: 'block', mt: 0.75, color: '#29150A', fontWeight: 700 }}
        >
          Delivery Partner: {order.rider.name}{' '}
          {order.rider.phone ? `(${order.rider.phone})` : ''}
        </Typography>
      )}

      {logs.length > 0 && (
        <Stack spacing={0.5} sx={{ mt: 1.25, pt: 1, borderTop: '1px dashed #EAD7C0' }}>
          {logs.map((item, index) => (
            <Stack
              key={item?._id || `${item?.stage || 'log'}-${index}`}
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography variant="caption" fontWeight={700} sx={{ color: '#29150A' }}>
                • {item.label || item.stage}
              </Typography>
              <Stack direction="row" spacing={0.4} alignItems="center">
                <Clock size={11} color="#6F4E37" />
                <Typography variant="caption" sx={{ color: '#6F4E37' }}>
                  {item.timestamp
                    ? new Date(item.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : ''}
                </Typography>
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}
    </Paper>
  );
}