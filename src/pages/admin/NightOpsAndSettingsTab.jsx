import React from 'react';
import {
  Box,
  Paper,
  Typography,
  FormControlLabel,
  Switch,
  TextField,
  Button,
  Divider,
} from '@mui/material';

export function NightOpsTab({
  settings,
  setSettings,
  dashboardData,
  employees,
  erpApi,
  showToast,
  fetchAllData,
}) {
  if (!settings) return null;

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.2fr 1fr' }, gap: 2.5 }}>
      <Paper
        component="form"
        className="ck-card"
        sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}
        onSubmit={async (e) => {
          e.preventDefault();
          await erpApi.updateStoreSettings(settings);
          showToast('success', 'Night Operations schedule saved.');
          fetchAllData(true);
        }}
      >
        <Typography variant="h6" fontWeight={700}>
          Night Shift &amp; Auto-Close Controls
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(settings.isOpen)}
                onChange={(e) => setSettings({ ...settings, isOpen: e.target.checked })}
              />
            }
            label="Kitchen Open"
          />
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(settings.temporaryPause)}
                onChange={(e) => setSettings({ ...settings, temporaryPause: e.target.checked })}
              />
            }
            label="Temporary Kitchen Pause"
          />
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(settings.nightOps?.enabled)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    nightOps: { ...(settings.nightOps || {}), enabled: e.target.checked },
                  })
                }
              />
            }
            label="Night Menu Active"
          />
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(settings.nightOps?.autoCloseEnabled)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    nightOps: { ...(settings.nightOps || {}), autoCloseEnabled: e.target.checked },
                  })
                }
              />
            }
            label="Auto-Close at Closing Time"
          />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
          <TextField
            size="small"
            label="Day / Standard Hours"
            value={settings.operatingHoursText || ''}
            onChange={(e) => setSettings({ ...settings, operatingHoursText: e.target.value })}
          />
          <TextField
            size="small"
            label="Rush-Hour Prep Buffer (mins)"
            type="number"
            value={settings.nightOps?.rushHourBufferMins ?? 10}
            onChange={(e) =>
              setSettings({
                ...settings,
                nightOps: {
                  ...(settings.nightOps || {}),
                  rushHourBufferMins: Number(e.target.value),
                },
              })
            }
          />
          <TextField
            size="small"
            label="Night Shift Start (e.g. 20:00)"
            value={settings.nightOps?.startTime || '20:00'}
            onChange={(e) =>
              setSettings({
                ...settings,
                nightOps: { ...(settings.nightOps || {}), startTime: e.target.value },
              })
            }
          />
          <TextField
            size="small"
            label="Night Shift End / Auto-Close (e.g. 05:00)"
            value={settings.nightOps?.endTime || '05:00'}
            onChange={(e) =>
              setSettings({
                ...settings,
                nightOps: { ...(settings.nightOps || {}), endTime: e.target.value },
              })
            }
          />
        </Box>

        <TextField
          size="small"
          label="Night Shift Staff Notes / Roster"
          value={settings.nightOps?.staffNotes || ''}
          onChange={(e) =>
            setSettings({
              ...settings,
              nightOps: { ...(settings.nightOps || {}), staffNotes: e.target.value },
            })
          }
        />

        <Button type="submit" variant="contained" color="primary">
          Save Night Operations Rules
        </Button>
      </Paper>

      <Paper className="ck-card" sx={{ p: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={700} gutterBottom>
          Night-Wise Orders &amp; Sales Summary
        </Typography>
        <Typography variant="h4" fontWeight={800} color="secondary">
          ₹{Number(dashboardData?.nightOpsSummary?.nightRevenue || 0).toLocaleString('en-IN')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Night Orders Count: <strong>{dashboardData?.nightOpsSummary?.nightOrdersCount || 0}</strong>
        </Typography>
        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle2" fontWeight={700} gutterBottom>
          Night Shift Staff
        </Typography>
        {employees.filter((em) => em.shift === 'Night').length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Assign employees to "Night" shift under Staff Management to list them here.
          </Typography>
        ) : (
          employees
            .filter((em) => em.shift === 'Night')
            .map((em) => (
              <Typography key={em._id} variant="body2">
                • {em.name} ({em.role}) — {em.phone}
              </Typography>
            ))
        )}
      </Paper>
    </Box>
  );
}

export function SettingsTab({ settings, setSettings, handleSaveSettings, savingSettings }) {
  if (!settings) return null;

  return (
    <Paper
      component="form"
      className="ck-card"
      sx={{
        p: { xs: 2, sm: 3 },
        maxWidth: 780,
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        borderRadius: 3,
      }}
      onSubmit={handleSaveSettings}
    >
      <Typography variant="h6" fontWeight={800} sx={{ fontSize: { xs: '1.05rem', sm: '1.25rem' } }}>
        Business, Tax, Bank &amp; Security Settings
      </Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <TextField
          size="small"
          label="Business Name"
          value={settings.businessName || ''}
          onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
        />
        <TextField
          size="small"
          label="Contact Phone"
          value={settings.phone || ''}
          onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
        />
        <TextField
          size="small"
          label="FSSAI License No."
          value={settings.fssaiNumber || ''}
          onChange={(e) => setSettings({ ...settings, fssaiNumber: e.target.value })}
        />
        <TextField
          size="small"
          label="GSTIN"
          value={settings.gstNumber || ''}
          onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })}
        />
        <TextField
          size="small"
          type="number"
          inputProps={{ min: 0, max: 100, step: '0.1' }}
          label="GST / Tax %"
          value={settings.taxPercentage ?? 5}
          onChange={(e) =>
            setSettings({
              ...settings,
              taxPercentage: e.target.value === '' ? '' : Number(e.target.value),
            })
          }
        />
        <TextField
          size="small"
          type="number"
          inputProps={{ min: 0, step: '1' }}
          label="Free Delivery Above (₹)"
          value={settings.freeDeliveryThreshold ?? 199}
          onChange={(e) =>
            setSettings({
              ...settings,
              freeDeliveryThreshold: e.target.value === '' ? '' : Number(e.target.value),
            })
          }
        />
        <TextField
          size="small"
          label="Bank Account / UPI"
          value={settings.bankDetails || ''}
          onChange={(e) => setSettings({ ...settings, bankDetails: e.target.value })}
        />
        <TextField
          size="small"
          label="Invoice Prefix"
          value={settings.invoicePrefix || 'INV-CK'}
          onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
        />
      </Box>

      <TextField
        size="small"
        multiline
        rows={2}
        label="Kitchen Address"
        value={settings.address || ''}
        onChange={(e) => setSettings({ ...settings, address: e.target.value })}
      />

      <Button
        type="submit"
        variant="contained"
        color="primary"
        disabled={savingSettings}
        sx={{
          alignSelf: { xs: 'stretch', sm: 'flex-start' },
          minHeight: 42,
          px: 2.5,
          borderRadius: 2,
          fontWeight: 700,
        }}
      >
        {savingSettings ? 'Saving...' : 'Save All Settings'}
      </Button>
    </Paper>
  );
}