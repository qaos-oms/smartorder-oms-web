import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingBag,
  FileText,
  Package,
  Settings,
  LogOut,
  CircleHelp,
  ExternalLink,
  ChevronLeft,
  X,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";
import logoQaos from "../../assets/logo-qaos.png";

export default function Sidebar({
  activeMenu,
  onMenuChange,
  orderCount = 0,
  isMobileOpen = false,
  onCloseMobile,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const navigate = useNavigate();
  const { logout } = useAuth();

  const mainMenus = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "Pesanan", icon: ShoppingBag, count: orderCount },
    { label: "Dokumen", icon: FileText },
    { label: "Katalog Produk", icon: Package },
  ];

  const handleConfirmLogout = async () => {
    try {
      await logout?.();
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setShowLogoutConfirm(false);
      onCloseMobile?.();
      navigate("/", { replace: true });
    }
  };

  return (
    <>
      {isMobileOpen && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isCollapsed ? "collapsed" : ""} ${
          isMobileOpen ? "mobile-open" : ""
        }`}
      >
        <button
          type="button"
          className="sidebar-toggle-btn"
          onClick={() => setIsCollapsed((prev) => !prev)}
          aria-label={isCollapsed ? "Buka sidebar" : "Tutup sidebar"}
          title={isCollapsed ? "Buka sidebar" : "Tutup sidebar"}
        >
          <ChevronLeft size={14} strokeWidth={2.5} />
        </button>

        <button
          type="button"
          className="sidebar-mobile-close"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
        >
          <X size={16} />
        </button>

        <div className="sidebar-header">
          <div className="brand-logo">
            <img src={logoQaos} alt="Logo PT QA'OS Kreasi Indonesia" />
          </div>

          <div className="brand-info">
            <h2>
              QA&apos;OS <span className="brand-oms">SmartOrder</span>
            </h2>
            <span>ADMIN WORKSPACE</span>
          </div>
        </div>

        <div className="sidebar-section">
          <p className="sidebar-label">MENU UTAMA</p>

          <nav className="sidebar-menu">
            {mainMenus.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.label;

              return (
                <button
                  type="button"
                  key={item.label}
                  className={`sidebar-item ${isActive ? "active" : ""}`}
                  onClick={() => onMenuChange(item.label)}
                  title={isCollapsed ? item.label : undefined}
                >
                  <Icon size={17} strokeWidth={1.8} className="sidebar-icon" />

                  <span className="sidebar-item-label">{item.label}</span>

                  {typeof item.count === "number" && item.count > 0 && (
                    <span className="sidebar-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-section preference-section">
          <p className="sidebar-label">PREFERENSI</p>

          <button
            type="button"
            className={`sidebar-item ${
              activeMenu === "Pengaturan" ? "active" : ""
            }`}
            onClick={() => onMenuChange("Pengaturan")}
            title={isCollapsed ? "Pengaturan" : undefined}
          >
            <Settings size={17} strokeWidth={1.8} className="sidebar-icon" />
            <span className="sidebar-item-label">Pengaturan</span>
          </button>
        </div>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={16} />
            </div>

            <strong>Butuh bantuan?</strong>

            <p>Hubungi tim pengelola sistem jika ada kendala.</p>

            <button
              type="button"
              className="help-link"
              onClick={() => {
                onCloseMobile?.();
                setShowHelpModal(true);
              }}
            >
              Pusat bantuan
              <ExternalLink size={11} />
            </button>
          </div>

          <button
            type="button"
            className="sidebar-item logout"
            onClick={() => setShowLogoutConfirm(true)}
            title={isCollapsed ? "Keluar" : undefined}
          >
            <LogOut size={17} strokeWidth={1.8} className="sidebar-icon" />
            <span className="sidebar-item-label">Keluar</span>
          </button>
        </div>
      </aside>

      {/* MODAL KONFIRMASI LOGOUT */}
      {showLogoutConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1200,
            background: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "380px",
              background: "#ffffff",
              borderRadius: "18px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 24px 48px -12px rgba(15, 23, 42, 0.22)",
              padding: "24px",
              textAlign: "center",
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
          >
            <div
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "14px",
                background: "#fef2f2",
                border: "1px solid #fee2e2",
                color: "#dc2626",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "14px",
              }}
            >
              <LogOut size={20} />
            </div>

            <h3
              id="logout-confirm-title"
              style={{
                margin: "0 0 8px",
                fontSize: "17px",
                fontWeight: 700,
                color: "#0f172a",
              }}
            >
              Keluar dari Workspace?
            </h3>

            <p
              style={{
                margin: "0 0 20px",
                fontSize: "13px",
                lineHeight: 1.55,
                color: "#475569",
              }}
            >
              Sesi akun admin Anda akan diakhiri dan Anda perlu masuk kembali
              untuk mengakses sistem.
            </p>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                style={{
                  flex: 1,
                  height: "40px",
                  borderRadius: "11px",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  color: "#475569",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Batal
              </button>

              <button
                type="button"
                onClick={handleConfirmLogout}
                style={{
                  flex: 1,
                  height: "40px",
                  borderRadius: "11px",
                  border: "none",
                  background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <LogOut size={14} />
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PUSAT BANTUAN */}
      {showHelpModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1200,
            background: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setShowHelpModal(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "430px",
              background: "#ffffff",
              borderRadius: "18px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 24px 48px -12px rgba(15, 23, 42, 0.22)",
              padding: "24px",
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-modal-title"
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "14px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "11px",
                    background: "#eff6ff",
                    border: "1px solid #dbeafe",
                    color: "#2563eb",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CircleHelp size={19} />
                </div>
                <div>
                  <h3
                    id="help-modal-title"
                    style={{
                      margin: 0,
                      fontSize: "16px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Pusat Bantuan QA&apos;OS SmartOrder
                  </h3>
                  <span style={{ fontSize: "12px", color: "#64748b" }}>
                    PT QA&apos;OS Kreasi Indonesia
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                aria-label="Tutup bantuan"
                style={{
                  width: "30px",
                  height: "30px",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  color: "#64748b",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "14px 16px",
                marginBottom: "16px",
                fontSize: "13px",
                color: "#334155",
                lineHeight: 1.55,
              }}
            >
              <strong
                style={{
                  display: "block",
                  marginBottom: "8px",
                  color: "#0f172a",
                  fontSize: "13.5px",
                }}
              >
                Panduan Singkat Penggunaan:
              </strong>
              <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "6px" }}>
                <li>
                  <strong>Pesanan &amp; AI:</strong> Buat pesanan di menu{" "}
                  <em>Pesanan</em>; estimasi waktu produksi otomatis dihitung sistem AI.
                </li>
                <li>
                  <strong>Dokumen:</strong> Terbitkan Quotation, Invoice, atau Surat
                  Jalan melalui menu <em>Dokumen</em>.
                </li>
                <li>
                  <strong>Laporan Excel:</strong> Klik <em>Unduh Ringkasan</em> di
                  kanan atas <em>Dashboard</em> untuk export rekap penjualan.
                </li>
              </ul>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                style={{
                  flex: 1,
                  height: "40px",
                  borderRadius: "11px",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  color: "#475569",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Tutup
              </button>

              <a
                href="https://wa.me/6285218339171?text=Halo%20Tim%20IT%20SmartOrder%20OMS%2C%20saya%20membutuhkan%20bantuan."
                target="_blank"
                rel="noreferrer"
                style={{
                  flex: 1.3,
                  height: "40px",
                  borderRadius: "11px",
                  background: "linear-gradient(135deg, #2d3270 0%, #2660a4 100%)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                Hubungi Admin IT
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}