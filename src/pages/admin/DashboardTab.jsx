import React from 'react';
import { Box, Paper, Typography, Chip } from '@mui/material';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export default function DashboardTab({ dashboardData, kpis, orders }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' },
          gap: 2,
        }}
      >
        {[
          {
            label: "Today's Revenue",
            val: `₹${Number(kpis.todayRevenue || 0).toLocaleString('en-IN')}`,
            color: '#dc2626',
          },
          { label: 'Total Orders', val: kpis.totalOrders, color: '#111827' },
          { label: 'Pending Orders', val: kpis.pendingOrders, color: '#d97706' },
          { label: 'Preparing Orders', val: kpis.preparingOrders, color: '#ea580c' },
          { label: 'Completed Orders', val: kpis.completedOrders, color: '#16a34a' },
          { label: 'Cancelled Orders', val: kpis.cancelledOrders, color: '#dc2626' },
          { label: 'Avg Order Value', val: `₹${Math.round(kpis.avgOrderValue || 0)}`, color: '#111827' },
          {
            label: 'Est. Net Profit',
            val: `₹${Number(kpis.estimatedNetProfit || 0).toLocaleString('en-IN')}`,
            color: kpis.estimatedNetProfit >= 0 ? '#16a34a' : '#dc2626',
          },
          { label: 'Total Customers', val: kpis.totalCustomers, color: '#111827' },
          { label: 'Repeat Customers', val: kpis.repeatCustomers, color: '#ea580c' },
        ].map((card) => (
          <Paper key={card.label} className="ck-card" sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              {card.label}
            </Typography>
            <Typography variant="h5" fontWeight={800} sx={{ color: card.color, mt: 0.5 }}>
              {card.val}
            </Typography>
          </Paper>
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' }, gap: 2.5 }}>
        <Paper className="ck-card" sx={{ p: 2.5 }}>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            Revenue &amp; Hourly Sales Performance (₹)
          </Typography>
          <Box sx={{ height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboardData?.hourlyPerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="hour" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#dc2626" fill="#fecaca" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        </Paper>

        <Paper className="ck-card" sx={{ p: 2.5 }}>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            Orders Volume by Hour &amp; Peak Windows
          </Typography>
          <Box sx={{ height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboardData?.hourlyPerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="hour" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="orders" fill="#ea580c" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2.5 }}>
        <Paper className="ck-card" sx={{ p: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            Top-Selling Food Items
          </Typography>
          {(dashboardData?.topItems || []).length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No item sales in selected period.
            </Typography>
          ) : (
            (dashboardData.topItems || []).map((t, i) => (
              <Box
                key={i}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  py: 0.75,
                  borderBottom: '1px solid #f3f4f6',
                }}
              >
                <Typography variant="body2" fontWeight={600}>
                  {t.name}
                </Typography>
                <Typography variant="body2" color="primary" fontWeight={700}>
                  {t.qty} sold • ₹{t.revenue}
                </Typography>
              </Box>
            ))
          )}
        </Paper>

        <Paper className="ck-card" sx={{ p: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            Low-Stock Ingredient Alerts
          </Typography>
          {(dashboardData?.lowStockAlerts || []).length === 0 ? (
            <Typography variant="body2" color="success.main">
              All tracked ingredients above minimum threshold.
            </Typography>
          ) : (
            (dashboardData.lowStockAlerts || []).map((ing) => (
              <Box
                key={ing._id}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  py: 0.75,
                  borderBottom: '1px solid #f3f4f6',
                }}
              >
                <Typography variant="body2" fontWeight={600}>
                  {ing.name}
                </Typography>
                <Typography variant="body2" color="error" fontWeight={700}>
                  {ing.currentStock} / min {ing.minStockThreshold} {ing.unit}
                </Typography>
              </Box>
            ))
          )}
        </Paper>

        <Paper className="ck-card" sx={{ p: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            Kitchen SLA &amp; Recent Orders
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
            Avg Prep Time: <strong>{dashboardData?.kitchenPerformance?.avgPrepMins ?? 16} mins</strong>{' '}
            • On-Time SLA: <strong>{dashboardData?.kitchenPerformance?.onTimeRate ?? 94}%</strong>
          </Typography>
          {orders.slice(0, 4).map((o) => (
            <Box
              key={o._id}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                py: 0.6,
                borderBottom: '1px solid #f3f4f6',
              }}
            >
              <Typography variant="body2" fontWeight={600}>
                {o.orderNumber} ({o.source})
              </Typography>
              <Chip size="small" label={o.status} variant="outlined" />
            </Box>
          ))}
        </Paper>
      </Box>
    </Box>
  );
}