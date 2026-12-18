import { TOKEN_STORAGE_KEY } from "./api";

const RAW_API_URL =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

const API_URL = RAW_API_URL.replace(/\/api\/?$/, "");

function authHeaders(extraHeaders = {}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}

export async function createDocumentApi(payload) {
  const { order } = payload;

  const response = await fetch(`${API_URL}/api/documents`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      document_number: payload.document_number,
      order_id: order.dbId || order.id,
      order_code: order.id,
      customer_name: order.customer,
      contact_person: order.contact,
      phone: order.phone,
      address: order.address,
      product_name: order.productName,
      product_description: `${order.method || "Sablon"} • ${order.color || ""} • ${order.sizes || ""}`,
      quantity: order.quantity,
      unit_price: Math.round(
        (order.subtotal || order.total) / (order.quantity || 1)
      ),
      subtotal: order.subtotal || order.total,
      discount: order.discount || 0,
      total_order: order.total,
      dp_paid: order.dpPaid || 0,
      total_paid: order.totalPaid ?? order.dpPaid ?? 0,
      type: payload.type,
      issue_date: payload.issue_date,
      due_date: payload.due_date,
      notes: payload.notes,
      include_signature: payload.include_signature ?? true,
      include_stamp: payload.include_stamp ?? true,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Gagal menerbitkan dokumen");
  }

  return data;
}

export async function downloadDocumentPdfApi(
  documentId,
  documentNumber,
  includeSignature = true,
  includeStamp = true
) {
  const params = new URLSearchParams({
    include_signature: String(includeSignature),
    include_stamp: String(includeStamp),
  });

  const response = await fetch(
    `${API_URL}/api/documents/${documentId}/download?${params.toString()}`,
    { headers: authHeaders() }
  );
  if (!response.ok) {
    throw new Error("Gagal mengunduh file PDF dari server");
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${documentNumber}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function getDocumentsApi() {
  const response = await fetch(`${API_URL}/api/documents`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Gagal mengambil daftar dokumen");
  }
  return response.json();
}

export async function deleteDocumentApi(documentId) {
  const response = await fetch(`${API_URL}/api/documents/${documentId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Gagal menghapus dokumen");
  }
  return data;
}
