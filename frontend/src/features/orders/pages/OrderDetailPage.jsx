import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Pencil,
  FileText,
  Phone,
  Building2,
  MapPin,
  Package,
  Clock,
  Sparkles,
  Check,
  Circle,
  ArrowRight,
  X,
  Receipt,
} from "lucide-react";
import { motion } from "framer-motion";
import PageTransition from "../../../components/common/PageTransition";
import { item } from "../../../components/common/pageTransitionVariants";
import ActionFeedbackModal from "../../../components/common/ActionFeedbackModal";
import CreateDocumentModal from "../../documents/components/createDocumentModal";
import EditOrderModal from "../components/EditOrderModal";
import {
  getDocumentsApi,
  createDocumentApi,
  downloadDocumentPdfApi,
} from "../../../services/documentService";
import { orderApi } from "../../../services/orderService";
import "../../../styles/css/order-detail.css";

const STATUS_STEPS = [
  { key: "Quotation", title: "Quotation diterbitkan", desc: "Penawaran harga disetujui" },
  { key: "Menunggu DP", title: "Pembayaran DP diverifikasi", desc: "Minimal DP 50% tercatat" },
  { key: "Produksi", title: "Proses produksi", desc: "Sedang dikerjakan tim produksi" },
  { key: "Siap Dikirim", title: "Siap dikirim", desc: "QC selesai, siap pengiriman" },
  { key: "Selesai", title: "Pesanan selesai", desc: "Barang diterima & pelunasan beres" },
];

const formatCurrency = (value) =>
  new Intl.NumberFormat("id-ID").format(value || 0);

function formatSizeBreakdown(sizeBreakdown) {
  if (!sizeBreakdown || typeof sizeBreakdown !== "object") return "-";
  const entries = Object.entries(sizeBreakdown)
    .map(([sz, info]) => {
      const qty =
        typeof info === "object" && info !== null ? Number(info.qty) : Number(info);
      return qty > 0 ? `${sz} (${qty})` : null;
    })
    .filter(Boolean);
  return entries.length > 0 ? entries.join(", ") : "-";
}

function getSleeveDescription(sleeveType) {
  const s = String(sleeveType || "").toLowerCase();
  if (s.includes("short")) return "Lengan Pendek";
  if (s.includes("long")) return "Lengan Panjang";
  if (s.includes("raglan")) return "Lengan Raglan";
  return "";
}

function parseItemPrintNotes(customPrintNotes) {
  if (!customPrintNotes || typeof customPrintNotes !== "string") {
    return { savedMethod: null, savedCustomPos: null, savedSourceColor: null };
  }
  const segments = customPrintNotes.split("|").map((s) => s.trim());
  let savedMethod = null;
  let savedCustomPos = null;
  let savedSourceColor = null;

  for (const seg of segments) {
    const lower = seg.toLowerCase();
    if (lower.startsWith("metode:")) {
      savedMethod = seg.slice(7).trim();
    } else if (lower.startsWith("posisi kustom:")) {
      savedCustomPos = seg.slice(14).trim();
    } else if (lower.startsWith("warna sumber:")) {
      savedSourceColor = seg.slice(13).trim();
    }
  }

  return { savedMethod, savedCustomPos, savedSourceColor };
}

function normalizeOrderItem(rawItem, fallbackDeadline = "-") {
  const { savedMethod, savedCustomPos, savedSourceColor } = parseItemPrintNotes(
    rawItem?.custom_print_notes
  );

  const baseName = rawItem?.product_name || rawItem?.productName || "Produk Custom";
  const material = rawItem?.material || "";
  const fullName = material ? `${baseName} ${material}` : baseName;
  const color = rawItem?.color_name || rawItem?.color || savedSourceColor || "Standar";
  const sleeveType = rawItem?.sleeve_type || rawItem?.sleeveType || "None";
  const sleeveDesc = rawItem?.sleeveDesc || getSleeveDescription(sleeveType);
  const method = rawItem?.custom_method || rawItem?.method || savedMethod || "Sablon DTF";
  const quantity = Number(rawItem?.total_qty ?? rawItem?.quantity) || 0;
  const sizes =
    typeof rawItem?.sizes === "string"
      ? rawItem.sizes
      : formatSizeBreakdown(rawItem?.size_breakdown);
  const printPosition = rawItem?.print_code || rawItem?.printPosition || "A.custom";
  const customPosition =
    printPosition === "A.custom"
      ? savedCustomPos ||
        rawItem?.print_details ||
        rawItem?.customPosition ||
        "posisi kustom lainnya"
      : rawItem?.print_details ||
        rawItem?.customPosition ||
        `Katalog Posisi ${printPosition}`;

  return {
    ...rawItem,
    id: rawItem?.id,
    productName: fullName,
    material: material || "-",
    color,
    sleeveType,
    sleeveDesc,
    method,
    quantity,
    sizes,
    deadline: rawItem?.deadline || fallbackDeadline,
    printPosition,
    customPosition,
  };
}

function mapOrderToView(order) {
  const rawItems = Array.isArray(order?.items) ? order.items : [];
  const firstItem = rawItems[0] || {};
  const deadlineValue = order?.deadline || "-";
  const normalizedItems = rawItems.map((it) => normalizeOrderItem(it, deadlineValue));

  return {
    id: order?.id || "-",
    date: order?.date || "-",
    customer: order?.customer || "-",
    contact: order?.contact || "-",
    phone: order?.phone || "-",
    address: order?.address || "-",
    productName: order?.productName || firstItem.product_name || "-",
    material: order?.material || firstItem.material || "-",
    method: order?.method || "-",
    color: order?.color || "-",
    sleeveType: order?.sleeveType || "-",
    sleeveDesc: order?.sleeveDesc || "-",
    sizes: order?.sizes || "-",
    printPosition: order?.printPosition || "-",
    customPosition: order?.customPosition || "-",
    quantity: order?.quantity ?? 0,
    notes: order?.notes || "-",
    subtotal: order?.subtotal ?? 0,
    discount: order?.discount ?? 0,
    discountNote: order?.discountNote || "",
    total: order?.total ?? 0,
    dpPaid: order?.dpPaid ?? 0,
    status: order?.status || "Quotation",
    deadline: deadlineValue,
    aiEstimationDays: order?.aiEstimationDays ?? 0,
    aiFinishDate: order?.aiFinishDate || "-",
    aiDiffText: order?.aiDiffText || "-",
    aiQueueLoad: order?.aiQueueLoad || "-",
    aiModelVersion: order?.aiModelVersion || "",
    aiPredictionTotalQuantity: order?.aiPredictionTotalQuantity ?? 0,
    aiPredictionStatus:
      order?.aiPredictionStatus || (order?.aiEstimationDays ? "COMPLETED" : "PENDING"),
    aiPredictionMessage: order?.aiPredictionMessage || "",
    items: normalizedItems,
  };
}

function StatusBadge({ status }) {
  const statusClass = {
    Produksi: "production",
    "Menunggu DP": "waiting",
    "Siap Dikirim": "ready",
    Selesai: "completed",
    Quotation: "quotation",
  };

  return (
    <span className={`order-status ${statusClass[status] || ""}`}>
      <span className="status-dot" />
      {status}
    </span>
  );
}

export default function OrderDetailPage({ order, onBack, onUpdateOrder }) {
  const initialData = mapOrderToView(order);
  const [currentOrder, setCurrentOrder] = useState(initialData);
  const [allDocuments, setAllDocuments] = useState([]);
  const [activeModal, setActiveModal] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState(initialData.status);
  const [previousOrder, setPreviousOrder] = useState(order);

  if (order !== previousOrder) {
    setPreviousOrder(order);
    setCurrentOrder(mapOrderToView(order));
    setSelectedStatus(order?.status || "Quotation");
  }

  const [feedback, setFeedback] = useState({
    isOpen: false,
    variant: "success",
    title: "",
    message: "",
    badgeText: "",
  });
  const [predictionError, setPredictionError] = useState("");
  const predictionLoading = currentOrder.aiPredictionStatus === "PENDING";

  useEffect(() => {
    if (!order?.id || !["PENDING", "UNSUPPORTED"].includes(currentOrder.aiPredictionStatus)) {
      return undefined;
    }
    let cancelled = false;
    orderApi
      .predictDuration(order.id)
      .then((result) => {
        if (cancelled) return;
        if (result.order) {
          setCurrentOrder(mapOrderToView(result.order));
          onUpdateOrder?.(result.order);
        }
        if (result.status === "UNSUPPORTED") {
          setPredictionError(
            result.message || "Prediksi AI belum mendukung item pada pesanan ini."
          );
          if (!result.order) {
            setCurrentOrder((current) => ({
              ...current,
              aiPredictionStatus: "UNSUPPORTED",
            }));
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err.message || "Prediksi AI gagal. Coba lagi sebentar.";
        setPredictionError(message);
        setCurrentOrder((current) => ({
          ...current,
          aiPredictionStatus: "FAILED",
          aiPredictionMessage: message,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [order?.id, currentOrder.aiPredictionStatus, onUpdateOrder]);

  const retryPrediction = () => {
    setPredictionError("");
    setCurrentOrder((current) => ({
      ...current,
      aiPredictionStatus: "PENDING",
      aiPredictionMessage: "",
    }));
  };

  const fetchAllDocuments = useCallback(async () => {
    try {
      const data = await getDocumentsApi();
      return Array.isArray(data) ? data : data?.documents || [];
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    const loadDocuments = async () => {
      const documents = await fetchAllDocuments();
      if (isActive && documents) setAllDocuments(documents);
    };

    void loadDocuments();
    return () => {
      isActive = false;
    };
  }, [fetchAllDocuments]);

  const showFeedbackModal = (variant, title, message, badgeText = "") => {
    setFeedback({
      isOpen: true,
      variant,
      title,
      message,
      badgeText,
    });
  };

  const remainingPayment = Math.max(0, currentOrder.total - currentOrder.dpPaid);
  const paymentProgress =
    currentOrder.total > 0
      ? Math.min(100, Math.round((currentOrder.dpPaid / currentOrder.total) * 100))
      : 0;

  const currentStepIndex = STATUS_STEPS.findIndex(
    (s) => s.key === currentOrder.status
  );
  const predictionIsLate = currentOrder.aiDiffText.includes("melewati deadline");

  const handleStatusChange = async (newStatus) => {
    try {
      const updatedFromServer = await orderApi.updateStatus(
        currentOrder.id,
        newStatus
      );

      setCurrentOrder(mapOrderToView(updatedFromServer));
      onUpdateOrder?.(updatedFromServer);
      setActiveModal(null);

      showFeedbackModal(
        "success",
        "Status Pesanan Diperbarui!",
        `Tahapan produksi pesanan ${currentOrder.id} kini berada pada status "${newStatus}".`,
        newStatus
      );
    } catch (err) {
      showFeedbackModal(
        "danger",
        "Gagal Memperbarui Status",
        err.message || "Terjadi kendala saat memperbarui status ke server."
      );
    }
  };

  const handleSaveEditOrder = async (updatedFromModal) => {
    try {
      const nextSleeve =
        updatedFromModal.sleeveType ||
        updatedFromModal.sleeve ||
        currentOrder.sleeveType;

      const mergedPayload = {
        ...currentOrder,
        ...updatedFromModal,
        sleeveType: nextSleeve,
        sleeveDesc: nextSleeve.toLowerCase().includes("short")
          ? "Lengan Pendek"
          : nextSleeve.toLowerCase().includes("long")
          ? "Lengan Panjang"
          : "",
        customPosition:
          updatedFromModal.printPosition === "A.custom"
            ? updatedFromModal.customPosition ||
              "Custom Posisi (Bebas / Kustomisasi Area Cetak)"
            : updatedFromModal.customPosition ||
              `Katalog Posisi ${updatedFromModal.printPosition}`,
      };

      const savedFromServer = await orderApi.update(
        currentOrder.id,
        mergedPayload
      );

      setCurrentOrder(mapOrderToView(savedFromServer));
      onUpdateOrder?.(savedFromServer);
      setActiveModal(null);

      showFeedbackModal(
        "success",
        "Perubahan Pesanan Disimpan!",
        "Informasi pelanggan, spesifikasi item sablon, dan penyesuaian tagihan telah berhasil diperbarui di database.",
        currentOrder.id
      );
    } catch (err) {
      showFeedbackModal(
        "danger",
        "Gagal Menyimpan Perubahan",
        err.message || "Perubahan gagal disimpan ke server. Silakan coba lagi."
      );
    }
  };

const handleCreateDocument = async (payload) => {
    try {
      const result = await createDocumentApi(payload);
      setActiveModal(null);
      const documents = await fetchAllDocuments();
      if (documents) setAllDocuments(documents);

      const includeSig = payload.include_signature ?? true;
      const includeStp = payload.include_stamp ?? true;

      if (result?.document?.id) {
        try {
          localStorage.setItem(
            `qaos_doc_sign_${result.document.id}`,
            JSON.stringify({
              includeSignature: includeSig,
              includeStamp: includeStp,
            })
          );
        } catch {
          // Abaikan jika storage penuh
        }
      }

      showFeedbackModal(
        "success",
        "Dokumen Berhasil Diterbitkan!",
        `Dokumen PDF "${result.document.document_number}.pdf" telah dibuat dan otomatis terunduh ke perangkat Anda.`,
        result.document.document_number
      );

      await downloadDocumentPdfApi(
        result.document.id,
        result.document.document_number,
        includeSig,
        includeStp
      );
    } catch (err) {
      setActiveModal(null);
      showFeedbackModal(
        "danger",
        "Gagal Menerbitkan Dokumen",
        err.message ||
          "Terjadi kendala saat membuat dokumen PDF. Silakan coba kembali."
      );
    }
  };

  const displayItems =
    currentOrder.items.length > 0
      ? currentOrder.items
      : [
          {
            id: "fallback-item",
            productName: currentOrder.productName,
            material: currentOrder.material,
            color: currentOrder.color,
            sleeveType: currentOrder.sleeveType,
            sleeveDesc: currentOrder.sleeveDesc,
            method: currentOrder.method,
            quantity: currentOrder.quantity,
            sizes: currentOrder.sizes,
            deadline: currentOrder.deadline,
            printPosition: currentOrder.printPosition,
            customPosition: currentOrder.customPosition,
          },
        ];

  return (
    <PageTransition className="detail-page">
      <motion.div variants={item} className="detail-top-nav">
        <button
          type="button"
          className="back-link-button"
          onClick={() => onBack?.()}
        >
          <ArrowLeft size={16} />
          Kembali ke daftar pesanan
        </button>

        <div className="detail-top-actions">
          <button
            type="button"
            className="btn-outline-edit"
            onClick={() => setActiveModal("edit")}
          >
            <Pencil size={14} />
            Edit
          </button>

          <button
            type="button"
            className="btn-primary-doc"
            onClick={() => setActiveModal("document")}
          >
            <FileText size={15} />
            Buat Dokumen
          </button>
        </div>
      </motion.div>

      <motion.div variants={item} className="detail-header-row">
        <div>
          <span className="order-eyebrow">ORDER DETAIL</span>
          <h1>{currentOrder.id}</h1>
          <p className="detail-subtitle">
            Dibuat pada {currentOrder.date} • Terakhir diperbarui hari ini
          </p>
        </div>

        <StatusBadge status={currentOrder.status} />
      </motion.div>

      <motion.div variants={item} className="detail-grid">
        <div className="detail-col-left">
          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <h2>Informasi pelanggan</h2>
                <p>Identitas dan informasi kontak pemesan</p>
              </div>
            </div>

            <div className="customer-profile-box">
              <div className="customer-initial">
                {currentOrder.customer.charAt(0).toUpperCase()}
              </div>
              <div>
                <strong>{currentOrder.customer}</strong>
                <span>{currentOrder.contact}</span>
              </div>
            </div>

            <div className="customer-meta-grid">
              <div className="meta-item">
                <Phone size={15} className="meta-icon" />
                <div>
                  <span className="meta-label">Nomor WhatsApp</span>
                  <span className="meta-value">{currentOrder.phone}</span>
                </div>
              </div>

              <div className="meta-item">
                <Building2 size={15} className="meta-icon" />
                <div>
                  <span className="meta-label">Perusahaan / Instansi</span>
                  <span className="meta-value">{currentOrder.customer}</span>
                </div>
              </div>

              <div className="meta-item full-span">
                <MapPin size={15} className="meta-icon" />
                <div>
                  <span className="meta-label">Alamat Pengiriman</span>
                  <span className="meta-value">{currentOrder.address}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <h2>Rincian produk</h2>
                <p>
                  {displayItems.length > 1
                    ? `${displayItems.length} item produk dalam pesanan ini`
                    : "Produk dan spesifikasi pesanan"}
                </p>
              </div>
              <span className="pill-qty">{currentOrder.quantity} pcs</span>
            </div>

            {displayItems.map((prod, idx) => (
              <div
                key={prod.id || `${prod.productName}-${idx}`}
                className={idx > 0 ? "mt-6 pt-6 border-t border-gray-100" : ""}
              >
                <div className="product-highlight-box">
                  <div className="product-highlight-left">
                    <div className="product-icon-box">
                      <Package size={18} />
                    </div>
                    <div>
                      <strong>
                        {displayItems.length > 1
                          ? `${idx + 1}. ${prod.productName}`
                          : prod.productName}
                      </strong>
                      <span>
                        {prod.method} • {prod.color} • {prod.sleeveType}
                      </span>
                    </div>
                  </div>
                  <span className="product-highlight-qty">
                    {prod.quantity} pcs
                  </span>
                </div>

                <div className="spec-grid">
                  <div>
                    <span className="meta-label">Bahan / Material</span>
                    <span className="meta-value">{prod.material}</span>
                  </div>
                  <div>
                    <span className="meta-label">Warna</span>
                    <span className="meta-value">{prod.color}</span>
                  </div>
                  <div>
                    <span className="meta-label">Tipe Sleeve</span>
                    <span className="meta-value">
                      {prod.sleeveType}{" "}
                      {prod.sleeveDesc ? (
                        <small style={{ color: "#8D98A7", fontWeight: 500 }}>
                          {prod.sleeveDesc}
                        </small>
                      ) : null}
                    </span>
                  </div>

                  <div>
                    <span className="meta-label">Metode</span>
                    <span className="meta-value">{prod.method}</span>
                  </div>
                  <div>
                    <span className="meta-label">Ukuran</span>
                    <span className="meta-value">{prod.sizes}</span>
                  </div>
                  <div>
                    <span className="meta-label">Deadline</span>
                    <span className="meta-value">{prod.deadline}</span>
                  </div>

                  <div className="span-2">
                    <span className="meta-label">Posisi Sablon / Custom</span>
                    <span className="meta-value">
                      <span className="spec-badge-a2">
                        {prod.printPosition || "A2"}
                      </span>
                      {prod.customPosition}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            <div className="notes-box">
              <span className="meta-label">Catatan pesanan</span>
              <p>{currentOrder.notes}</p>
            </div>
          </section>

          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <h2>Order Tracker</h2>
                <p>Riwayat tahapan pengerjaan pesanan</p>
              </div>

              <button
                type="button"
                className="tracker-update-btn"
                onClick={() => {
                  setSelectedStatus(currentOrder.status);
                  setActiveModal("status");
                }}
              >
                Perbarui status
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="tracker-list">
              <div className="tracker-step done">
                <div className="tracker-step-left">
                  <div className="tracker-line" />
                  <div className="tracker-dot">
                    <Check size={12} strokeWidth={3} />
                  </div>
                  <div className="tracker-step-info">
                    <strong>Pesanan dibuat</strong>
                    <span>{currentOrder.date}</span>
                  </div>
                </div>
                <span className="tracker-tag">Awal</span>
              </div>

              {STATUS_STEPS.map((step, index) => {
                const isDone = index <= currentStepIndex;
                return (
                  <div
                    key={step.key}
                    className={`tracker-step ${isDone ? "done" : "pending"}`}
                  >
                    <div className="tracker-step-left">
                      {index < STATUS_STEPS.length - 1 && (
                        <div className="tracker-line" />
                      )}
                      <div className="tracker-dot">
                        {isDone ? (
                          <Check size={12} strokeWidth={3} />
                        ) : (
                          <Circle size={8} />
                        )}
                      </div>
                      <div className="tracker-step-info">
                        <strong>{step.title}</strong>
                        <span>{isDone ? step.desc : "Menunggu"}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="detail-col-right">
          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <h2>Ringkasan pembayaran</h2>
                <p>Informasi tagihan pesanan</p>
              </div>
              <Receipt size={18} color="#8D98A7" />
            </div>

            <span className="payment-total-label">Total tagihan</span>
            <strong className="payment-total-amount">
              Rp {formatCurrency(currentOrder.total)}
            </strong>

            <div className="payment-breakdown">
              <div className="payment-row">
                <span>Subtotal</span>
                <strong>Rp {formatCurrency(currentOrder.subtotal)}</strong>
              </div>
              <div className="payment-row">
                <span>Diskon</span>
                <strong className="discount">
                  - Rp {formatCurrency(currentOrder.discount)}
                </strong>
              </div>
              <div className="payment-row">
                <span>DP diterima</span>
                <strong>Rp {formatCurrency(currentOrder.dpPaid)}</strong>
              </div>
            </div>

            <div className="progress-section">
              <div className="progress-head">
                <span>Progress pembayaran</span>
                <span>{paymentProgress}%</span>
              </div>
              <div className="progress-bar-bg">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${paymentProgress}%` }}
                />
              </div>
            </div>

            <div className="remaining-box">
              <span>Sisa pembayaran</span>
              <strong>Rp {formatCurrency(remainingPayment)}</strong>
            </div>

            <button
              type="button"
              className="btn-full-secondary"
              onClick={() => setActiveModal("payment")}
            >
              Lihat riwayat pembayaran
            </button>
          </section>

          <section className="detail-card deadline-card">
            <div className="card-title-with-icon">
              <Clock size={15} color="#D97706" />
              <span>Deadline pesanan</span>
            </div>
            <strong className="deadline-date-big">
              {currentOrder.deadline}
            </strong>
            <p className="deadline-hint">
              Pastikan proses produksi sesuai jadwal.
            </p>
          </section>

          <section className="detail-card">
            <div className="ai-card-header">
              <div className="ai-title">
                <Sparkles size={16} color="#20B77E" />
                <span>Prediksi Waktu Produksi</span>
              </div>
              <span className={`ai-badge-ontime ${predictionIsLate ? "late" : ""}`}>
                {predictionLoading
                  ? "• Menghitung"
                  : currentOrder.aiEstimationDays
                  ? predictionIsLate
                    ? "• Melewati deadline"
                    : "• Prediksi tersedia"
                  : currentOrder.aiPredictionStatus === "UNSUPPORTED"
                  ? "• Tidak didukung"
                  : "• Belum tersedia"}
              </span>
            </div>

            <span className="ai-est-label">
              Estimasi Pengerjaan (AI Estimation)
            </span>
            <strong className="ai-est-days">
              {predictionLoading
                ? "Menghitung prediksi…"
                : currentOrder.aiEstimationDays
                ? `${currentOrder.aiEstimationDays} Hari Kerja`
                : currentOrder.aiPredictionStatus === "UNSUPPORTED"
                ? "Prediksi tidak tersedia"
                : "Menunggu prediksi"}
            </strong>
            <p className="ai-est-finish">
              {currentOrder.aiEstimationDays ? (
                <>
                  Selesai pada {currentOrder.aiFinishDate} •{" "}
                  <strong>{currentOrder.aiDiffText}</strong>
                </>
              ) : (
                predictionError ||
                currentOrder.aiPredictionMessage ||
                "Prediksi AI belum tersedia untuk pesanan ini."
              )}
            </p>

            <div className="ai-load-note">
              {currentOrder.aiModelVersion
                ? `Model ${currentOrder.aiModelVersion} · ${currentOrder.aiPredictionTotalQuantity} pcs dianalisis`
                : predictionLoading
                ? "Mengirim rincian item ke layanan prediksi AI…"
                : "Prediksi durasi produksi menggunakan layanan AI."}
            </div>
            {currentOrder.aiPredictionStatus === "FAILED" && (
              <button
                type="button"
                className="ai-prediction-retry"
                onClick={retryPrediction}
              >
                Coba prediksi lagi
              </button>
            )}
          </section>
        </div>
      </motion.div>

      {activeModal === "status" && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div
            className="modal-card modal-status-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-status-header">
              <div>
                <h3>Perbarui status pesanan</h3>
                <p>Pilih status terbaru sesuai kondisi pesanan.</p>
              </div>

              <button
                type="button"
                className="modal-close-square"
                onClick={() => setActiveModal(null)}
                aria-label="Tutup modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="status-select-group">
              <label htmlFor="order-status-select">Status pesanan</label>
              <div className="select-wrapper">
                <select
                  id="order-status-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  {STATUS_STEPS.map((step) => (
                    <option key={step.key} value={step.key}>
                      {step.key}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="modal-status-footer">
              <button
                type="button"
                className="btn-status-cancel"
                onClick={() => setActiveModal(null)}
              >
                Batal
              </button>

              <button
                type="button"
                className="btn-status-save"
                onClick={() => handleStatusChange(selectedStatus)}
              >
                Simpan Status
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateDocumentModal
        isOpen={activeModal === "document"}
        onClose={() => setActiveModal(null)}
        orders={[currentOrder]}
        existingDocuments={allDocuments}
        defaultOrderId={currentOrder.id}
        onSubmitDocument={handleCreateDocument}
      />

      <EditOrderModal
        key={activeModal === "edit" ? currentOrder.id : "closed"}
        isOpen={activeModal === "edit"}
        onClose={() => setActiveModal(null)}
        order={{
          ...currentOrder,
          sleeve: currentOrder.sleeveType,
        }}
        onSaveOrder={handleSaveEditOrder}
      />

      {activeModal === "payment" && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Riwayat Pembayaran</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="doc-option-list">
              <div className="doc-option-item">
                <div>
                  <strong>Pembayaran Uang Muka (DP 50%)</strong>
                  <span>Terverifikasi • {currentOrder.date}</span>
                </div>
                <strong style={{ color: "#16A36A" }}>
                  Rp {formatCurrency(currentOrder.dpPaid)}
                </strong>
              </div>
              <div className="doc-option-item">
                <div>
                  <strong>Pelunasan Sisa Tagihan</strong>
                  <span>
                    {remainingPayment === 0
                      ? "Lunas"
                      : "Menunggu pelunasan (TOP 7-14 hari)"}
                  </span>
                </div>
                <strong>Rp {formatCurrency(remainingPayment)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      <ActionFeedbackModal
        isOpen={feedback.isOpen}
        onClose={() => setFeedback((prev) => ({ ...prev, isOpen: false }))}
        variant={feedback.variant}
        title={feedback.title}
        message={feedback.message}
        badgeText={feedback.badgeText}
      />
    </PageTransition>
  );
}