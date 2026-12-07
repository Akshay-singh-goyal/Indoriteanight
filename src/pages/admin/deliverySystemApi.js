import { erpApi } from '../../services/api';

function getApiBaseCandidates() {
  const raw =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    'http://localhost:5000/api';
  const trimmed = String(raw).replace(/\/+$/, '');
  const baseWithApi = trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
  const candidates = [baseWithApi];
  if (!baseWithApi.endsWith('/erp')) {
    candidates.push(`${baseWithApi}/erp`);
  }
  return candidates;
}

function getAuthToken() {
  const keys = ['token', 'ck_token', 'authToken', 'adminToken', 'erp_token'];
  for (const k of keys) {
    try {
      const val = localStorage.getItem(k);
      if (val) return val;
    } catch {
      // ignore storage access issues
    }
  }
  return '';
}

async function requestWithFallback(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const bases = getApiBaseCandidates();
  let lastError = null;

  for (const base of bases) {
    try {
      const res = await fetch(`${base}${path}`, { ...options, headers });
      if (res.status === 404) {
        lastError = new Error(`Endpoint not found at ${base}${path}`);
        continue;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || `Request failed (${res.status})`);
      }
      return data;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Delivery Partner API request failed');
}

export const deliverySystemApi = {
  async getAllPartners(onlineOnly = false) {
    if (erpApi?.getDeliveryPartners) {
      return erpApi.getDeliveryPartners({ onlineOnly });
    }
    const qs = onlineOnly ? '?onlineOnly=true' : '';
    return requestWithFallback(`/delivery-partners${qs}`, { method: 'GET' });
  },

  async assignOrderToPartner({ orderId, partnerId, riderPayout }) {
    if (erpApi?.assignDeliveryPartnerOrder) {
      return erpApi.assignDeliveryPartnerOrder({ orderId, partnerId, riderPayout });
    }
    return requestWithFallback('/delivery-partners/assign-order', {
      method: 'POST',
      body: JSON.stringify({ orderId, partnerId, riderPayout }),
    });
  },

  async getPartnerDashboard(partnerId) {
    if (erpApi?.getDeliveryPartnerDashboard) {
      return erpApi.getDeliveryPartnerDashboard(partnerId);
    }
    return requestWithFallback(`/delivery-partners/${partnerId}/dashboard`, {
      method: 'GET',
    });
  },

  async togglePartnerStatus(partnerId, isOnline) {
    if (erpApi?.updateDeliveryPartnerStatus) {
      return erpApi.updateDeliveryPartnerStatus(partnerId, isOnline);
    }
    return requestWithFallback(`/delivery-partners/${partnerId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isOnline }),
    });
  },

  async getNotices() {
    if (erpApi?.getDeliveryNotices) {
      return erpApi.getDeliveryNotices();
    }
    return requestWithFallback('/delivery-notices', { method: 'GET' });
  },

  async createNotice(payload) {
    if (erpApi?.createDeliveryNotice) {
      return erpApi.createDeliveryNotice(payload);
    }
    return requestWithFallback('/delivery-notices', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteNotice(id) {
    if (erpApi?.deleteDeliveryNotice) {
      return erpApi.deleteDeliveryNotice(id);
    }
    return requestWithFallback(`/delivery-notices/${id}`, {
      method: 'DELETE',
    });
  },
};