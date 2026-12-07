import React from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  Select,
  MenuItem,
  Typography,
} from '@mui/material';
import { Add } from '@mui/icons-material';

export function CustomersTab({
  customers,
  customerForm,
  setCustomerForm,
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
          await erpApi.createCustomer(customerForm);
          setCustomerForm({ name: '', phone: '', email: '', area: '', notes: '' });
          showToast('success', 'Customer saved.');
          fetchAllData(true);
        }}
      >
        <TextField
          size="small"
          required
          label="Customer Name"
          value={customerForm.name}
          onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
        />
        <TextField
          size="small"
          required
          label="Mobile"
          value={customerForm.phone}
          onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
        />
        <TextField
          size="small"
          label="Area / Zone"
          value={customerForm.area}
          onChange={(e) => setCustomerForm({ ...customerForm, area: e.target.value })}
        />
        <TextField
          size="small"
          label="Notes"
          value={customerForm.notes}
          onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })}
        />
        <Button type="submit" variant="contained" size="small" startIcon={<Add />}>
          Add Customer
        </Button>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Customer</TableCell>
              <TableCell>Mobile &amp; Area</TableCell>
              <TableCell>Orders</TableCell>
              <TableCell>Total Spent</TableCell>
              <TableCell>Loyalty Pts</TableCell>
              <TableCell>Segment</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {customers.map((c) => (
              <TableRow key={c._id} hover>
                <TableCell sx={{ fontWeight: 700 }}>{c.name}</TableCell>
                <TableCell>
                  {c.phone} • {c.area || '—'}
                </TableCell>
                <TableCell>{c.ordersCount || 0}</TableCell>
                <TableCell>₹{Number(c.totalSpent || 0).toLocaleString('en-IN')}</TableCell>
                <TableCell>{c.loyaltyPoints || 0} pts</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={c.ordersCount > 2 ? 'Repeat VIP' : 'Regular'}
                    color={c.ordersCount > 2 ? 'secondary' : 'default'}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

export function StaffTab({
  employees,
  employeeForm,
  setEmployeeForm,
  assignableRoles,
  activityLogs,
  erpApi,
  showToast,
  fetchAllData,
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Paper
        component="form"
        className="ck-card"
        sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}
        onSubmit={async (e) => {
          e.preventDefault();
          await erpApi.createEmployee({
            ...employeeForm,
            salaryMonthly: Number(employeeForm.salaryMonthly) || 0,
          });
          setEmployeeForm({
            name: '',
            email: '',
            phone: '',
            role: 'Chef',
            shift: 'Evening',
            salaryMonthly: 18000,
            pin: '1122',
          });
          showToast('success', 'Employee added.');
          fetchAllData(true);
        }}
      >
        <TextField
          size="small"
          required
          label="Name"
          value={employeeForm.name}
          onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })}
        />
        <TextField
          size="small"
          label="Phone"
          value={employeeForm.phone}
          onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })}
        />
        <Select
          size="small"
          value={employeeForm.role}
          onChange={(e) => setEmployeeForm({ ...employeeForm, role: e.target.value })}
        >
          {assignableRoles.map((r) => (
            <MenuItem key={r} value={r}>
              {r}
            </MenuItem>
          ))}
        </Select>
        <Select
          size="small"
          value={employeeForm.shift}
          onChange={(e) => setEmployeeForm({ ...employeeForm, shift: e.target.value })}
        >
          <MenuItem value="Morning">Morning</MenuItem>
          <MenuItem value="Evening">Evening</MenuItem>
          <MenuItem value="Night">Night</MenuItem>
        </Select>
        <TextField
          size="small"
          type="number"
          label="Monthly Salary (₹)"
          value={employeeForm.salaryMonthly}
          onChange={(e) => setEmployeeForm({ ...employeeForm, salaryMonthly: e.target.value })}
        />
        <Button type="submit" variant="contained" size="small" startIcon={<Add />}>
          Add Staff
        </Button>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Employee</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Shift</TableCell>
              <TableCell>Salary</TableCell>
              <TableCell align="right">Attendance</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {employees.map((emp) => (
              <TableRow key={emp._id} hover>
                <TableCell sx={{ fontWeight: 700 }}>{emp.name}</TableCell>
                <TableCell>
                  <Chip size="small" label={emp.role} />
                </TableCell>
                <TableCell>{emp.shift || 'Evening'}</TableCell>
                <TableCell>₹{Number(emp.salaryMonthly || 0).toLocaleString('en-IN')}</TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    variant="outlined"
                    color="success"
                    onClick={async () => {
                      await erpApi.markAttendance({ employeeId: emp._id, status: 'Present' });
                      showToast('success', `${emp.name} marked Present.`);
                      fetchAllData(true);
                    }}
                  >
                    Mark Present
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Paper className="ck-card" sx={{ p: 2 }}>
        <Typography variant="subtitle2" fontWeight={700} gutterBottom>
          Audit &amp; Activity Logs ({activityLogs.length})
        </Typography>
        {activityLogs.slice(0, 12).map((log) => (
          <Typography
            key={log._id}
            variant="caption"
            color="text.secondary"
            display="block"
            sx={{ py: 0.4 }}
          >
            [{log.createdAt ? new Date(log.createdAt).toLocaleTimeString() : ''}]{' '}
            <strong>{log.actor || 'System'}</strong> ({log.role || 'Admin'}): {log.action} —{' '}
            {log.details || ''}
          </Typography>
        ))}
      </Paper>
    </Box>
  );
}

export function SuppliersTab({
  suppliers,
  supplierForm,
  setSupplierForm,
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
          await erpApi.createSupplier(supplierForm);
          setSupplierForm({
            name: '',
            contactPerson: '',
            phone: '',
            category: 'Raw Materials',
            paymentTerms: 'Net 7',
          });
          showToast('success', 'Supplier added.');
          fetchAllData(true);
        }}
      >
        <TextField
          size="small"
          required
          label="Supplier Name"
          value={supplierForm.name}
          onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
        />
        <TextField
          size="small"
          label="Contact Person"
          value={supplierForm.contactPerson}
          onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })}
        />
        <TextField
          size="small"
          label="Phone"
          value={supplierForm.phone}
          onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
        />
        <TextField
          size="small"
          label="Terms"
          value={supplierForm.paymentTerms}
          onChange={(e) => setSupplierForm({ ...supplierForm, paymentTerms: e.target.value })}
        />
        <Button type="submit" variant="contained" size="small" startIcon={<Add />}>
          Add Supplier
        </Button>
      </Paper>

      <TableContainer component={Paper} className="ck-card">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Supplier</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Payment Terms</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s._id}>
                <TableCell sx={{ fontWeight: 700 }}>{s.name}</TableCell>
                <TableCell>
                  {s.contactPerson || '—'} • {s.phone || '—'}
                </TableCell>
                <TableCell>{s.category}</TableCell>
                <TableCell>{s.paymentTerms}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}