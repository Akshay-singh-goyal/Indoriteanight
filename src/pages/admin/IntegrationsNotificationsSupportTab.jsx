import React from 'react';
import { Box, Paper, Typography, Chip, Alert, Button } from '@mui/material';
import { CheckCircleOutline } from '@mui/icons-material';
import AdminSupportChatPanel from '../AdminSupportChatPanel';

export function IntegrationsTab({ integrations, erpApi, showToast, fetchAllData }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
      {integrations.map((integ) => (
        <Paper
          key={integ.key}
          className="ck-card"
          sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1" fontWeight={800}>
              {integ.name}
            </Typography>
            <Chip
              size="small"
              label={integ.connected ? 'Configured / Active' : 'Not Connected'}
              color={integ.connected ? 'success' : 'default'}
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            API Config: {integ.apiConfigured ? 'Keys Present' : 'Awaiting Authorized API Credentials'}{' '}
            • Last Sync:{' '}
            {integ.lastSyncAt ? new Date(integ.lastSyncAt).toLocaleString() : 'Never'}
          </Typography>
          {integ.lastError && (
            <Alert severity="warning" sx={{ py: 0.25, fontSize: 12 }}>
              {integ.lastError}
            </Alert>
          )}
          <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={async () => {
                await erpApi.updateIntegration(integ.key, {
                  apiConfigured: !integ.apiConfigured,
                  connected: !integ.apiConfigured,
                });
                fetchAllData(true);
              }}
            >
              {integ.apiConfigured ? 'Mark Unconfigured' : 'Mark API Configured'}
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={async () => {
                try {
                  await erpApi.syncIntegration(integ.key);
                  showToast('success', `${integ.name} adapter sync ran.`);
                  fetchAllData(true);
                } catch (err) {
                  showToast('warning', err.message);
                  fetchAllData(true);
                }
              }}
            >
              Run Sync
            </Button>
          </Box>
        </Paper>
      ))}
    </Box>
  );
}

export function NotificationsTab({ notifications, unreadNotificationsCount, erpApi, fetchAllData }) {
  return (
    <Paper className="ck-card" sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          System &amp; Kitchen Alerts ({unreadNotificationsCount} unread)
        </Typography>
        <Button
          size="small"
          onClick={async () => {
            await erpApi.markAllNotificationsRead();
            fetchAllData(true);
          }}
        >
          Mark All Read
        </Button>
      </Box>
      {notifications.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No notifications recorded.
        </Typography>
      ) : (
        notifications.map((n) => (
          <Box
            key={n._id}
            sx={{
              py: 1.25,
              borderBottom: '1px solid #f3f4f6',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
              opacity: n.read ? 0.65 : 1,
            }}
          >
            <Box>
              <Typography variant="body2" fontWeight={700}>
                {n.title}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {n.message}
              </Typography>
            </Box>
            {!n.read && (
              <Button
                size="small"
                startIcon={<CheckCircleOutline />}
                onClick={async () => {
                  await erpApi.markNotificationRead(n._id);
                  fetchAllData(true);
                }}
              >
                Read
              </Button>
            )}
          </Box>
        ))
      )}
    </Paper>
  );
}

export function SupportTab({ socket, adminUser, settings, employees }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        width: '100%',
      }}
    >
      <Paper
        elevation={0}
        className="ck-card"
        sx={{
          p: { xs: 1.75, sm: 2.25 },
          borderRadius: 3.5,
          bgcolor: '#FFF7ED',
          border: '1.5px solid #EAD7C0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="h6" fontWeight={800} sx={{ color: '#29150A' }}>
            Customer Support &amp; Live Chat Desk
          </Typography>
          <Typography variant="body2" sx={{ color: '#6F4E37' }}>
            Active tickets dekhein, support agent assign karein, aur real-time mein customer ko reply bhejein.
          </Typography>
        </Box>

        <Chip
          label={
            typeof socket !== 'undefined' && socket?.connected
              ? 'Live Socket Connected'
              : 'Realtime Sync Ready'
          }
          size="small"
          sx={{
            fontWeight: 800,
            bgcolor: typeof socket !== 'undefined' && socket?.connected ? '#DCFCE7' : '#FEF3C7',
            color: typeof socket !== 'undefined' && socket?.connected ? '#166534' : '#92400E',
            border: '1px solid #EAD7C0',
          }}
        />
      </Paper>

      <AdminSupportChatPanel
        socket={typeof socket !== 'undefined' ? socket : undefined}
        adminName={
          (typeof adminUser !== 'undefined' && adminUser?.name) ||
          settings?.businessName ||
          'Tapri Admin'
        }
        agents={Array.isArray(employees) ? employees : []}
      />
    </Box>
  );
}