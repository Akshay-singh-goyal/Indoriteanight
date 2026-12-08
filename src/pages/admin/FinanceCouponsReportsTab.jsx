import React, { useState, useMemo } from 'react';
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
  FormControlLabel,
  Chip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Tooltip,
  Alert,
} from '@mui/material';
import {
  Add,
  Delete,
  FileDownload,
  PictureAsPdf,
  LocalOffer,
  InfoOutlined,
  ContentCopy,
} from '@mui/icons-material';

export function CouponsTab({
  coupons = [],
  couponForm,
  setCouponForm,
  erpApi,
  showToast,
  fetchAllData,
}) {
  const [creating, setCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [tncModalCoupon, setTncModalCoupon] = useState(null);

  const oneTimePerUser = couponForm.oneTimePerUser ?? true;
  const termsText = couponForm.termsAndConditions ?? '';

  const stats = useMemo(() => {
    const total = coupons.length;
    const active = coupons.filter((c) => c.isActive !== false).length;
    const totalRedemptions = coupons.reduce((sum, c) => sum + Number(c.usedCount || 0), 0);
    return { total, active, totalRedemptions };
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter(
      (c) =>
        String(c.code || '').toLowerCase().includes(q) ||
        String(c.termsAndConditions || '').toLowerCase().includes(q)
    );
  }, [coupons, searchTerm]);

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    const cleanCode = String(couponForm.code || '').trim().toUpperCase();
    if (!cleanCode) {
      showToast?.('warning', 'Coupon code daalna zaroori hai.');
      return;
    }

    setCreating(true);
    try {
      await erpApi.createCoupon({
        ...couponForm,
        code: cleanCode,
        discountValue: Number(couponForm.discountValue) || 0,
        minOrderValue: Number(couponForm.minOrderValue) || 0,
        maxDiscount: Number(couponForm.maxDiscount) || 0,
        usageLimit: Number(couponForm.usageLimit) || 100,
        oneTimePerUser: Boolean(oneTimePerUser),
        perUserLimit: oneTimePerUser ? 1 : Number(couponForm.perUserLimit || 0),
        termsAndConditions:
          termsText.trim() ||
          `${
            oneTimePerUser ? 'Valid 1 time per user. ' : ''
          }Minimum order ₹${Number(couponForm.minOrderValue) || 0}.`,
      });

      setCouponForm({
        code: '',
        discountType: 'PERCENTAGE',
        discountValue: 20,
        minOrderValue: 199,
        maxDiscount: 100,
        firstOrderOnly: false,
        oneTimePerUser: true,
        usageLimit: 100,
        expiryDate: '',
        termsAndConditions: '',
      });
      showToast?.('success', `Coupon ${cleanCode} created successfully.`);
      await fetchAllData?.(true);
    } catch (err) {
      showToast?.('error', err?.message || 'Failed to create coupon.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Coupon KPI Strip */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
          gap: 2,
        }}
      >
        {[
          { label: 'Total Coupons', val: stats.total, color: '#111827' },
          { label: 'Active Offers', val: stats.active, color: '#16a34a' },
          { label: 'Total Redemptions', val: stats.totalRedemptions, color: '#ea580c' },
        ].map((item) => (
          <Paper key={item.label} className="ck-card" sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              {item.label}
            </Typography>
            <Typography variant="h5" fontWeight={800} sx={{ color: item.color, mt: 0.4 }}>
              {item.val}
            </Typography>
          </Paper>
        ))}
      </Box>

      {/* Create Coupon Form with Terms & Conditions + 1-Time Per User */}
      <Paper component="form" className="ck-card" sx={{ p: 2.25 }} onSubmit={handleCreateCoupon}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
          <LocalOffer fontSize="small" color="primary" />
          <Typography variant="subtitle1" fontWeight={800}>
            Create New Offer / Coupon
          </Typography>
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
            gap: 1.5,
          }}
        >
          <TextField
            size="small"
            required
            label="Coupon Code (e.g. CHAI50)"
            value={couponForm.code || ''}
            onChange={(e) =>
              setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })
            }
          />

          <FormControl size="small">
            <InputLabel>Discount Type</InputLabel>
            <Select
              label="Discount Type"
              value={couponForm.discountType || 'PERCENTAGE'}
              onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
            >
              <MenuItem value="PERCENTAGE">Percentage (%)</MenuItem>
              <MenuItem value="FLAT">Flat (₹)</MenuItem>
              <MenuItem value="BOGO">BOGO</MenuItem>
              <MenuItem value="COMBO">Combo Offer</MenuItem>
            </Select>
          </FormControl>

          <TextField
            size="small"
            type="number"
            inputProps={{ min: 0 }}
            label="Discount Value"
            value={couponForm.discountValue ?? 20}
            onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
          />

          <TextField
            size="small"
            type="number"
            inputProps={{ min: 0 }}
            label="Min Order ₹"
            value={couponForm.minOrderValue ?? 199}
            onChange={(e) => setCouponForm({ ...couponForm, minOrderValue: e.target.value })}
          />

          <TextField
            size="small"
            type="number"
            inputProps={{ min: 0 }}
            label="Max Discount Cap ₹"
            value={couponForm.maxDiscount ?? 100}
            onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })}
          />

          <TextField
            size="small"
            type="number"
            inputProps={{ min: 1 }}
            label="Total Usage Limit"
            value={couponForm.usageLimit ?? 100}
            onChange={(e) => setCouponForm({ ...couponForm, usageLimit: e.target.value })}
          />

          <TextField
            size="small"
            type="date"
            label="Expiry Date"
            InputLabelProps={{ shrink: true }}
            value={couponForm.expiryDate || ''}
            onChange={(e) => setCouponForm({ ...couponForm, expiryDate: e.target.value })}
          />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={Boolean(oneTimePerUser)}
                  onChange={(e) =>
                    setCouponForm({
                      ...couponForm,
                      oneTimePerUser: e.target.checked,
                      perUserLimit: e.target.checked ? 1 : 0,
                    })
                  }
                />
              }
              label={<Typography variant="caption" fontWeight={700}>1-Time Per User</Typography>}
            />
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={Boolean(couponForm.firstOrderOnly)}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, firstOrderOnly: e.target.checked })
                  }
                />
              }
              label={<Typography variant="caption" fontWeight={700}>First Order Only</Typography>}
            />
          </Box>
        </Box>

        <TextField
          fullWidth
          multiline
          rows={2}
          size="small"
          sx={{ mt: 1.5 }}
          label="Terms & Conditions (Customer ko checkout par dikhega)"
          placeholder="e.g. Valid once per user mobile number. Minimum order ₹199. Not valid with other offers."
          value={termsText}
          onChange={(e) => setCouponForm({ ...couponForm, termsAndConditions: e.target.value })}
        />

        <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            type="submit"
            variant="contained"
            disabled={creating}
            startIcon={<Add />}
            sx={{ fontWeight: 700, px: 2.5 }}
          >
            {creating ? 'Creating...' : 'Create Coupon'}
          </Button>
        </Box>
      </Paper>

      {/* Search & Coupons Table */}
      <Paper className="ck-card" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          gap={1.5}
          sx={{ mb: 1.5 }}
        >
          <Typography variant="subtitle1" fontWeight={800}>
            Active &amp; Past Coupons ({filteredCoupons.length})
          </Typography>
          <TextField
            size="small"
            placeholder="Search coupon code or T&C..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ minWidth: { sm: 260 } }}
          />
        </Stack>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell>
                <TableCell>Discount</TableCell>
                <TableCell>Rules &amp; Limits</TableCell>
                <TableCell>Terms &amp; Conditions</TableCell>
                <TableCell>Usage &amp; Expiry</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredCoupons.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">
                      Koi coupon nahi mila.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredCoupons.map((cp) => {
                  const isOneTime = cp.oneTimePerUser !== false;
                  const isExpired = cp.expiryDate && new Date(cp.expiryDate) < new Date();
                  return (
                    <TableRow key={cp._id} hover>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography variant="body2" fontWeight={800}>
                            {cp.code}
                          </Typography>
                          <Tooltip title="Copy Code">
                            <IconButton
                              size="small"
                              onClick={() => {
                                navigator.clipboard?.writeText(cp.code);
                                showToast?.('info', `${cp.code} copied!`);
                              }}
                            >
                              <ContentCopy sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}>
                          {cp.discountType === 'PERCENTAGE'
                            ? `${cp.discountValue}% OFF`
                            : cp.discountType === 'FLAT'
                            ? `₹${cp.discountValue} OFF`
                            : `${cp.discountType} (${cp.discountValue})`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Min ₹{cp.minOrderValue || 0} • Max ₹{cp.maxDiscount || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                          <Chip
                            size="small"
                            label={isOneTime ? '1-Time / User' : 'Multi-Use'}
                            color={isOneTime ? 'primary' : 'default'}
                            variant="outlined"
                            sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                          />
                          {cp.firstOrderOnly && (
                            <Chip
                              size="small"
                              label="First Order"
                              color="secondary"
                              variant="outlined"
                              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                            />
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220 }}>
                        {cp.termsAndConditions ? (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <Typography variant="caption" noWrap sx={{ maxWidth: 165 }}>
                              {cp.termsAndConditions}
                            </Typography>
                            <IconButton size="small" onClick={() => setTncModalCoupon(cp)}>
                              <InfoOutlined fontSize="small" color="primary" />
                            </IconButton>
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            Standard T&amp;C
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {cp.usedCount || 0} / {cp.usageLimit || '∞'}
                        </Typography>
                        <Typography
                          variant="caption"
                          color={isExpired ? 'error.main' : 'text.secondary'}
                        >
                          {cp.expiryDate
                            ? `Exp: ${new Date(cp.expiryDate).toLocaleDateString()}`
                            : 'No Expiry'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Switch
                          size="small"
                          checked={cp.isActive !== false}
                          onChange={async () => {
                            try {
                              await erpApi.toggleCoupon(cp._id, cp.isActive === false);
                              showToast?.(
                                'success',
                                `Coupon ${cp.code} ${
                                  cp.isActive === false ? 'activated' : 'paused'
                                }.`
                              );
                              fetchAllData?.(true);
                            } catch (err) {
                              showToast?.('error', err?.message || 'Status update failed.');
                            }
                          }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={async () => {
                            try {
                              await erpApi.deleteCoupon(cp._id);
                              showToast?.('success', `Coupon ${cp.code} deleted.`);
                              fetchAllData?.(true);
                            } catch (err) {
                              showToast?.('error', err?.message || 'Delete failed.');
                            }
                          }}
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Terms & Conditions Modal */}
      <Dialog
        open={Boolean(tncModalCoupon)}
        onClose={() => setTncModalCoupon(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          Coupon T&amp;C — {tncModalCoupon?.code}
        </DialogTitle>
        <DialogContent dividers>
          {tncModalCoupon && (
            <Stack spacing={1.25}>
              <Alert severity="info" sx={{ fontSize: '0.82rem' }}>
                {tncModalCoupon.oneTimePerUser !== false
                  ? 'Single-Use Rule: Ek user (mobile number) is coupon ko sirf 1 baar use kar sakta hai.'
                  : 'Multi-Use Rule: User is coupon ko multiple times use kar sakta hai.'}
              </Alert>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {tncModalCoupon.termsAndConditions || 'No custom terms specified.'}
              </Typography>
              {Array.isArray(tncModalCoupon.usedByPhones) &&
                tncModalCoupon.usedByPhones.length > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    Redeemed by {tncModalCoupon.usedByPhones.length} unique customer(s).
                  </Typography>
                )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTncModalCoupon(null)}>Close</Button>
        </DialogActions>
      </Dialog>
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
  const [loggingExpense, setLoggingExpense] = useState(false);

  const netProfitVal = Number(financeData?.netProfit || 0);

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
            color: '#111827',
          },
          {
            label: 'Net Sales (After Disc/Refunds)',
            val: `₹${Number(financeData?.netSales || 0).toLocaleString('en-IN')}`,
            color: '#111827',
          },
          {
            label: 'Total Expenses & Commissions',
            val: `₹${Number(financeData?.totalExpenses || 0).toLocaleString('en-IN')}`,
            color: '#d97706',
          },
          {
            label: 'Net Profit',
            val: `₹${netProfitVal.toLocaleString('en-IN')}`,
            color: netProfitVal >= 0 ? '#16a34a' : '#dc2626',
          },
        ].map((m) => (
          <Paper key={m.label} className="ck-card" sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              {m.label}
            </Typography>
            <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5, color: m.color }}>
              {m.val}
            </Typography>
          </Paper>
        ))}
      </Box>

      <Paper
        component="form"
        className="ck-card"
        sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1.25, alignItems: 'center' }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!expenseForm.title?.trim() || Number(expenseForm.amount) <= 0) {
            showToast?.('warning', 'Valid expense title aur amount daalein.');
            return;
          }
          setLoggingExpense(true);
          try {
            await erpApi.createExpense({
              ...expenseForm,
              title: expenseForm.title.trim(),
              amount: Number(expenseForm.amount),
            });
            setExpenseForm({
              category: 'Packaging',
              title: '',
              amount: '',
              paymentMethod: 'UPI',
              notes: '',
            });
            showToast?.('success', 'Expense recorded.');
            await fetchAllData?.(true);
          } catch (err) {
            showToast?.('error', err?.message || 'Failed to record expense.');
          } finally {
            setLoggingExpense(false);
          }
        }}
      >
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Category</InputLabel>
          <Select
            label="Category"
            value={expenseForm.category || 'Packaging'}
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
        </FormControl>

        <TextField
          size="small"
          required
          label="Expense Title"
          value={expenseForm.title || ''}
          onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
          sx={{ flex: 1, minWidth: 180 }}
        />

        <TextField
          size="small"
          required
          type="number"
          inputProps={{ min: 1 }}
          label="Amount (₹)"
          sx={{ width: 130 }}
          value={expenseForm.amount || ''}
          onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
        />

        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Paid Via</InputLabel>
          <Select
            label="Paid Via"
            value={expenseForm.paymentMethod || 'UPI'}
            onChange={(e) => setExpenseForm({ ...expenseForm, paymentMethod: e.target.value })}
          >
            {['UPI', 'Cash', 'Bank Transfer', 'Card'].map((pm) => (
              <MenuItem key={pm} value={pm}>
                {pm}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Button
          type="submit"
          variant="contained"
          color="primary"
          disabled={loggingExpense}
          startIcon={<Add />}
          sx={{ fontWeight: 700 }}
        >
          {loggingExpense ? 'Saving...' : 'Log Expense'}
        </Button>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Mode</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell align="right">Delete</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(financeData?.expenses || []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    No expenses recorded in this period.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              (financeData?.expenses || []).map((ex) => (
                <TableRow key={ex._id} hover>
                  <TableCell>
                    {ex.createdAt ? new Date(ex.createdAt).toLocaleDateString() : '—'}
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={ex.category} variant="outlined" />
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{ex.title}</TableCell>
                  <TableCell>{ex.paymentMethod || 'UPI'}</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>
                    ₹{Number(ex.amount || 0).toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={async () => {
                        try {
                          await erpApi.deleteExpense(ex._id);
                          showToast?.('success', 'Expense deleted.');
                          fetchAllData?.(true);
                        } catch (err) {
                          showToast?.('error', err?.message || 'Delete failed.');
                        }
                      }}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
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
  const itemRows = reportsData?.itemPerformance || [];

  const totals = useMemo(() => {
    const rev = itemRows.reduce((s, r) => s + Number(r.revenue || 0), 0);
    const cost = itemRows.reduce((s, r) => s + Number(r.foodCost || 0), 0);
    const profit = itemRows.reduce((s, r) => s + Number(r.profit || 0), 0);
    const margin = rev > 0 ? Math.round((profit / rev) * 100) : 0;
    return { rev, cost, profit, margin };
  }, [itemRows]);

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
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="subtitle1" fontWeight={800}>
            Item-Wise Sales, Profit &amp; Operations Report
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Total Item Revenue: ₹{totals.rev.toLocaleString('en-IN')} • Food Cost: ₹
            {totals.cost.toLocaleString('en-IN')} • Avg Margin: {totals.margin}%
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<FileDownload />}
            onClick={() => exportRowsToCsv('cloud_kitchen_report.csv', itemRows)}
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
                itemRows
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
            {itemRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    Selected period mein koi item sales data nahi hai.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              itemRows.map((row, idx) => (
                <TableRow key={idx} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{row.name}</TableCell>
                  <TableCell>{row.qty}</TableCell>
                  <TableCell>₹{Number(row.revenue || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell>₹{Number(row.foodCost || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell
                    sx={{ fontWeight: 700, color: row.profit >= 0 ? '#16a34a' : '#dc2626' }}
                  >
                    ₹{Number(row.profit || 0).toLocaleString('en-IN')}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}