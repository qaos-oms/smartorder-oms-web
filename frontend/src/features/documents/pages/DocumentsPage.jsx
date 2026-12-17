import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Receipt,
  Truck,
  FolderOpen,
  Plus,
  Search,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  CalendarDays,
  X,
} from "lucide-react";
import { motion } from "framer-motion";
import PageTransition from "../../../components/common/PageTransition";
import { item } from "../../../components/common/pageTransitionVariants";
import {
  getDocumentsApi,
  createDocumentApi,
  downloadDocumentPdfApi,
  deleteDocumentApi,
} from "../../../services/documentService";
import CreateDocumentModal from "../components/createDocumentModal";
import ActionFeedbackModal from "../../../components/common/ActionFeedbackModal";
import "../../../styles/css/documents.css";

const ITEMS_PER_PAGE = 10;

function formatDocTypeLabel(rawType = "") {
  const upper = String(rawType).toUpperCase();
  if (upper === "QUOTATION") return "Quotation";
  if (upper === "INVOICE_DP") return "Invoice DP";
  if (upper === "INVOICE_PELUNASAN" || upper === "INVOICE_FINAL")
    return "Invoice Pelunasan";
  if (upper === "SURAT_JALAN") return "Surat Jalan";
  return rawType || "Dokumen";
}

function getDocTypeBadgeClass(rawType = "") {
  const upper = String(rawType).toUpperCase();
  if (upper === "QUOTATION") return "doc-type-pill blue";
  if (upper.includes("INVOICE")) return "doc-type-pill indigo";
  if (upper === "SURAT_JALAN") return "doc-type-pill amber";
  return "doc-type-pill";
}

function formatDateShort(dateInput) {
  if (!dateInput) return "-";
  const dateOnly =
    typeof dateInput === "string" && dateInput.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function getDateGroupKey(dateInput) {
  if (!dateInput) return "TANPA_TANGGAL";
  const dateOnly =
    typeof dateInput === "string" && dateInput.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateGroupHeader(dateKey) {
  if (!dateKey || dateKey === "TANPA_TANGGAL") return "Tanggal Tidak Tercatat";
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;

  const target = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const formattedFull = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(target);

  if (target.getTime() === today.getTime()) {
    return `Hari Ini • ${formattedFull}`;
  }
  if (target.getTime() === yesterday.getTime()) {
    return `Kemarin • ${formattedFull}`;
  }
  return formattedFull;
}

export default function DocumentsPage({ orders = [] }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // State Filter Kalender, Dropdown & Pencarian
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState(""); // Format YYYY-MM-DD
  const [currentPage, setCurrentPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState({
    isOpen: false,
    variant: "success",
    title: "",
    message: "",
    badgeText: "",
  });
  const dateInputRef = useRef(null);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getDocumentsApi();
      setDocuments(Array.isArray(data) ? data : data?.documents || []);
    } catch (err) {
      setError(err.message || "Gagal memuat riwayat dokumen dari server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchDocuments();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [fetchDocuments]);

  const stats = useMemo(() => {
    const total = documents.length;
    const quotation = documents.filter(
      (d) => String(d.type || d.doc_type || "").toUpperCase() === "QUOTATION"
    ).length;
    const invoice = documents.filter((d) =>
      String(d.type || d.doc_type || "")
        .toUpperCase()
        .includes("INVOICE")
    ).length;
    const suratJalan = documents.filter(
      (d) =>
        String(d.type || d.doc_type || "").toUpperCase() === "SURAT_JALAN"
    ).length;

    return { total, quotation, invoice, suratJalan };
  }, [documents]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setTypeFilter("ALL");
    setSelectedDate("");
    setCurrentPage(1);
  };

  const isFilterModified =
    searchQuery.trim() !== "" || typeFilter !== "ALL" || selectedDate !== "";

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = documents.filter((doc) => {
      const upperType = String(doc.type || doc.doc_type || "").toUpperCase();

      // 1. Filter Dropdown Jenis Dokumen
      if (typeFilter === "QUOTATION" && upperType !== "QUOTATION") return false;
      if (typeFilter === "INVOICE" && !upperType.includes("INVOICE"))
        return false;
      if (typeFilter === "INVOICE_DP" && upperType !== "INVOICE_DP")
        return false;
      if (
        typeFilter === "INVOICE_PELUNASAN" &&
        upperType !== "INVOICE_PELUNASAN" &&
        upperType !== "INVOICE_FINAL"
      ) {
        return false;
      }
      if (typeFilter === "SURAT_JALAN" && upperType !== "SURAT_JALAN")
        return false;

      // 2. Filter Kalender Tanggal Terbit
      if (selectedDate) {
        const docDateKey = getDateGroupKey(
          doc.issue_date || doc.issued_date || doc.created_at
        );
        if (docDateKey !== selectedDate) return false;
      }

      // 3. Kata Kunci Pencarian
      if (!q) return true;

      const docNum = String(
        doc.document_number || doc.doc_number || ""
      ).toLowerCase();
      const docType = formatDocTypeLabel(upperType).toLowerCase();
      const orderCode = String(
        doc.order_code || doc.orderCode || ""
      ).toLowerCase();
      const customer = String(
        doc.customer_name ||
          doc.customer_institution ||
          doc.customer ||
          ""
      ).toLowerCase();

      return (
        docNum.includes(q) ||
        docType.includes(q) ||
        orderCode.includes(q) ||
        customer.includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      const timeA = new Date(
        a.issue_date || a.issued_date || a.created_at || 0
      ).getTime();
      const timeB = new Date(
        b.issue_date || b.issued_date || b.created_at || 0
      ).getTime();
      if (timeB !== timeA) return timeB - timeA;
      return (b.id || 0) - (a.id || 0);
    });
  }, [documents, typeFilter, selectedDate, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDocuments.length / ITEMS_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedDocuments = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredDocuments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredDocuments, safePage]);

  const groupedDocumentsByDate = useMemo(() => {
    const groups = [];
    const map = new Map();

    for (const doc of paginatedDocuments) {
      const rawDate = doc.issue_date || doc.issued_date || doc.created_at;
      const dateKey = getDateGroupKey(rawDate);

      if (!map.has(dateKey)) {
        const groupObj = {
          dateKey,
          label: formatDateGroupHeader(dateKey),
          items: [],
        };
        map.set(dateKey, groupObj);
        groups.push(groupObj);
      }
      map.get(dateKey).items.push(doc);
    }

    return groups;
  }, [paginatedDocuments]);

  const handleOpenCalendar = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.focus();
      input.click();
    }
  };

  const getSavedDocSignPrefs = (docId) => {
    try {
      const raw = localStorage.getItem(`qaos_doc_sign_${docId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const saveDocSignPrefs = (docId, includeSignature, includeStamp) => {
    try {
      localStorage.setItem(
        `qaos_doc_sign_${docId}`,
        JSON.stringify({ includeSignature, includeStamp })
      );
    } catch {
      // Abaikan jika storage penuh
    }
  };

  const handleCreateDocumentSubmit = async (payload) => {
    try {
      const created = await createDocumentApi(payload);
      setIsCreateOpen(false);
      await fetchDocuments();

      const createdDoc = created?.document || created;
      const includeSig = payload.include_signature ?? true;
      const includeStp = payload.include_stamp ?? true;
      const finalDocNumber =
        createdDoc?.document_number || payload.document_number || "";

      if (createdDoc?.id) {
        saveDocSignPrefs(createdDoc.id, includeSig, includeStp);
        await downloadDocumentPdfApi(
          createdDoc.id,
          finalDocNumber,
          includeSig,
          includeStp
        );
      }

      setFeedback({
        isOpen: true,
        variant: "success",
        title: "Dokumen Berhasil Diterbitkan!",
        message: `Dokumen PDF "${finalDocNumber}.pdf" telah dibuat, tersimpan di database, dan otomatis terunduh ke perangkat Anda.`,
        badgeText: finalDocNumber,
      });
    } catch (err) {
      setIsCreateOpen(false);
      setFeedback({
        isOpen: true,
        variant: "danger",
        title: "Gagal Menerbitkan Dokumen",
        message:
          err.message ||
          "Terjadi kendala saat membuat dokumen PDF. Silakan coba kembali.",
        badgeText: "",
      });
    }
  };

  const handleDownloadPdf = async (doc) => {
    try {
      const docNumber =
        doc.document_number || doc.doc_number || `DOKUMEN-${doc.id}`;
      const savedPrefs = getSavedDocSignPrefs(doc.id);
      const includeSig =
        savedPrefs?.includeSignature ?? doc.include_signature ?? true;
      const includeStp =
        savedPrefs?.includeStamp ?? doc.include_stamp ?? true;

      await downloadDocumentPdfApi(doc.id, docNumber, includeSig, includeStp);
    } catch (err) {
      setFeedback({
        isOpen: true,
        variant: "danger",
        title: "Gagal Mengunduh PDF",
        message: err.message || "File PDF dokumen belum tersedia.",
        badgeText: "",
      });
    }
  };

  const handleConfirmDeleteDocument = async () => {
    if (!docToDelete || isDeleting) return;
    const docNumber =
      docToDelete.document_number ||
      docToDelete.doc_number ||
      `DOKUMEN-${docToDelete.id}`;

    try {
      setIsDeleting(true);
      await deleteDocumentApi(docToDelete.id);

      try {
        localStorage.removeItem(`qaos_doc_sign_${docToDelete.id}`);
      } catch {
        // Abaikan jika gagal menghapus storage
      }

      setDocToDelete(null);
      await fetchDocuments();

      setFeedback({
        isOpen: true,
        variant: "success",
        title: "Dokumen Berhasil Dihapus!",
        message: `Dokumen "${docNumber}" telah dihapus secara permanen dari riwayat dokumen.`,
        badgeText: docNumber,
      });
    } catch (err) {
      setDocToDelete(null);
      setFeedback({
        isOpen: true,
        variant: "danger",
        title: "Gagal Menghapus Dokumen",
        message:
          err.message ||
          "Terjadi kendala saat menghapus dokumen. Silakan coba kembali.",
        badgeText: "",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <PageTransition className="documents-page">
      {/* HEADER */}
      <motion.div variants={item} className="documents-header">
        <div>
          <span className="documents-eyebrow">DOCUMENT CENTER</span>
          <h1>Dokumen</h1>
          <p>Kelola dan temukan dokumen administrasi dari seluruh pesanan.</p>
        </div>

        <button
          type="button"
          className="btn-doc-gradient"
          onClick={() => setIsCreateOpen(true)}
        >
          <Plus size={17} strokeWidth={2.3} />
          <span>Buat Dokumen</span>
        </button>
      </motion.div>

      {/* 4 KARTU STATISTIK (RUNNING GRADIENT BORDER) */}
      <motion.section variants={item} className="documents-stats-grid">
        <div className="doc-stat-card">
          <div className="doc-stat-top">
            <span>Total Dokumen</span>
            <div className="doc-stat-icon purple">
              <FolderOpen size={15} />
            </div>
          </div>
          <strong className="doc-stat-number">{stats.total}</strong>
          <p>
            <span className="trend-up">↗ Semua</span> jenis dokumen terbit
          </p>
        </div>

        <div className="doc-stat-card">
          <div className="doc-stat-top">
            <span>Quotation</span>
            <div className="doc-stat-icon blue">
              <FileText size={15} />
            </div>
          </div>
          <strong className="doc-stat-number">{stats.quotation}</strong>
          <p>
            <span className="trend-blue">↗ Penawaran</span> harga pesanan
          </p>
        </div>

        <div className="doc-stat-card">
          <div className="doc-stat-top">
            <span>Invoice</span>
            <div className="doc-stat-icon indigo">
              <Receipt size={15} />
            </div>
          </div>
          <strong className="doc-stat-number">{stats.invoice}</strong>
          <p>
            <span className="trend-indigo">↗ Tagihan</span> DP &amp; Pelunasan
          </p>
        </div>

        <div className="doc-stat-card">
          <div className="doc-stat-top">
            <span>Surat Jalan</span>
            <div className="doc-stat-icon amber">
              <Truck size={15} />
            </div>
          </div>
          <strong className="doc-stat-number">{stats.suratJalan}</strong>
          <p>
            <span className="trend-amber">↗ Pengiriman</span> serah terima barang
          </p>
        </div>
      </motion.section>

      {/* CONTAINER TABEL RIWAYAT DOKUMEN */}
      <motion.section variants={item} className="documents-table-card">
        {/* TOOLBAR HEADER + SEARCH + KALENDER + DROPDOWN + RESET */}
        <div className="doc-filter-toolbar">
          <div className="doc-toolbar-title">
            <h2>
              Riwayat dokumen{" "}
              <span className="doc-total-pill">
                {filteredDocuments.length}
              </span>
            </h2>
            <p>
              {selectedDate
                ? `Menampilkan dokumen tanggal ${formatDateShort(selectedDate)}`
                : "Dikelompokkan otomatis berdasarkan tanggal penerbitan"}
            </p>
          </div>

          <div className="doc-controls-right">
            <div className="doc-pill-search">
              <Search size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari dokumen..."
              />
            </div>

            {/* FILTER KALENDER TANGGAL */}
            <div
              className={`doc-pill-date ${selectedDate ? "has-date" : ""}`}
              onClick={handleOpenCalendar}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") handleOpenCalendar();
              }}
              title="Pilih tanggal di kalender"
            >
              <CalendarDays size={15} />
              <span>
                {selectedDate ? formatDateShort(selectedDate) : "Pilih Tanggal"}
              </span>
              <input
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter tanggal dokumen"
              />
              {selectedDate && (
                <button
                  type="button"
                  className="doc-date-clear"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedDate("");
                    setCurrentPage(1);
                  }}
                  title="Hapus pilihan tanggal"
                  aria-label="Hapus pilihan tanggal"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <select
              className="doc-pill-select"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter Jenis Dokumen"
            >
              <option value="ALL">Semua Jenis</option>
              <option value="QUOTATION">Quotation</option>
              <option value="INVOICE">Semua Invoice</option>
              <option value="INVOICE_DP">Invoice DP</option>
              <option value="INVOICE_PELUNASAN">Invoice Pelunasan</option>
              <option value="SURAT_JALAN">Surat Jalan</option>
            </select>

            <button
              type="button"
              className={`doc-pill-reset ${
                isFilterModified ? "has-filter" : ""
              }`}
              onClick={handleResetFilters}
            >
              <SlidersHorizontal size={14} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* ISI TABEL TERKELOMPOK TANGGAL */}
        {loading ? (
          <div className="documents-state-box">
            Memuat riwayat dokumen dari database...
          </div>
        ) : error ? (
          <div className="documents-state-box error">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button type="button" onClick={fetchDocuments}>
              <RefreshCw size={13} /> Coba Lagi
            </button>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="documents-state-box">
            Tidak ada dokumen yang sesuai dengan tanggal atau filter yang
            dipilih.
          </div>
        ) : (
          <>
            <div className="documents-table-wrap">
              <table className="documents-table">
                <thead>
                  <tr>
                    <th>NOMOR DOKUMEN</th>
                    <th>JENIS DOKUMEN</th>
                    <th>ID PESANAN</th>
                    <th>PELANGGAN</th>
                    <th>TANGGAL TERBIT</th>
                    <th>STATUS</th>
                    <th style={{ textAlign: "right" }}>AKSI</th>
                  </tr>
                </thead>
                {groupedDocumentsByDate.map((group) => (
                  <tbody key={group.dateKey}>
                    <tr className="doc-date-group-row">
                      <td colSpan={7}>
                        <div className="doc-date-group-header">
                          <CalendarDays size={14} />
                          <span>{group.label}</span>
                          <span className="doc-date-group-badge">
                            {group.items.length} dokumen
                          </span>
                        </div>
                      </td>
                    </tr>

                    {group.items.map((doc) => {
                      const docNum =
                        doc.document_number || doc.doc_number || "-";
                      const rawType = doc.type || doc.doc_type || "";
                      const orderCode =
                        doc.order_code ||
                        doc.orderCode ||
                        doc.order_id ||
                        "-";
                      const customer =
                        doc.customer_name ||
                        doc.customer_institution ||
                        doc.customer ||
                        "-";
                      const issuedDate = formatDateShort(
                        doc.issue_date || doc.issued_date || doc.created_at
                      );
                      const statusLabel =
                        String(doc.status || "TERBIT").toUpperCase() ===
                        "ISSUED"
                          ? "Terbit"
                          : doc.status || "Terbit";

                      return (
                        <tr key={doc.id || docNum}>
                          <td className="doc-num-cell">{docNum}</td>
                          <td>
                            <span className={getDocTypeBadgeClass(rawType)}>
                              <FileText size={12} />
                              {formatDocTypeLabel(rawType)}
                            </span>
                          </td>
                          <td className="doc-order-cell">{orderCode}</td>
                          <td className="doc-customer-cell">{customer}</td>
                          <td className="doc-date-cell">{issuedDate}</td>
                          <td>
                            <span className="doc-status-pill">
                              <span className="dot" />
                              {statusLabel}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "flex-end",
                                gap: "6px",
                              }}
                            >
                              <button
                                type="button"
                                className="btn-doc-view"
                                onClick={() => handleDownloadPdf(doc)}
                                title="Unduh PDF Dokumen"
                                aria-label={`Unduh PDF ${docNum}`}
                              >
                                <Eye size={15} />
                              </button>

                              <button
                                type="button"
                                className="btn-doc-view"
                                onClick={() => setDocToDelete(doc)}
                                title="Hapus Dokumen"
                                aria-label={`Hapus Dokumen ${docNum}`}
                                style={{ color: "#dc2626" }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                ))}
              </table>
            </div>

            {/* FOOTER & PAGINATION */}
            <div className="documents-table-footer">
              <span>
                Menampilkan {paginatedDocuments.length} dari{" "}
                {filteredDocuments.length} dokumen
              </span>

              <div className="documents-pagination">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={14} />
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      className={page === safePage ? "active" : ""}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </motion.section>

      <motion.footer variants={item} className="documents-footer">
        <span>© 2026 SmartOrder OMS</span>
        <span>PT QA&apos;OS Kreasi Indonesia</span>
      </motion.footer>

      <CreateDocumentModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        orders={orders}
        existingDocuments={documents}
        defaultOrderId={orders[0]?.id || ""}
        onSubmitDocument={handleCreateDocumentSubmit}
      />

      {/* MODAL KONFIRMASI HAPUS DOKUMEN */}
      {docToDelete && (
        <div
          className="doc-modal-backdrop"
          style={{ zIndex: 1300 }}
          onClick={() => !isDeleting && setDocToDelete(null)}
        >
          <div
            className="doc-modal-container"
            style={{ maxWidth: "430px", padding: "22px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: "12px",
                marginBottom: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: "#fef2f2",
                    color: "#dc2626",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: "15.5px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Hapus Dokumen Ini?
                  </h3>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: "12.5px",
                      color: "#64748b",
                    }}
                  >
                    Tindakan ini tidak dapat dibatalkan setelah dihapus.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="doc-modal-close"
                onClick={() => setDocToDelete(null)}
                disabled={isDeleting}
                aria-label="Tutup konfirmasi hapus"
              >
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                padding: "12px 14px",
                borderRadius: "10px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: "12.5px",
                color: "#334155",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <span style={{ color: "#64748b" }}>Nomor Dokumen</span>
                <strong style={{ color: "#0f172a" }}>
                  {docToDelete.document_number || docToDelete.doc_number || "-"}
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <span style={{ color: "#64748b" }}>Jenis Dokumen</span>
                <strong>
                  {formatDocTypeLabel(
                    docToDelete.type || docToDelete.doc_type || ""
                  )}
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <span style={{ color: "#64748b" }}>Pesanan / Pelanggan</span>
                <strong style={{ textAlign: "right" }}>
                  {docToDelete.order_code ||
                    docToDelete.orderCode ||
                    docToDelete.order_id ||
                    "-"}{" "}
                  •{" "}
                  {docToDelete.customer_name ||
                    docToDelete.customer_institution ||
                    docToDelete.customer ||
                    "-"}
                </strong>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "8px",
                marginTop: "18px",
              }}
            >
              <button
                type="button"
                className="btn-doc-cancel"
                onClick={() => setDocToDelete(null)}
                disabled={isDeleting}
              >
                Batal
              </button>

              <button
                type="button"
                onClick={handleConfirmDeleteDocument}
                disabled={isDeleting}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#dc2626",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: isDeleting ? "not-allowed" : "pointer",
                  opacity: isDeleting ? 0.7 : 1,
                }}
              >
                <Trash2 size={14} />
                {isDeleting ? "Menghapus..." : "Ya, Hapus Dokumen"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FEEDBACK BERHASIL / GAGAL */}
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
