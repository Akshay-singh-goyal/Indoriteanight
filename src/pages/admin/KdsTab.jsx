import React from 'react';
import { Box, Paper, Typography, Chip, Alert, Button, Stack } from '@mui/material';
import { WarningAmber } from '@mui/icons-material';
import {
  isOrderCod,
  isOrderPaymentVerified,
  isOrderAcceptedOrBeyond,
  hasFoodPrepared,
  getOrderAssignedRiderName,
  isOrderDeliveryRejected,
} from './adminConstants';

export default function KdsTab({
  kdsData,
  nowTick,
  handleVerifyOrderPayment,
  handleOrderStatusChange,
  openDeliveryAssignModal,
}) {
  const columns = [
    {
      title: '1. New / Accepted Orders',
      items: kdsData?.newOrders || [],
      color: 'primary',
    },
    {
      title: '2. Preparing in Kitchen',
      items: kdsData?.preparing || [],
      color: 'secondary',
    },
    {
      title: '3. Food Prepared / With Rider',
      items: kdsData?.ready || [],
      color: 'success',
    },
  ];

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2.5 }}>
      {columns.map((col) => (
        <Paper
          key={col.title}
          className="ck-card"
          sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              pb: 1,
              borderBottom: '1px solid #e5e7eb',
            }}
          >
            <Typography variant="subtitle1" fontWeight={800}>
              {col.title}
            </Typography>
            <Chip size="small" label={col.items.length} color={col.color} />
          </Box>

          {col.items.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              No kitchen tickets in this column.
            </Typography>
          ) : (
            col.items.map((ticket) => {
              const elapsedMins = Math.max(
                0,
                Math.floor((nowTick - new Date(ticket.createdAt || nowTick).getTime()) / 60000)
              );
              const targetMins = ticket.estimatedPrepMins || 15;
              const foodPrepared = hasFoodPrepared(ticket);
              const isDelayed = elapsedMins > targetMins && !foodPrepared;
              const isCod = isOrderCod(ticket);
              const isPaymentVerified = isOrderPaymentVerified(ticket);
              const accepted = isOrderAcceptedOrBeyond(ticket);
              const riderName = getOrderAssignedRiderName(ticket);
              const riderRejected = isOrderDeliveryRejected(ticket);
              const isNew = ['new', 'pending', 'placed'].includes(
                String(ticket.status || '').trim().toLowerCase()
              );

              return (
                <Paper
                  key={ticket._id}
                  variant="outlined"
                  className={isDelayed ? 'ck-delayed-pulse' : ''}
                  sx={{ p: 2, borderRadius: 2.5 }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      mb: 1,
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight={800}>
                      {ticket.orderNumber} • {ticket.source}
                    </Typography>
                    <Chip
                      size="small"
                      icon={isDelayed ? <WarningAmber fontSize="small" /> : undefined}
                      label={`${elapsedMins}m / ${targetMins}m`}
                      color={isDelayed ? 'error' : 'default'}
                    />
                  </Box>

                  {/* Payment + Kitchen + Rider Live Status Badges */}
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mb: 1, gap: 0.5 }}>
                    <Chip
                      size="small"
                      label={
                        isCod
                          ? 'COD'
                          : isPaymentVerified
                          ? 'Payment Verified'
                          : 'UPI Unverified'
                      }
                      color={isCod ? 'warning' : isPaymentVerified ? 'success' : 'error'}
                      sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={foodPrepared ? 'Food Prepared' : ticket.status}
                      color={foodPrepared ? 'success' : 'default'}
                      sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                    />
                    {riderName && !riderRejected && (
                      <Chip
                        size="small"
                        color="primary"
                        variant="outlined"
                        label={`Rider: ${riderName} (${ticket.deliveryStage || 'Assigned'})`}
                        sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                      />
                    )}
                    {riderRejected && (
                      <Chip
                        size="small"
                        color="error"
                        label="Rider Rejected"
                        sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                      />
                    )}
                  </Stack>

                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    Received:{' '}
                    {ticket.createdAt
                      ? new Date(ticket.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Now'}
                    {ticket.priority === 'High' ? ' • HIGH PRIORITY' : ''}
                  </Typography>

                  {(ticket.items || []).map((item, idx) => (
                    <Box key={idx} sx={{ py: 0.4, borderTop: '1px dashed #e5e7eb' }}>
                      <Typography variant="body2" fontWeight={700}>
                        {item.qty}× {item.name}
                      </Typography>
                      {(item.variant || item.addOns?.length > 0 || item.note) && (
                        <Typography variant="caption" color="text.secondary">
                          {[item.variant, ...(item.addOns || []).map((a) => a.name), item.note]
                            .filter(Boolean)
                            .join(' • ')}
                        </Typography>
                      )}
                    </Box>
                  ))}

                  {ticket.cookingInstructions && (
                    <Alert severity="warning" sx={{ mt: 1, py: 0.25, fontSize: 12 }}>
                      {ticket.cookingInstructions}
                    </Alert>
                  )}

                  {/* Step-by-step Kitchen & Rider Actions */}
                  <Stack spacing={1} sx={{ mt: 1.5 }}>
                    {!isCod && !isPaymentVerified && handleVerifyOrderPayment && (
                      <Button
                        fullWidth
                        size="small"
                        variant="contained"
                        color="info"
                        onClick={() => handleVerifyOrderPayment(ticket)}
                        sx={{ fontWeight: 700 }}
                      >
                        1. Verify UPI Payment First
                      </Button>
                    )}

                    {isNew && (
                      <Button
                        fullWidth
                        size="small"
                        variant="contained"
                        color="success"
                        disabled={!isPaymentVerified}
                        onClick={() => handleOrderStatusChange(ticket._id, 'Accepted')}
                      >
                        {isPaymentVerified ? 'Accept Order' : 'Verify Payment to Accept'}
                      </Button>
                    )}

                    {accepted && ['Accepted', 'Confirmed'].includes(ticket.status) && (
                      <Button
                        fullWidth
                        size="small"
                        variant="contained"
                        color="secondary"
                        disabled={!isPaymentVerified}
                        onClick={() =>
                          handleOrderStatusChange(ticket._id, 'Preparing', {
                            note: 'Kitchen started preparing food',
                          })
                        }
                      >
                        Start Preparing
                      </Button>
                    )}

                    {accepted &&
                      !['Accepted', 'Confirmed'].includes(ticket.status) &&
                      !foodPrepared && (
                        <Button
                          fullWidth
                          size="small"
                          variant="contained"
                          color="primary"
                          disabled={!isPaymentVerified}
                          onClick={() =>
                            handleOrderStatusChange(ticket._id, 'Ready for Pickup', {
                              note: 'Food Prepared by Kitchen',
                            })
                          }
                        >
                          Mark Food Prepared
                        </Button>
                      )}

                    {isPaymentVerified &&
                      accepted &&
                      (!riderName || riderRejected) &&
                      openDeliveryAssignModal && (
                        <Button
                          fullWidth
                          size="small"
                          variant={riderRejected ? 'contained' : 'outlined'}
                          color={riderRejected ? 'error' : 'primary'}
                          onClick={() => openDeliveryAssignModal(ticket)}
                        >
                          {riderRejected ? 'Assign Another Online Rider' : 'Assign Online Rider'}
                        </Button>
                      )}

                    {foodPrepared && ticket.status === 'Ready for Pickup' && (
                      <Button
                        fullWidth
                        size="small"
                        variant="contained"
                        disabled={!isPaymentVerified}
                        onClick={() => handleOrderStatusChange(ticket._id, 'Out for Delivery')}
                      >
                        Dispatch (Out for Delivery)
                      </Button>
                    )}

                    {foodPrepared &&
                      ['Out for Delivery', 'Rider at Doorstep'].includes(ticket.status) && (
                        <Button
                          fullWidth
                          size="small"
                          variant="contained"
                          color="success"
                          disabled={!isPaymentVerified}
                          onClick={() => handleOrderStatusChange(ticket._id, 'Delivered')}
                        >
                          Mark Delivered
                        </Button>
                      )}
                  </Stack>
                </Paper>
              );
            })
          )}
        </Paper>
      ))}
    </Box>
  );
}