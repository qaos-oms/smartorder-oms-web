const orderService = require('../services/orderService');

const DB_TO_UI_STATUS = {
  DRAFT: "Quotation",
  QUOTATION: "Quotation",
  QUOTATION_SENT: "Quotation",
  WAITING_DP: "Menunggu DP",
  DP_PENDING: "Menunggu DP",
  IN_PRODUCTION: "Produksi",
  PRODUCTION: "Produksi",
  READY_TO_SHIP: "Siap Dikirim",
  READY: "Siap Dikirim",
  COMPLETED: "Selesai",
  DONE: "Selesai",
};

const UI_TO_DB_STATUS = {
  Quotation: "QUOTATION",
  "Menunggu DP": "WAITING_DP",
  Produksi: "IN_PRODUCTION",
  "Siap Dikirim": "READY_TO_SHIP",
  Selesai: "COMPLETED",
};

function mapDbStatusToUi(dbStatus) {
  if (!dbStatus) return "Quotation";
  return DB_TO_UI_STATUS[String(dbStatus).toUpperCase()] || dbStatus;
}

function mapUiStatusToDb(uiStatus) {
  if (!uiStatus) return "QUOTATION";
  return UI_TO_DB_STATUS[uiStatus] || String(uiStatus).toUpperCase();
}

function parseDateForDisplay(dateInput) {
  if (dateInput instanceof Date) return new Date(dateInput.getTime());
  const dateOnly =
    typeof dateInput === "string" && dateInput.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(dateInput);
}

function formatDateId(dateInput) {
  if (!dateInput) return "-";
  const d = parseDateForDisplay(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function parseDateInputToIso(dateStr) {
  if (!dateStr) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return dateStr.trim();
  }
  const months = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    mei: "05",
    may: "05",
    jun: "06",
    jul: "07",
    agt: "08",
    agu: "08",
    aug: "08",
    sep: "09",
    okt: "10",
    oct: "10",
    nov: "11",
    des: "12",
    dec: "12",
  };
  const parts = dateStr.trim().split(/\s+/);
  if (parts.length === 3) {
    const day = parts[0].padStart(2, "0");
    const month = months[parts[1].toLowerCase().slice(0, 3)];
    const year = parts[2];
    if (month && /^\d{4}$/.test(year)) {
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function formatSizeBreakdown(sizeBreakdown) {
  if (!sizeBreakdown || typeof sizeBreakdown !== "object") return "-";
  const entries = Object.entries(sizeBreakdown)
    .map(([sz, info]) => {
      const qty = typeof info === "object" && info !== null ? info.qty : info;
      return qty ? `${sz} (${qty})` : null;
    })
    .filter(Boolean);
  return entries.length > 0 ? entries.join(", ") : "-";
}

function parseSizesTextToJson(sizesText) {
  if (!sizesText || typeof sizesText !== "string") return null;
  const result = {};
  const parts = sizesText.split(",");
  let totalQty = 0;

  for (const part of parts) {
    const match = part.trim().match(/^([A-Za-z0-9\s]+?)\s*\((\d+)\)$/);
    if (match) {
      const sz = match[1].trim();
      const qty = parseInt(match[2], 10);
      if (!Number.isNaN(qty) && qty > 0) {
        result[sz] = { qty, surcharge: 0 };
        totalQty += qty;
      }
    }
  }

  return Object.keys(result).length > 0 ? { breakdown: result, totalQty } : null;
}

function getSleeveDescription(sleeveType) {
  const s = (sleeveType || "").toLowerCase();
  if (s.includes("short")) return "Lengan Pendek";
  if (s.includes("long")) return "Lengan Panjang";
  if (s.includes("raglan")) return "Lengan Raglan";
  return "";
}

function extractSavedMethodAndCustomPos(customPrintNotes) {
  if (!customPrintNotes || typeof customPrintNotes !== "string") {
    return { savedMethod: null, savedCustomPos: null };
  }
  const segments = customPrintNotes.split("|").map((s) => s.trim());
  let savedMethod = null;
  let savedCustomPos = null;
  let savedSourceColor = null;

  for (const seg of segments) {
    if (seg.toLowerCase().startsWith("metode:")) {
      savedMethod = seg.slice(7).trim();
    } else if (seg.toLowerCase().startsWith("posisi kustom:")) {
      savedCustomPos = seg.slice(14).trim();
    } else if (seg.toLowerCase().startsWith("warna sumber:")) {
      savedSourceColor = seg.slice(13).trim();
    }
  }

  return { savedMethod, savedCustomPos, savedSourceColor };
}

function groupOrderItemsForView(items = []) {
  const groups = new Map();

  for (const it of items) {
    const key = [
      it.product_id ?? "",
      it.material_id ?? "",
      it.color_id ?? "",
      it.sleeve_type_id ?? "",
      it.print_config_id ?? "",
      it.print_position ?? "",
      it.custom_print_notes ?? "",
      Boolean(it.is_custom),
    ].join("|");

    const qty = Number(it.total_qty ?? it.quantity) || 0;
    const lineTotal = Number(it.line_total) || 0;
    const unitPrice = it.unit_price != null ? Number(it.unit_price) : null;

    if (!groups.has(key)) {
      const sizeBreakdown = {};
      if (it.size_breakdown && typeof it.size_breakdown === "object") {
        for (const [sz, info] of Object.entries(it.size_breakdown)) {
          const szQty = typeof info === "object" && info !== null ? Number(info.qty) || 0 : Number(info) || 0;
          if (szQty > 0) {
            sizeBreakdown[sz] = { qty: szQty, surcharge: 0 };
          }
        }
      } else if (it.size_code && qty > 0) {
        sizeBreakdown[it.size_code] = { qty, surcharge: 0 };
      }

      groups.set(key, {
        ...it,
        row_ids: it.id ? [it.id] : [],
        size_breakdown: sizeBreakdown,
        size_unit_prices: it.size_code && unitPrice != null ? { [it.size_code]: unitPrice } : {},
        total_qty: qty,
        quantity: qty,
        line_total: lineTotal,
        _distinctPrices: unitPrice != null ? new Set([unitPrice]) : new Set(),
      });
      continue;
    }

    const group = groups.get(key);
    if (it.id) group.row_ids.push(it.id);
    if (it.size_code && unitPrice != null) {
      group.size_unit_prices[it.size_code] = unitPrice;
      group._distinctPrices.add(unitPrice);
    }

    if (it.size_breakdown && typeof it.size_breakdown === "object") {
      for (const [sz, info] of Object.entries(it.size_breakdown)) {
        const szQty = typeof info === "object" && info !== null ? Number(info.qty) || 0 : Number(info) || 0;
        if (szQty > 0) {
          const prevQty = Number(group.size_breakdown[sz]?.qty) || 0;
          group.size_breakdown[sz] = { qty: prevQty + szQty, surcharge: 0 };
        }
      }
    } else if (it.size_code && qty > 0) {
      const prevQty = Number(group.size_breakdown[it.size_code]?.qty) || 0;
      group.size_breakdown[it.size_code] = { qty: prevQty + qty, surcharge: 0 };
    }

    group.total_qty += qty;
    group.quantity += qty;
    group.line_total += lineTotal;
    if (!group.price_override_reason && it.price_override_reason) {
      group.price_override_reason = it.price_override_reason;
    }
  }

  return Array.from(groups.values(), (group) => {
    const distinct = group._distinctPrices;
    const uniformPrice = distinct.size === 1 ? [...distinct][0] : null;
    const cleaned = { ...group, unit_price: uniformPrice };
    delete cleaned._distinctPrices;
    return cleaned;
  });
}

function buildOrderViewModel(row, items = [], payments = [], statusLogs = []) {
  const groupedItems = groupOrderItemsForView(items);
  const primaryItem = groupedItems[0] || {};
  const totalQty =
    groupedItems.reduce((sum, it) => sum + (Number(it.total_qty) || 0), 0) ||
    Number(primaryItem.total_qty) ||
    0;
  const combinedSizes = groupedItems.reduce((combined, item) => {
    if (item.size_breakdown && typeof item.size_breakdown === "object") {
      for (const [sizeCode, sizeData] of Object.entries(item.size_breakdown)) {
        const current = combined[sizeCode] || {};
        const next = typeof sizeData === "object" && sizeData !== null
          ? sizeData
          : { qty: Number(sizeData) || 0, surcharge: 0 };
        combined[sizeCode] = {
          ...next,
          qty: (Number(current.qty) || 0) + (Number(next.qty) || 0),
        };
      }
    }
    return combined;
  }, {});

  const productBaseName = primaryItem.product_name || "Produk Custom";
  const materialName = primaryItem.material || "";
  const fullProductName = materialName
    ? `${productBaseName} ${materialName}`
    : productBaseName;

  const sleeveType = primaryItem.sleeve_type || "None";
  const printCode = primaryItem.print_code || "A.custom";

  const { savedMethod, savedCustomPos, savedSourceColor } = extractSavedMethodAndCustomPos(
    primaryItem.custom_print_notes
  );
  const colorName = primaryItem.color_name || savedSourceColor || "Standar";
  const customMethod =
    savedMethod || primaryItem.custom_method || "Sablon DTF";

  const productSummary =
    groupedItems.length > 1
      ? `${productBaseName} • ${colorName} • ${totalQty} pcs (+${groupedItems.length - 1} item)`
      : `${productBaseName} • ${colorName} • ${totalQty} pcs`;

  const subtotal = Number(row.subtotal_amount ?? row.subtotal) || 0;
  const discount = Number(row.discount_amount) || 0;
  const additionalCost = Number(row.additional_cost) || 0;
  const total = Number(row.total_amount) || Math.max(0, subtotal - discount) + additionalCost;

  const verifiedPayments = payments.filter(
    (p) => String(p.status).toUpperCase() === "VERIFIED"
  );
  const totalPaid = verifiedPayments.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );
  const dpPaid = verifiedPayments
    .filter((payment) => String(payment.payment_stage).toUpperCase() === "DP")
    .reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
  const uiStatus = mapDbStatusToUi(row.status);

  const aiDaysValue = Number(row.ai_predicted_days);
  const aiDays =
    row.ai_predicted_days == null ||
    row.ai_predicted_days === "" ||
    !Number.isFinite(aiDaysValue)
      ? null
      : aiDaysValue;
  const orderDateObj = row.order_date ? parseDateForDisplay(row.order_date) : new Date();
  const aiFinishObj = row.ai_estimated_completion_date
    ? parseDateForDisplay(row.ai_estimated_completion_date)
    : aiDays !== null ? new Date(orderDateObj) : null;
  if (aiFinishObj && !row.ai_estimated_completion_date) aiFinishObj.setDate(aiFinishObj.getDate() + aiDays);

  let aiDiffText = aiDays !== null ? "Sesuai jadwal deadline" : "Prediksi belum tersedia";
  if (aiFinishObj && (row.deadline ?? row.deadline_date)) {
    const deadlineObj = parseDateForDisplay(row.deadline ?? row.deadline_date);
    const diffDays = Math.round(
      (Date.UTC(deadlineObj.getFullYear(), deadlineObj.getMonth(), deadlineObj.getDate()) -
        Date.UTC(aiFinishObj.getFullYear(), aiFinishObj.getMonth(), aiFinishObj.getDate())) /
        (1000 * 60 * 60 * 24)
    );
    if (diffDays > 0) {
      aiDiffText = `${diffDays} hari sebelum deadline`;
    } else if (diffDays === 0) {
      aiDiffText = "Tepat pada hari deadline";
    } else {
      aiDiffText = `${Math.abs(diffDays)} hari melewati deadline`;
    }
  }

  return {
    dbId: row.id,
    id: row.order_number ?? row.order_code,
    date: formatDateId(row.order_date),
    createdAt: formatDateId(row.created_at),
    rawOrderDate: row.order_date,
    customer: row.customer_institution || row.customer_name || "-",
    customerName: row.customer_name || "-",
    company: row.customer_institution || "-",
    contact: row.customer_name || "-",
    phone: row.customer_whatsapp ?? row.customer_phone ?? "-",
    address: row.shipping_address || "-",
    product: productSummary,
    productName: fullProductName,
    method: customMethod,
    color: colorName,
    sleeveType,
    sleeveDesc: getSleeveDescription(sleeveType),
    sizes: formatSizeBreakdown(combinedSizes),
    printPosition: printCode,
    customPosition:
      printCode === "A.custom"
        ? savedCustomPos ||
          primaryItem.print_details ||
          "posisi kustom lainnya"
        : primaryItem.print_details || `Katalog Posisi ${printCode}`,
    quantity: totalQty,
    notes: row.notes || primaryItem.production_notes || "-",
    subtotal,
    discount,
    additionalCost,
    discountNote: "",
    total,
    dpPaid,
    totalPaid,
    remainingPayment: Math.max(0, total - totalPaid),
    status: uiStatus,
    deadline: formatDateId(row.deadline ?? row.deadline_date),
    rawDeadline: row.deadline ?? row.deadline_date,
    aiEstimationDays: aiDays,
    aiFinishDate: aiFinishObj ? formatDateId(aiFinishObj) : "-",
    aiDiffText,
    aiModelVersion: row.ai_model_version || "",
    aiPredictionTotalQuantity: Number(row.ai_prediction_total_quantity) || 0,
    aiPredictionStatus: row.ai_prediction_status || (aiDays ? "COMPLETED" : "PENDING"),
    aiPredictionMessage: row.ai_prediction_message || "",
    aiQueueLoad: aiDays ? `Model ${row.ai_model_version || "AI"} · ${Number(row.ai_prediction_total_quantity) || totalQty} pcs dianalisis` : "Belum tersedia",
    items: groupedItems,
    payments,
    statusLogs: statusLogs.map((log) => ({
      id: log.id,
      fromStatus: mapDbStatusToUi(log.from_status),
      toStatus: mapDbStatusToUi(log.to_status),
      notes: log.notes,
      changedAt: formatDateId(log.created_at),
    })),
  };
}

const getOrderCatalog = async (req, res) => {
  try {
    return res.json(await orderService.getOrderCatalog());
  } catch (err) {
    console.error("Error getOrderCatalog:", err);
    return res.status(500).json({ message: "Gagal mengambil master katalog produk." });
  }
};

const createOrder = async (req, res) => {
  try {
    const orderId = await orderService.createOrder(req.body || {});
    const detail = await orderService.getOrderById(orderId);
    if (!detail) throw new Error("Pesanan tersimpan tetapi gagal dimuat ulang.");
    return res.status(201).json(buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs));
  } catch (err) {
    console.error("Error createOrder:", err);
    return res.status(err.status || 500).json({ message: err.message || "Gagal membuat pesanan." });
  }
};

const getAllOrders = async (req, res) => {
  try {
    const rows = await orderService.getOrderListRows();
    return res.json(rows.map(({ order, items, payments }) => buildOrderViewModel(order, items, payments)));
  } catch (err) {
    console.error("Error getAllOrders:", err);
    return res.status(500).json({ message: "Gagal mengambil daftar pesanan." });
  }
};

const getDeadlineNotifications = async (req, res) => {
  try {
    return res.json(await orderService.getDeadlineNotifications());
  } catch (err) {
    console.error("Error getDeadlineNotifications:", err);
    return res.status(500).json({ message: "Gagal mengambil notifikasi deadline." });
  }
};

const getOrderById = async (req, res) => {
  try {
    const detail = await orderService.getOrderById(req.params.id);
    if (!detail) return res.status(404).json({ message: "Pesanan tidak ditemukan." });
    return res.json(buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs));
  } catch (err) {
    console.error("Error getOrderById:", err);
    return res.status(500).json({ message: "Gagal mengambil detail pesanan." });
  }
};

const predictOrderDuration = async (req, res) => {
  try {
    const result = await orderService.predictOrderDuration(req.params.id);
    const detail = result.detail;
    return res.json({
      status: result.status,
      message: result.message || "",
      order: buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs),
    });
  } catch (err) {
    console.error("Error predicting order duration:", err.message);
    return res.status(err.status || 500).json({ message: err.message || "Prediksi pesanan gagal." });
  }
};

// PATCH /api/orders/:id/status
const updateOrderStatus = async (req, res) => {
  try {
    const { status, notes } = req.body || {};
    if (!status) return res.status(400).json({ message: "Status baru wajib diisi." });
    const orderId = await orderService.updateOrderStatus(req.params.id, mapUiStatusToDb(status), notes);
    const detail = await orderService.getOrderById(orderId);
    return res.json(buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs));
  } catch (err) {
    console.error("Error updateOrderStatus:", err);
    return res.status(err.status || 500).json({ message: err.message || "Gagal memperbarui status pesanan." });
  }
};

const createOrderPayment = async (req, res) => {
  try {
    const orderId = await orderService.recordOrderPayment(req.params.id, req.body || {});
    const detail = await orderService.getOrderById(orderId);
    return res.status(201).json(buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs));
  } catch (err) {
    console.error("Error recording order payment:", err);
    return res.status(err.status || 500).json({ message: err.message || "Gagal mencatat pembayaran." });
  }
};

const rejectOrderPayment = async (req, res) => {
  try {
    const orderId = await orderService.rejectOrderPayment(
      req.params.id,
      req.params.paymentId,
      req.body?.reason
    );
    const detail = await orderService.getOrderById(orderId);
    return res.json(buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs));
  } catch (err) {
    console.error("Error rejecting order payment:", err);
    return res.status(err.status || 500).json({ message: err.message || "Gagal mengoreksi pembayaran." });
  }
};

const updateOrderDetails = async (req, res) => {
  try {
    const orderId = await orderService.updateOrderDetails(req.params.id, req.body || {});
    const detail = await orderService.getOrderById(orderId);
    return res.json(buildOrderViewModel(detail.order, detail.items, detail.payments, detail.logs));
  } catch (err) {
    console.error("Error updateOrderDetails:", err);
    return res.status(err.status || 500).json({ message: err.message || "Gagal menyimpan perubahan pesanan." });
  }
};

const deleteOrder = async (req, res) => {
  try {
    const deleted = await orderService.deleteOrder(req.params.id);
    return res.json({
      message: "Pesanan berhasil dihapus.",
      id: deleted.order_number || deleted.id,
    });
  } catch (err) {
    console.error("Error deleteOrder:", err);
    return res
      .status(err.status || 500)
      .json({ message: err.message || "Gagal menghapus pesanan." });
  }
};

module.exports = {
  createOrder,
  getAllOrders,
  getDeadlineNotifications,
  getOrderCatalog,
  getOrderById,
  predictOrderDuration,
  updateOrderStatus,
  createOrderPayment,
  rejectOrderPayment,
  updateOrderDetails,
  deleteOrder,
};
