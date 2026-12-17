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
    throw new Error(data.message || "Terjadi kesalahan pada server katalog.");
  }

  return data;
}

export const catalogApi = {
  getAll: () => request("/catalog"),

  createProduct: (payload) =>
    request("/catalog/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProduct: (id, payload) =>
    request(`/catalog/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteProduct: (id) =>
    request(`/catalog/products/${id}`, {
      method: "DELETE",
    }),

  addPrintConfig: (productId, payload) =>
    request(`/catalog/products/${productId}/print-configs`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deletePrintConfig: (productId, printConfigId) =>
    request(`/catalog/products/${productId}/print-configs/${printConfigId}`, {
      method: "DELETE",
    }),

  saveColor: (payload) =>
    request("/catalog/colors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteColor: (id) =>
    request(`/catalog/colors/${id}`, {
      method: "DELETE",
    }),
};
