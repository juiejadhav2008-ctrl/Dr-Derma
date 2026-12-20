const API_ORIGIN = ((import.meta as any).env?.VITE_API_ORIGIN || '').replace(/\/$/, '');
const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || (API_ORIGIN ? `${API_ORIGIN}/api` : '/api')).replace(/\/$/, '');

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return API_ORIGIN ? `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

/** FastAPI sends a string for app errors and a list of {msg} objects for invalid fields. */
function errorMessage(err: any, fallback: string): string {
  if (typeof err?.detail === 'string') return err.detail;
  if (Array.isArray(err?.detail) && err.detail.length > 0) {
    return err.detail
      .map((d: any) => {
        const field = String(d?.loc?.[d.loc.length - 1] ?? '').replace(/_/g, ' ');
        const msg = String(d?.msg ?? 'Invalid value').replace(/^Value error, /, '');
        return field ? `${field.charAt(0).toUpperCase()}${field.slice(1)}: ${msg}` : msg;
      })
      .join('. ');
  }
  return fallback;
}

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('dermavision_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export const api = {
  // Auth
  async register(data: any) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Registration failed'));
    }
    return res.json();
  },

  async login(data: any) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Login failed'));
    }
    return res.json();
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Not authenticated');
    return res.json();
  },

  async getAuthConfig(): Promise<{ password_reset_enabled: boolean }> {
    const res = await fetch(`${API_BASE}/auth/config`);
    if (!res.ok) throw new Error('Failed to load login options');
    return res.json();
  },

  async forgotPassword(email: string) {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Could not request a reset code'));
    }
    return res.json();
  },

  async resetPassword(token: string, new_password: string) {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, new_password })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Reset failed'));
    }
    return res.json();
  },

  // Users
  async updateProfile(updates: any) {
    const res = await fetch(`${API_BASE}/users/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error('Failed to update profile');
    return res.json();
  },

  // Scans
  async getScans() {
    const res = await fetch(`${API_BASE}/scans`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch scans');
    return res.json();
  },

  async getScan(id: number) {
    const res = await fetch(`${API_BASE}/scans/${id}`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch scan details');
    return res.json();
  },

  async analyzeScan(formData: FormData) {
    const token = localStorage.getItem('dermavision_token');
    const res = await fetch(`${API_BASE}/scans/analyze`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: formData
    });
    if (res.status === 413) {
      throw new Error('These photos are too large to upload. Please use fewer or smaller photos.');
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Scan analysis failed'));
    }
    return res.json();
  },

  /** Lets the server load its face model early. Failure is harmless: the scan loads it instead. */
  async warmUpAnalysis() {
    await fetch(`${API_BASE}/scans/warmup`, { method: 'POST', headers: getAuthHeaders() }).catch(() => {});
  },

  async createMockScan() {
    const res = await fetch(`${API_BASE}/scans/mock`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to generate mock scan');
    return res.json();
  },

  async deleteScan(id: number) {
    const res = await fetch(`${API_BASE}/scans/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Failed to delete scan'));
    }
    return res.json();
  },

  async deleteAllScans() {
    const res = await fetch(`${API_BASE}/scans`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Failed to delete scan history'));
    }
    return res.json();
  },

  async deleteAccount(password: string, confirm_text: string) {
    const res = await fetch(`${API_BASE}/users/profile`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      body: JSON.stringify({ password, confirm_text })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(errorMessage(err, 'Failed to delete account'));
    }
    return res.json();
  },

  // Recommendations & Routines
  async getLatestRecommendations() {
    const res = await fetch(`${API_BASE}/recommendations/latest`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch recommendations');
    return res.json();
  },

  async getRoutine() {
    const res = await fetch(`${API_BASE}/recommendations/routine`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch routine');
    return res.json();
  },

  // Chatbot
  async sendChatMessage(message: string, scan_id?: number) {
    const res = await fetch(`${API_BASE}/chatbot/message`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ message, scan_id })
    });
    if (!res.ok) throw new Error('Failed to send message');
    return res.json();
  },

  // Reports
  async getReportHtml(scan_id: number) {
    const res = await fetch(`${API_BASE}/reports/${scan_id}/html`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to load report');
    return res.text();
  },

  async downloadScansCsv() {
    const token = localStorage.getItem('dermavision_token');
    const res = await fetch(`${API_BASE}/reports/export/csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.blob();
  },

  // Admin & Feedback
  async getAnalytics() {
    const res = await fetch(`${API_BASE}/admin/analytics`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch analytics');
    return res.json();
  },

  async getAllUsers() {
    const res = await fetch(`${API_BASE}/admin/users`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch users');
    return res.json();
  },

  async submitFeedback(rating: number, message: string) {
    const res = await fetch(`${API_BASE}/admin/feedback`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ rating, message })
    });
    if (!res.ok) throw new Error('Failed to submit feedback');
    return res.json();
  },

  async getFeedbackList() {
    const res = await fetch(`${API_BASE}/admin/feedback`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch feedback');
    return res.json();
  }
};
