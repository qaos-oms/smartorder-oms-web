import { useState, useMemo, useEffect, useRef } from "react";
import { formatDateInput } from "../../../utils/formatDate";
import {
  X,
  FileText,
  CreditCard,
  CheckCircle2,
  Truck,
  Check,
} from "lucide-react";
import "../../../styles/css/document-modal.css";

const DOC_TYPES = [
  {
    key: "quotation",
    prefix: "QTN",
    title: "Quotation",
    desc: "Penawaran harga awal untuk konfirmasi spesifikasi pesanan.",
    icon: FileText,
    defaultNote:
      "DP minimal 50% sebelum produksi. Masa berlaku penawaran 14 hari kerja.",
  },
  {
    key: "invoice_dp",
    prefix: "INV-DP",
    title: "Invoice DP",
    desc: "Tagihan uang muka (down payment) pesanan masuk produksi.",
    icon: CreditCard,
    defaultNote:
      "Pembayaran DP 50% ditransfer ke BCA 0954626713 a.n. Muhamad Fahmi Fikri.",
  },
  {
    key: "invoice_pelunasan",
    prefix: "INV-PL",
    title: "Invoice Pelunasan",
    desc: "Tagihan sisa pelunasan pesanan yang selesai dan siap kirim.",
    icon: CheckCircle2,
    defaultNote:
      "Pelunasan sisa tagihan maksimal TOP 7-14 hari setelah barang diterima.",
  },
  {
    key: "surat_jalan",
    prefix: "SJ",
    title: "Surat Jalan",
    desc: "Dokumen pengantar serah terima barang ke kurir/pelanggan.",
    icon: Truck,
    defaultNote:
      "Mohon periksa kelengkapan & kesesuaian jumlah fisik barang sebelum menandatangani surat jalan.",
  },
];

const formatCurrency = (val) =>
  new Intl.NumberFormat("id-ID").format(val || 0);

export default function CreateDocumentModal({
  isOpen,
  onClose,
  orders = [],
  existingDocuments = [],
  defaultOrderId = "",
  onSubmitDocument,
}) {
  const [selectedType, setSelectedType] = useState("quotation");
  const [selectedOrderId, setSelectedOrderId] = useState(
    defaultOrderId || orders[0]?.id || ""
  );
  const [issueDate, setIssueDate] = useState(() => formatDateInput());
  const [dueDate, setDueDate] = useState(() => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    return formatDateInput(nextWeek);
  });
  const [notes, setNotes] = useState("");
  const [includeSignature, setIncludeSignature] = useState(true);
  const [includeStamp, setIncludeStamp] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wasOpen = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpen.current;
    wasOpen.current = isOpen;
    if (!justOpened) return;

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    setSelectedType("quotation");
    setSelectedOrderId(defaultOrderId || orders[0]?.id || "");
    setIssueDate(formatDateInput());
    setDueDate(formatDateInput(nextWeek));
    setNotes("");
    setIncludeSignature(true);
    setIncludeStamp(true);
    setIsSubmitting(false);
  }, [isOpen, defaultOrderId, orders]);

  const activeDocMeta = useMemo(
    () => DOC_TYPES.find((d) => d.key === selectedType) || DOC_TYPES[0],
    [selectedType]
  );

  const effectiveOrderId = useMemo(() => {
    if (orders.some((o) => o.id === selectedOrderId)) {
      return selectedOrderId;
    }
    if (defaultOrderId && orders.some((o) => o.id === defaultOrderId)) {
      return defaultOrderId;
    }
    return orders[0]?.id || "";
  }, [orders, selectedOrderId, defaultOrderId]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === effectiveOrderId) || null,
    [orders, effectiveOrderId]
  );

  const docNumber = useMemo(() => {
    const year = new Date().getFullYear();
    const prefixWithYear = `${activeDocMeta.prefix}-${year}-`;

    const latestSequence = existingDocuments.reduce((latest, document) => {
      const rawNumber = String(
        document.document_number || document.documentNumber || ""
      ).toUpperCase();

      if (!rawNumber.startsWith(prefixWithYear)) return latest;

      const sequence = parseInt(rawNumber.slice(prefixWithYear.length), 10);
      return Number.isFinite(sequence) ? Math.max(latest, sequence) : latest;
    }, 0);

    const nextNumber = latestSequence + 1;
    const seq = String(nextNumber).padStart(3, "0");
    return `${prefixWithYear}${seq}`;
  }, [activeDocMeta, existingDocuments]);

  if (!isOpen) return null;

  if (!selectedOrder) {
    return (
      <div className="doc-modal-backdrop" onClick={onClose}>
        <div className="doc-modal-container" onClick={(e) => e.stopPropagation()}>
          <div className="doc-modal-header">
            <div>
              <h2>Buat Dokumen Baru</h2>
              <p>Pilih pesanan yang sudah tercatat untuk membuat dokumen.</p>
            </div>
            <button type="button" className="doc-modal-close" onClick={onClose} aria-label="Tutup">
              <X size={16} />
            </button>
          </div>
          <div className="doc-section">
            <p className="doc-empty-orders">Belum ada pesanan yang dapat dihubungkan. Buat pesanan terlebih dahulu.</p>
          </div>
          <div className="doc-modal-footer">
            <button type="button" className="btn-doc-cancel" onClick={onClose}>Tutup</button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setIsSubmitting(true);

    const payload = {
      document_number: docNumber,
      type: selectedType,
      type_label: activeDocMeta.title,
      order_id: selectedOrder.id,
      order: selectedOrder,
      issue_date: issueDate,
      due_date: dueDate,
      notes: notes.trim() || activeDocMeta.defaultNote,
      include_signature: includeSignature,
      include_stamp: includeStamp,
    };

    try {
      await onSubmitDocument?.(payload);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="doc-modal-backdrop" onClick={onClose}>
      <div
        className="doc-modal-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="doc-modal-header">
          <div>
            <h2>Buat Dokumen Baru</h2>
            <p>
              Pilih jenis dokumen dan hubungkan dengan pesanan terkait untuk
              pembuatan otomatis.
            </p>
          </div>
          <button
            type="button"
            className="doc-modal-close"
            onClick={onClose}
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="doc-section">
            <label className="doc-section-label">
              1. PILIH JENIS DOKUMEN <span>*</span>
            </label>

            <div className="doc-type-grid">
              {DOC_TYPES.map((item) => {
                const Icon = item.icon;
                const isSelected = selectedType === item.key;

                return (
                  <button
                    type="button"
                    key={item.key}
                    className={`doc-type-card ${isSelected ? "selected" : ""}`}
                    onClick={() => setSelectedType(item.key)}
                  >
                    <div className="doc-type-top">
                      <div className="doc-type-icon">
                        <Icon size={16} />
                      </div>
                      <span className="doc-type-radio">
                        {isSelected && <span className="doc-type-radio-dot" />}
                      </span>
                    </div>

                    <strong>{item.title}</strong>
                    <p>{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="doc-section">
            <label className="doc-section-label" htmlFor="doc-order-select">
              2. HUBUNGKAN KE PESANAN <span>*</span>
            </label>

            <select
              id="doc-order-select"
              className="doc-select-order"
              value={effectiveOrderId}
              onChange={(e) => setSelectedOrderId(e.target.value)}
            >
              {orders.map((ord) => (
                <option key={ord.id} value={ord.id}>
                  {ord.id} — {ord.customer} ({ord.productName} • {ord.quantity}{" "}
                  pcs)
                </option>
              ))}
            </select>

            <div className="doc-po-preview">
              <div className="doc-po-left">
                <div className="doc-po-badge">PO</div>
                <div>
                  <strong>{selectedOrder.customer}</strong>
                  <span>
                    WhatsApp: {selectedOrder.phone} • PIC:{" "}
                    {selectedOrder.contact}
                  </span>
                </div>
              </div>

              <div className="doc-po-right">
                <div>
                  <small>TOTAL NILAI PO</small>
                  <strong>Rp {formatCurrency(selectedOrder.total)}</strong>
                </div>
                <div>
                  <small>STATUS</small>
                  <span className="doc-po-status">
                    - {selectedOrder.status}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="doc-section">
            <label className="doc-section-label">
              3. PENGATURAN DETAIL DOKUMEN
            </label>

            <div className="doc-detail-grid">
              <div className="doc-field">
                <label>Nomor Dokumen</label>
                <input type="text" value={docNumber} readOnly />
              </div>

              <div className="doc-field">
                <label>Tanggal Terbit</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  required
                />
              </div>

              <div className="doc-field">
                <label>Masa Berlaku / Tempo</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="doc-field" style={{ marginTop: "12px" }}>
              <label>Catatan / Ketentuan Dokumen (Opsional)</label>
              <textarea
                rows={2}
                placeholder={activeDocMeta.defaultNote}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div
              className="doc-field"
              style={{
                marginTop: "12px",
                display: "flex",
                flexWrap: "wrap",
                gap: "18px",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  fontWeight: 600,
                  color: "#171B2B",
                  marginBottom: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={includeSignature}
                  onChange={(e) => setIncludeSignature(e.target.checked)}
                  style={{
                    width: "16px",
                    height: "16px",
                    accentColor: "#362D80",
                    cursor: "pointer",
                  }}
                />
                <span>Sertakan Tanda Tangan</span>
              </label>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  fontWeight: 600,
                  color: "#171B2B",
                  marginBottom: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={includeStamp}
                  onChange={(e) => setIncludeStamp(e.target.checked)}
                  style={{
                    width: "16px",
                    height: "16px",
                    accentColor: "#362D80",
                    cursor: "pointer",
                  }}
                />
                <span>Sertakan Stempel Perusahaan</span>
              </label>
            </div>
          </div>

          <div className="doc-modal-footer">
            <button
              type="button"
              className="btn-doc-cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Batal
            </button>

            <button
              type="submit"
              className="btn-doc-submit"
              disabled={isSubmitting || !selectedOrder}
            >
              <Check size={15} />
              {isSubmitting ? "Membuat Dokumen..." : "Terbitkan & Buat Dokumen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
