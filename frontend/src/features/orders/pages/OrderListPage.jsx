import { useMemo, useState } from "react";
import {
  Search,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Trash2,
  X,
  Loader2,
} from "lucide-react";

import { AnimatePresence, motion } from "framer-motion";
import PageTransition from "../../../components/common/PageTransition";
import { item } from "../../../components/common/pageTransitionVariants";
import ActionFeedbackModal from "../../../components/common/ActionFeedbackModal";
import { orderApi } from "../../../services/orderService";
import "../../../styles/css/documents.css";
import "../../../styles/css/order-list.css";

const formatCurrency = (value) =>
  new Intl.NumberFormat("id-ID").format(value || 0);

const formatTwoDigits = (value) => String(value).padStart(2, "0");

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

export default function OrderListPage({
  orders = [],
  loading = false,
  error = "",
  onRetry,
  onCreateOrder,
  onSelectOrder,
  onDeleteOrder,
}) {
  const [activeTab, setActiveTab] = useState("Semua Pesanan");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [page, setPage] = useState(1);

  const [orderToDelete, setOrderToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState({
    isOpen: false,
    variant: "success",
    title: "",
    message: "",
    badgeText: "",
  });

  const summaryStats = useMemo(() => {
    const totalOrders = orders.length;
    const needAction = orders.filter(
      (o) => o.status === "Quotation" || o.status === "Menunggu DP"
    ).length;
    const inProduction = orders.filter(
      (o) => o.status === "Produksi" || o.status === "Siap Dikirim"
    ).length;
    const completed = orders.filter((o) => o.status === "Selesai").length;
    const active = orders.filter((o) => o.status !== "Selesai").length;

    return {
      totalOrders,
      needAction,
      inProduction,
      completed,
      active,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const keyword = search.trim().toLowerCase();

      const matchesSearch =
        (order.id || "").toLowerCase().includes(keyword) ||
        (order.customer || "").toLowerCase().includes(keyword) ||
        (order.contact || "").toLowerCase().includes(keyword) ||
        (order.product || "").toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "Semua Status" || order.status === statusFilter;

      const matchesTab =
        activeTab === "Semua Pesanan" ||
        (activeTab === "Aktif" && order.status !== "Selesai") ||
        (activeTab === "Selesai" && order.status === "Selesai");

      return matchesSearch && matchesStatus && matchesTab;
    });
  }, [orders, search, statusFilter, activeTab]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleOrders = filteredOrders.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const changeTab = (tab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const changeSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const changeStatus = (value) => {
    setStatusFilter(value);
    setPage(1);
  };

  const resetFilters = () => {
    setActiveTab("Semua Pesanan");
    setSearch("");
    setStatusFilter("Semua Status");
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!orderToDelete || isDeleting) return;
    const targetId = orderToDelete.id;
    const targetCustomer = orderToDelete.customer;

    try {
      setIsDeleting(true);
      await Promise.all([
        orderApi.delete(targetId),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);

      setOrderToDelete(null);
      onDeleteOrder?.(targetId);

      setFeedback({
        isOpen: true,
        variant: "success",
        title: "Pesanan Berhasil Dihapus!",
        message: `Pesanan ${targetId} (${targetCustomer}) telah dihapus secara permanen dari sistem.`,
        badgeText: targetId,
      });
    } catch (err) {
      setOrderToDelete(null);
      setFeedback({
        isOpen: true,
        variant: "danger",
        title: "Gagal Menghapus Pesanan",
        message:
          err.message ||
          "Terjadi kendala saat menghapus pesanan dari server. Silakan coba lagi.",
        badgeText: "",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <PageTransition className="order-page">
      <motion.div variants={item} className="order-heading">
        <div>
          <span className="documents-eyebrow">ORDER MANAGEMENT</span>
          <h1>Daftar Pesanan</h1>
          <p>Kelola seluruh pesanan pelanggan dalam satu tempat.</p>
        </div>

        <button
          type="button"
          className="add-order-button"
          onClick={() => onCreateOrder?.()}
        >
          <Plus size={18} />
          Tambah Pesanan
        </button>
      </motion.div>

      <motion.section variants={item} className="order-summary">
        <div className="summary-card">
          <span>Total pesanan</span>
          <strong>{formatTwoDigits(summaryStats.totalOrders)}</strong>
        </div>
        <div className="summary-card">
          <span>Perlu diproses</span>
          <strong>{formatTwoDigits(summaryStats.needAction)}</strong>
        </div>
        <div className="summary-card">
          <span>Dalam produksi</span>
          <strong>{formatTwoDigits(summaryStats.inProduction)}</strong>
        </div>
        <div className="summary-card">
          <span>Selesai bulan ini</span>
          <strong>{formatTwoDigits(summaryStats.completed)}</strong>
        </div>
      </motion.section>

      <motion.section variants={item} className="order-table-card">
        <div className="order-toolbar">
          <div className="order-tabs">
            {[
              { label: "Semua Pesanan", count: summaryStats.totalOrders },
              { label: "Aktif", count: summaryStats.active },
              { label: "Selesai", count: summaryStats.completed },
            ].map((tab) => (
              <button
                type="button"
                key={tab.label}
                className={`order-tab ${
                  activeTab === tab.label ? "selected" : ""
                }`}
                onClick={() => changeTab(tab.label)}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <div className="order-controls">
            <div className="order-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => changeSearch(e.target.value)}
                placeholder="Cari pesanan..."
              />
            </div>

            <div className="status-select-wrap">
              <select
                value={statusFilter}
                onChange={(e) => changeStatus(e.target.value)}
                aria-label="Filter status"
              >
                <option>Semua Status</option>
                <option>Quotation</option>
                <option>Menunggu DP</option>
                <option>Produksi</option>
                <option>Siap Dikirim</option>
                <option>Selesai</option>
              </select>
              <ChevronDown size={15} />
            </div>

            <button
              type="button"
              className="filter-button"
              onClick={resetFilters}
              title="Reset semua filter"
            >
              <SlidersHorizontal size={15} />
              Reset
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeTab}-${safePage}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="order-table-scroll">
              <table className="order-table">
                <thead>
                  <tr>
                    <th>ID PESANAN</th>
                    <th>PELANGGAN</th>
                    <th>PRODUK</th>
                    <th>TOTAL</th>
                    <th>STATUS</th>
                    <th>TENGGAT WAKTU</th>
                    <th>AKSI</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="empty-orders">
                        Memuat daftar pesanan dari database...
                      </td>
                    </tr>
                  ) : error ? (
                    <tr>
                      <td colSpan="7" className="empty-orders">
                        {error}{" "}
                        {onRetry && (
                          <button
                            type="button"
                            onClick={onRetry}
                            style={{
                              marginLeft: "8px",
                              textDecoration: "underline",
                              cursor: "pointer",
                            }}
                          >
                            Coba lagi
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : visibleOrders.length > 0 ? (
                    visibleOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <strong className="order-id">
                            {order.id.length > 10 ? (
                              <>
                                {order.id.slice(0, 11)}
                                <br />
                                {order.id.slice(11)}
                              </>
                            ) : (
                              order.id
                            )}
                          </strong>
                          <span className="cell-subtext">{order.date}</span>
                        </td>

                        <td>
                          <strong className="customer-name">
                            {order.customer}
                          </strong>
                          <span className="cell-subtext">{order.contact}</span>
                        </td>

                        <td className="product-cell">{order.product}</td>

                        <td>
                          <strong className="order-total">
                            Rp {formatCurrency(order.total)}
                          </strong>
                        </td>

                        <td>
                          <StatusBadge status={order.status} />
                        </td>

                        <td className="deadline-cell">{order.deadline}</td>

                        <td>
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <button
                              type="button"
                              className="detail-button"
                              onClick={() => onSelectOrder?.(order)}
                              aria-label={`Lihat detail ${order.id}`}
                              title="Lihat detail pesanan"
                            >
                              <ChevronRight size={17} />
                            </button>

                            <button
                              type="button"
                              className="detail-button"
                              onClick={() => setOrderToDelete(order)}
                              aria-label={`Hapus pesanan ${order.id}`}
                              title="Hapus pesanan"
                              style={{ color: "#DC2626" }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="empty-orders">
                        Pesanan tidak ditemukan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="order-pagination">
              <span>
                Menampilkan {visibleOrders.length} dari {filteredOrders.length}{" "}
                pesanan
              </span>

              <div className="pagination-buttons">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setPage((current) => current - 1)}
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={16} />
                </button>

                {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                  (number) => (
                    <button
                      type="button"
                      key={number}
                      className={safePage === number ? "current-page" : ""}
                      onClick={() => setPage(number)}
                    >
                      {number}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.section>

      <motion.footer variants={item} className="order-footer">
        <span>© 2026 SmartOrder OMS</span>
        <span>PT QA&apos;OS Kreasi Indonesia</span>
      </motion.footer>

      {/* MODAL KONFIRMASI HAPUS PESANAN */}
      {orderToDelete && (
        <div
          className="doc-modal-backdrop"
          style={{ zIndex: 1300 }}
          onClick={() => !isDeleting && setOrderToDelete(null)}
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
                    background: "#FEF2F2",
                    color: "#DC2626",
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
                      color: "#0F172A",
                    }}
                  >
                    Hapus Pesanan Ini?
                  </h3>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: "12.5px",
                      color: "#64748B",
                    }}
                  >
                    Pesanan beserta rincian produk, pembayaran, riwayat status, dan dokumen yang tertaut akan dihapus permanen.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="doc-modal-close"
                onClick={() => setOrderToDelete(null)}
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
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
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
                <span style={{ color: "#64748B" }}>ID Pesanan</span>
                <strong style={{ color: "#0F172A" }}>{orderToDelete.id}</strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <span style={{ color: "#64748B" }}>Pelanggan</span>
                <strong>{orderToDelete.customer}</strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <span style={{ color: "#64748B" }}>Total Nilai</span>
                <strong>Rp {formatCurrency(orderToDelete.total)}</strong>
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
                onClick={() => setOrderToDelete(null)}
                disabled={isDeleting}
              >
                Batal
              </button>

              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#DC2626",
                  color: "#FFFFFF",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: isDeleting ? "not-allowed" : "pointer",
                  opacity: isDeleting ? 0.75 : 1,
                }}
              >
                {isDeleting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Trash2 size={14} />
                )}
                {isDeleting ? "Menghapus..." : "Ya, Hapus Pesanan"}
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
