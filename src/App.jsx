import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline, Box, CircularProgress, Typography } from '@mui/material';
import { kitchenTheme } from './theme/muiTheme';
import CustomerStorefront from './pages/CustomerStorefront';
import FloatingSupportChat from './pages/FloatingSupportChat';
import DeliveryPartnerDashboard from './components/DeliveryPartnerDashboard';
import {
  erpApi,
  socket,
  connectSocket,
  getToken,
  getStoredUser,
  setToken,
  setStoredUser,
} from './services/api';

// Code-split secondary routes so storefront (/) loads fast
const CustomerOrdersPage = lazy(() => import('./pages/CustomerOrdersPage'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminDashboardPanel = lazy(() => import('./pages/admin/AdminDashboardPanel'));

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function RouteFallback() {
  return (
    <Box
      sx={{
        minHeight: '65vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
      }}
    >
      <CircularProgress color="primary" />
      <Typography variant="body2" color="text.secondary">
        Loading module...
      </Typography>
    </Box>
  );
}

export default function App() {
  const [adminUser, setAdminUser] = useState(() => getStoredUser());
  const [hasToken, setHasToken] = useState(() => Boolean(getToken()));
  const [verifying, setVerifying] = useState(() => Boolean(getToken()));

  const handleLogout = useCallback(() => {
    setToken('');
    setStoredUser(null);
    setHasToken(false);
    setAdminUser(null);
  }, []);

  const verifySession = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setHasToken(false);
      setVerifying(false);
      return;
    }
    setHasToken(true);
    try {
      const res = await erpApi.getMe();
      if (res?.user) {
        setAdminUser(res.user);
        setStoredUser(res.user);
        connectSocket(token);
      } else {
        handleLogout();
      }
    } catch {
      handleLogout();
    } finally {
      setVerifying(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  // Ensure shared socket stays connected for storefront, support chat & delivery partner
  useEffect(() => {
    if (!socket) return;
    const token = getToken();
    if (token) {
      connectSocket(token);
    } else if (!socket.connected && typeof socket.connect === 'function') {
      socket.connect();
    }
  }, [hasToken]);

  const isAuthenticated = Boolean(adminUser && hasToken);

  return (
    <ThemeProvider theme={kitchenTheme}>
      <CssBaseline />
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Dedicated Customer Ordering Storefront */}
            <Route path="/" element={<CustomerStorefront />} />

            {/* Customer Order History & Live Tracker */}
            <Route path="/orders" element={<CustomerOrdersPage />} />

            {/* Dedicated Delivery Partner Portal */}
            <Route path="/delivery-partner" element={<DeliveryPartnerDashboard />} />

            {/* Dedicated Admin Login Route */}
            <Route
              path="/admin/login"
              element={
                isAuthenticated ? (
                  <Navigate to="/admin" replace />
                ) : (
                  <AdminLogin
                    onSuccess={(u) => {
                      const token = getToken();
                      setAdminUser(u);
                      setHasToken(Boolean(token));
                      if (token) connectSocket(token);
                    }}
                  />
                )
              }
            />

            {/* Dedicated Admin ERP Management Route */}
            <Route
              path="/admin"
              element={
                verifying ? (
                  <RouteFallback />
                ) : isAuthenticated ? (
                  <AdminDashboardPanel
                    adminUser={adminUser}
                    onLogout={handleLogout}
                  />
                ) : (
                  <Navigate to="/admin/login" replace />
                )
              }
            />

            {/* Catch-all route MUST stay last */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>

        <FloatingSupportChat apiBaseUrl={API_BASE_URL} socket={socket} />
      </BrowserRouter>
    </ThemeProvider>
  );
}