import axios from 'axios';
import { io } from 'socket.io-client';

const LIVE_BACKEND_ORIGIN = 'https://indoriteanight-backend-1.onrender.com'; // Apna live backend URL dalein
const LOCAL_BACKEND_ORIGIN = 'http://localhost:5000';

function resolveBackendOrigin() {
  const envSocketUrl = import.meta?.env?.VITE_SOCKET_URL?.trim();
  if (envSocketUrl) {
    return envSocketUrl.replace(/\/+$/, '');
  }

  const envApiUrl = import.meta?.env?.VITE_API_URL?.trim();
  if (envApiUrl) {
    return envApiUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return LOCAL_BACKEND_ORIGIN;
    }
  }

  return LIVE_BACKEND_ORIGIN;
}

const BACKEND_ORIGIN = resolveBackendOrigin();
const API_BASE =
  import.meta?.env?.VITE_API_URL?.trim()?.replace(/\/+$/, '') ||
  `${BACKEND_ORIGIN}/api`;
const SOCKET_URL = BACKEND_ORIGIN;

const TOKEN_KEY = 'ck_erp_token';
const USER_KEY = 'ck_erp_user';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
};

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredUser = (user) => {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const http = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
});

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      'Unable to reach Cloud Kitchen API server.';
    return Promise.reject(new Error(message));
  }
);

export const socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 10000,
});

// Compatibility export in case any component imports { Socket }
export { socket as Socket };

let socketListenersAttached = false;

export function connectSocket(token = getToken()) {
  if (!socketListenersAttached) {
    socket.on('connect_error', (err) => {
      console.warn('Socket retrying:', err.message);
    });
    socket.on('disconnect', (reason) => {
      console.info('Socket disconnected:', reason);
    });
    socketListenersAttached = true;
  }

  socket.auth = token ? { token } : {};

  if (!socket.connected) {
    socket.connect();
  }
}

export const erpApi = {
  // Auth & Session
  registerCustomer(payload) {
    return http.post('/auth/register', payload);
  },
  loginPin(pin) {
    return http.post('/auth/login', { pin });
  },
  loginEmail(email, password) {
    return http.post('/auth/login', { email, password });
  },
  refreshAuthToken(refreshToken) {
    return http.post('/auth/refresh', { refreshToken });
  },
  getMe() {
    return http.get('/auth/me');
  },
  updateProfile(payload) {
    return http.patch('/auth/profile', payload);
  },

  // Storefront, Banners & Night Ops
  confirmUpiPayment(orderId, payload) {
    return http.patch(`/orders/${orderId}/payment`, payload);
  },
  getStorefrontConfig() {
    return http.get('/storefront');
  },
  getStoreSettings() {
    return http.get('/store/settings');
  },
  updateStoreSettings(payload) {
    return http.patch('/store/settings', payload);
  },
  getBanners() {
    return http.get('/banners');
  },
  createBanner(payload) {
    return http.post('/banners', payload);
  },
  updateBanner(id, payload) {
    return http.patch(`/banners/${id}`, payload);
  },
  deleteBanner(id) {
    return http.delete(`/banners/${id}`);
  },

  // Dashboard & Analytics
  getDashboard(params = {}) {
    return http.get('/dashboard', { params });
  },
  getReports(params = {}) {
    return http.get('/reports', { params });
  },

  // Orders, Bulk Orders & KDS
  getOrders(params = {}) {
    return http.get('/orders', { params });
  },
  getMyOrders() {
    return http.get('/my-orders');
  },
  quoteOrder(payload) {
    return http.post('/orders/quote', payload);
  },
  createOrder(payload) {
    return http.post('/orders', payload);
  },
  verifyOrderPayment(orderId, payload) {
    return http.post(`/orders/${orderId}/verify-payment`, payload);
  },
  updateOrderStatus(orderId, payload) {
    return http.patch(`/orders/${orderId}/status`, payload);
  },
  assignDelivery(orderId, payload) {
    return http.patch(`/orders/${orderId}/delivery`, payload);
  },
  processRefund(orderId, payload) {
    return http.post(`/orders/${orderId}/refund`, payload);
  },
  submitOrderFeedback(orderId, payload) {
    return http.post(`/my-orders/${orderId}/feedback`, payload);
  },
  trackOrder(orderNumberOrPhone) {
    return http.get(`/orders/track/${encodeURIComponent(orderNumberOrPhone)}`);
  },
  createBulkOrder(payload) {
    return http.post('/bulk-orders', payload);
  },
  getBulkOrders() {
    return http.get('/bulk-orders');
  },
  updateBulkOrder(id, payload) {
    return http.patch(`/bulk-orders/${id}`, payload);
  },

  // Menu & Categories
  getMenu(params = {}) {
    return http.get('/menu', { params });
  },
  createProduct(payload) {
    return http.post('/menu/products', payload);
  },
  updateProduct(id, payload) {
    return http.patch(`/menu/products/${id}`, payload);
  },
  deleteProduct(id) {
    return http.delete(`/menu/products/${id}`);
  },
  bulkUpdatePrices(payload) {
    return http.post('/menu/bulk-price', payload);
  },
  createCategory(payload) {
    return http.post('/menu/categories', payload);
  },
  updateCategory(id, payload) {
    return http.patch(`/menu/categories/${id}`, payload);
  },
  deleteCategory(id) {
    return http.delete(`/menu/categories/${id}`);
  },

  // Inventory & Recipes
  getInventory() {
    return http.get('/inventory');
  },
  createIngredient(payload) {
    return http.post('/inventory/ingredients', payload);
  },
  updateIngredient(id, payload) {
    return http.patch(`/inventory/ingredients/${id}`, payload);
  },
  purchaseStock(payload) {
    return http.post('/inventory/purchase', payload);
  },
  adjustStock(payload) {
    return http.post('/inventory/adjust', payload);
  },
  saveRecipe(payload) {
    return http.post('/inventory/recipes', payload);
  },

  // Social Stories & Community Posts
  getStories() {
    return http.get('/stories');
  },
  createStory(payload) {
    return http.post('/stories', payload);
  },
  adminGetStories() {
    return http.get('/admin/stories');
  },
  moderateStory(id, payload) {
    return http.patch(`/admin/stories/${id}/moderate`, payload);
  },
  getPosts(params = {}) {
    return http.get('/posts', { params });
  },
  createPost(payload) {
    return http.post('/posts', payload);
  },
  likePost(id, payload = {}) {
    return http.post(`/posts/${id}/like`, payload);
  },
  commentPost(id, payload) {
    return http.post(`/posts/${id}/comment`, payload);
  },
  adminGetPosts() {
    return http.get('/admin/posts');
  },
  moderatePost(id, payload) {
    return http.patch(`/admin/posts/${id}/moderate`, payload);
  },

  // Social Media Manager (20 Platforms)
  getSocialAccounts() {
    return http.get('/social/accounts');
  },
  createSocialPost(payload) {
    return http.post('/social/posts', payload);
  },

  // Customers (CRM)
  getCustomers(params = {}) {
    return http.get('/customers', { params });
  },
  createCustomer(payload) {
    return http.post('/customers', payload);
  },
  addCustomerFeedback(id, payload) {
    return http.post(`/customers/${id}/feedback`, payload);
  },

  // Staff, RBAC & Super Admin
  getOperationsSummary() {
    return http.get('/operations/summary');
  },
  getStaff() {
    return http.get('/staff');
  },
  createEmployee(payload) {
    return http.post('/staff', payload);
  },
  updateEmployee(id, payload) {
    return http.patch(`/staff/${id}`, payload);
  },
  markAttendance(payload) {
    return http.post('/staff/attendance', payload);
  },
  updateRolePermissions(roleName, permissions) {
    return http.patch(`/staff/roles/${encodeURIComponent(roleName)}`, { permissions });
  },
  getSuperAdminOverview() {
    return http.get('/super-admin/overview');
  },
  upsertRole(payload) {
    return http.post('/super-admin/roles', payload);
  },
  updateUserAccess(userId, payload) {
    return http.patch(`/super-admin/users/${userId}`, payload);
  },

  // Suppliers
  getSuppliers() {
    return http.get('/suppliers');
  },
  createSupplier(payload) {
    return http.post('/suppliers', payload);
  },
  updateSupplier(id, payload) {
    return http.patch(`/suppliers/${id}`, payload);
  },

  // Coupons
  getCoupons() {
    return http.get('/coupons');
  },
  createCoupon(payload) {
    return http.post('/coupons', payload);
  },
  toggleCoupon(id, isActive) {
    return http.patch(`/coupons/${id}`, { isActive });
  },
  deleteCoupon(id) {
    return http.delete(`/coupons/${id}`);
  },
  validateCoupon(payload) {
    return http.post('/coupons/validate', payload);
  },

  // Finance & Expenses
  getFinance(params = {}) {
    return http.get('/finance', { params });
  },
  createExpense(payload) {
    return http.post('/finance/expenses', payload);
  },
  deleteExpense(id) {
    return http.delete(`/finance/expenses/${id}`);
  },

  // Integrations & Notifications
  getIntegrations() {
    return http.get('/integrations');
  },
  updateIntegration(key, payload) {
    return http.patch(`/integrations/${key}`, payload);
  },
  syncIntegration(key) {
    return http.post(`/integrations/${key}/sync`);
  },
  getNotifications() {
    return http.get('/notifications');
  },
  markNotificationRead(id) {
    return http.patch(`/notifications/${id}/read`);
  },
  markAllNotificationsRead() {
    return http.patch('/notifications/read-all');
  },
};

export const Api = erpApi;
export default erpApi;