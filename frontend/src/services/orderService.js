import { TOKEN_STORAGE_KEY } from "./api";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api";

async function request(endpoint, options = {}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Terjadi kesalahan pada server.");
  }

  return data;
}

export const orderApi = {
  getAll: () => request("/orders"),

  getNotifications: () => request("/orders/notifications"),

  getCatalog: () => request("/orders/catalog"),

  extractOrderChat: (rawChat) =>
    request("/ai/extract-orders", {
      method: "POST",
      body: JSON.stringify({ raw_chat: rawChat }),
    }),

  getById: (id) => request(`/orders/${encodeURIComponent(id)}`),

  predictDuration: (id) =>
    request(`/orders/${encodeURIComponent(id)}/prediction`, { method: "POST" }),

  create: (payload) =>
    request("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (id, payload) =>
    request(`/orders/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

updateStatus: (id, status, notes = "") =>
    request(`/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, notes }),
    }),

  recordPayment: (id, payload) =>
    request(`/orders/${encodeURIComponent(id)}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  rejectPayment: (id, paymentId, reason) =>
    request(`/orders/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    }),

  delete: (id) =>
    request(`/orders/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
