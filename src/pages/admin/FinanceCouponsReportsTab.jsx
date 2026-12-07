import React from 'react';
import {
  Box,
  Paper,
  TextField,
  Select,
  MenuItem,
  Button,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Switch,
  IconButton,
  Typography,
} from '@mui/material';
import { Add, Delete, FileDownload, PictureAsPdf } from '@mui/icons-material';

export function CouponsTab({
  coupons,
  couponForm,
  setCouponForm,
  erpApi,
  showToast,
  fetchAllData,
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper
        component="form"
        className="ck-card"
        sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
        onSubmit={async (e) => {
          e.preventDefault();
          await erpApi.createCoupon({
            ...couponForm,
            code: couponForm.code.trim().toUpperCase(),
            discountValue: Number(couponForm.discountValue),
            minOrderValue: Number(couponForm.minOrderValue),
            maxDiscount: Number(couponForm.maxDiscount),
            usageLimit: Number(couponForm.usageLimit),
          });
          setCouponForm({
            code: '',
            discountType: 'PERCENTAGE',
            discountValue: 20,
            minOrderValue: 199,
            maxDiscount: 100,
            firstOrderOnly: false,
            usageLimit: 100,
            expiryDate: '',
          });
          showToast('success', 'Coupon created.');
          fetchAllData(true);
        }}
      >
        <TextField
          size="small"
          required
          label="Coupon Code"
          value={couponForm.code}
          onChange={(e) =>
            setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })
          }
        />
        <Select
          size="small"
          value={couponForm.discountType}
          onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
        >
          <MenuItem value="PERCENTAGE">Percentage (%)</MenuItem>
          <MenuItem value="FLAT">Flat (₹)</MenuItem>
          <MenuItem value="BOGO">BOGO</MenuItem>
          <MenuItem value="COMBO">Combo Offer</MenuItem>
        </Select>
        <TextField
          size="small"
          type="number"
          label="Value"
          sx={{ width: 95 }}
          value={couponForm.discountValue}
          onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
        />
        <TextField
          size="small"
          type="number"
          label="Min Order ₹"
          sx={{ width: 115 }}
          value={couponForm.minOrderValue}
          onChange={(e) => setCouponForm({ ...couponForm, minOrderValue: e.target.value })}
        />
        <TextField
          size="small"
          type="number"
          label="Max Disc ₹"
          sx={{ width: 115 }}
          value={couponForm.maxDiscount}
          onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })}
        />
        <TextField
          size="small"
          type="date"
          label="Expiry"
          InputLabelProps={{ shrink: true }}
          value={couponForm.expiryDate}
          onChange={(e) => setCouponForm({ ...couponForm, expiryDate: e.target.value })}
        />
        <Button type="submit" variant="contained" size="small" startIcon={<Add />}>
          Create Coupon
        </Button>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Type &amp; Value</TableCell>
              <TableCell>Min Order / Cap</TableCell>
              <TableCell>Usage</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Delete</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {coupons.map((cp) => (
              <TableRow key={cp._id}>
                <TableCell sx={{ fontWeight: 800 }}>{cp.code}</TableCell>
                <TableCell>
                  {cp.discountType} ({cp.discountValue})
                </TableCell>
                <TableCell>
                  Min ₹{cp.minOrderValue} • Max ₹{cp.maxDiscount}
                </TableCell>
                <TableCell>
                  {cp.usedCount || 0} / {cp.usageLimit || '∞'}
                </TableCell>
                <TableCell>
                  <Switch
                    size="small"
                    checked={cp.isActive !== false}
                    onChange={async () => {
                      await erpApi.toggleCoupon(cp._id, cp.isActive === false);
                      fetchAllData(true);
                    }}
                  />
                </TableCell>
                <TableCell align="right">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={async () => {
                      await erpApi.deleteCoupon(cp._id);
                      fetchAllData(true);
                    }}
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

export function FinanceTab({
  financeData,
  expenseForm,
  setExpenseForm,
  erpApi,
  showToast,
  fetchAllData,
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
          gap: 2,
        }}
      >
        {[
          {
            label: 'Gross Sales',
            val: `₹${Number(financeData?.grossSales || 0).toLocaleString('en-IN')}`,
          },
          {
            label: 'Net Sales (After Disc/Refunds)',
            val: `₹${Number(financeData?.netSales || 0).toLocaleString('en-IN')}`,
          },
          {
            label: 'Total Expenses & Commissions',
            val: `₹${Number(financeData?.totalExpenses || 0).toLocaleString('en-IN')}`,
          },
          {
            label: 'Net Profit',
            val: `₹${Number(financeData?.netProfit || 0).toLocaleString('en-IN')}`,
          },
        ].map((m) => (
          <Paper key={m.label} className="ck-card" sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">
              {m.label}
            </Typography>
            <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>
              {m.val}
            </Typography>
          </Paper>
        ))}
      </Box>

      <Paper
        component="form"
        className="ck-card"
        sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
        onSubmit={async (e) => {
          e.preventDefault();
          await erpApi.createExpense({ ...expenseForm, amount: Number(expenseForm.amount) });
          setExpenseForm({
            category: 'Packaging',
            title: '',
            amount: '',
            paymentMethod: 'UPI',
            notes: '',
          });
          showToast('success', 'Expense recorded.');
          fetchAllData(true);
        }}
      >
        <Select
          size="small"
          value={expenseForm.category}
          onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
        >
          {[
            'Food Cost',
            'Packaging',
            'Delivery Expense',
            'Platform Commission',
            'Staff Salaries',
            'Rent',
            'Electricity',
            'Marketing',
            'Refunds',
            'Taxes',
            'Other',
          ].map((c) => (
            <MenuItem key={c} value={c}>
              {c}
            </MenuItem>
          ))}
        </Select>
        <TextField
          size="small"
          required
          label="Expense Title"
          value={expenseForm.title}
          onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
        />
        <TextField
          size="small"
          required
          type="number"
          label="Amount (₹)"
          sx={{ width: 130 }}
          value={expenseForm.amount}
          onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
        />
        <Button type="submit" variant="contained" color="primary" size="small" startIcon={<Add />}>
          Log Expense
        </Button>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell align="right">Delete</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(financeData?.expenses || []).map((ex) => (
              <TableRow key={ex._id}>
                <TableCell>
                  {ex.createdAt ? new Date(ex.createdAt).toLocaleDateString() : '—'}
                </TableCell>
                <TableCell>{ex.category}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{ex.title}</TableCell>
                <TableCell>₹{Number(ex.amount || 0).toLocaleString('en-IN')}</TableCell>
                <TableCell align="right">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={async () => {
                      await erpApi.deleteExpense(ex._id);
                      fetchAllData(true);
                    }}
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

export function ReportsTab({
  reportsData,
  financeData,
  kpis,
  dateFilter,
  exportRowsToCsv,
  exportPrintablePdf,
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Paper
        className="ck-card"
        sx={{
          p: 2,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Typography variant="subtitle1" fontWeight={700}>
          Item-Wise Sales, Profit &amp; Operations Report
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<FileDownload />}
            onClick={() =>
              exportRowsToCsv('cloud_kitchen_report.csv', reportsData?.itemPerformance || [])
            }
          >
            Export Excel/CSV
          </Button>
          <Button
            size="small"
            variant="contained"
            color="primary"
            startIcon={<PictureAsPdf />}
            onClick={() =>
              exportPrintablePdf(
                'Indori Night Tea & Profit Report',
                `Period: ${dateFilter}`,
                [
                  { label: 'Gross Sales', value: `₹${financeData?.grossSales || 0}` },
                  { label: 'Net Profit', value: `₹${financeData?.netProfit || 0}` },
                  { label: 'Total Orders', value: kpis.totalOrders || 0 },
                ],
                reportsData?.itemPerformance || []
              )
            }
          >
            Export PDF
          </Button>
        </Box>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Dish Name</TableCell>
              <TableCell>Qty Sold</TableCell>
              <TableCell>Revenue (₹)</TableCell>
              <TableCell>Food Cost (₹)</TableCell>
              <TableCell>Est. Profit (₹)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(reportsData?.itemPerformance || []).map((row, idx) => (
              <TableRow key={idx}>
                <TableCell sx={{ fontWeight: 700 }}>{row.name}</TableCell>
                <TableCell>{row.qty}</TableCell>
                <TableCell>₹{row.revenue}</TableCell>
                <TableCell>₹{row.foodCost}</TableCell>
                <TableCell
                  sx={{ fontWeight: 700, color: row.profit >= 0 ? '#16a34a' : '#dc2626' }}
                >
                  ₹{row.profit}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}