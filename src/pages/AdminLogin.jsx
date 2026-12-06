import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Tabs,
  Tab,
  Alert,
  InputAdornment,
  IconButton,
} from '@mui/material';
import {
  Restaurant,
  Lock,
  Email,
  Pin,
  Visibility,
  VisibilityOff,
  ArrowBack,
} from '@mui/icons-material';
import { erpApi, setToken, setStoredUser } from '../services/api';

export default function AdminLogin({ onSuccess }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState(0); // 0 = Quick PIN, 1 = Email & Password
  const [pin, setPin] = useState('2468');
  const [email, setEmail] = useState('owner@cloudkitchen.in');
  const [password, setPassword] = useState('Admin@123');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const finishLogin = (res) => {
    setToken(res.token);
    setStoredUser(res.user);
    onSuccess?.(res.user);
    navigate('/admin', { replace: true });
  };

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await erpApi.loginPin(pin.trim());
      finishLogin(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await erpApi.loginEmail(email.trim(), password);
      finishLogin(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#f8f9fb',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      <Paper className="ck-card" sx={{ width: '100%', maxWidth: 440, p: 3.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2.5,
                background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Restaurant />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={800}>Kitchen ERP Admin</Typography>
              <Typography variant="caption" color="text.secondary">Role-Based Operations Portal</Typography>
            </Box>
          </Box>
          <Button component={Link} to="/" size="small" startIcon={<ArrowBack />} color="inherit">
            Store
          </Button>
        </Box>

        <Tabs
          value={tab}
          onChange={(_, v) => {
            setTab(v);
            setError('');
          }}
          variant="fullWidth"
          sx={{ mb: 2.5, borderBottom: '1px solid #e5e7eb' }}
        >
          <Tab icon={<Pin fontSize="small" />} iconPosition="start" label="Operator PIN" />
          <Tab icon={<Email fontSize="small" />} iconPosition="start" label="Staff Login" />
        </Tabs>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {tab === 0 ? (
          <Box component="form" onSubmit={handlePinSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              required
              label="Kitchen Access PIN"
              type="password"
              inputProps={{ maxLength: 8 }}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              helperText="Demo Admin PIN: 2468"
            />
            <Button type="submit" variant="contained" color="primary" size="large" disabled={loading}>
              {loading ? 'Verifying PIN...' : 'Enter Kitchen ERP'}
            </Button>
          </Box>
        ) : (
          <Box component="form" onSubmit={handleEmailSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              required
              label="Work Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              required
              label="Password"
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPass((s) => !s)} edge="end">
                      {showPass ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Typography variant="caption" color="text.secondary">
              Demo Credentials — Owner: <code>owner@cloudkitchen.in</code> / <code>Admin@123</code> • Chef: <code>chef@cloudkitchen.in</code> / <code>Chef@123</code>
            </Typography>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              size="large"
              disabled={loading}
              startIcon={<Lock />}
            >
              {loading ? 'Signing In...' : 'Sign In to ERP'}
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
