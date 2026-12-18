import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Download,
  ExternalLink,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import ExcelJS from "exceljs";
import { motion } from "framer-motion";
import { formatDateInput } from "../../../utils/formatDate";
import { scrollReveal } from "../../../components/common/pageTransitionVariants";
import "../../../styles/css/documents.css";
import "../../../styles/css/order-list.css";
import "../../../styles/css/dashboard.css";

const formatCurrency = (value) =>
  new Intl.NumberFormat("id-ID").format(value || 0);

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

// Generate Gambar Chart PNG (Base64) untuk disisipkan ke ExcelJS
function generateSummaryChartBase64(orders) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 340;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);

  // PANEL KIRI: DISTRIBUSI STATUS PESANAN
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 16px Calibri, Arial, sans-serif";
  ctx.fillText("Distribusi Status Pesanan", 28, 34);

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Calibri, Arial, sans-serif";
  ctx.fillText("Jumlah pesanan berdasarkan tahapan operasional", 28, 54);

  const statuses = [
    { label: "Quotation", color: "#64748b" },
    { label: "Menunggu DP", color: "#f59e0b" },
    { label: "Produksi", color: "#4f46e5" },
    { label: "Siap Dikirim", color: "#0284c7" },
    { label: "Selesai", color: "#10b981" },
  ];

  const counts = statuses.map((s) => ({
    ...s,
    value: orders.filter((o) => o.status === s.label).length,
  }));
  const maxCount = Math.max(1, ...counts.map((c) => c.value));

  const chartBaseY = 275;
  const maxBarHeight = 175;
  const startX = 42;
  const barWidth = 52;
  const gap = 36;

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(28, chartBaseY);
  ctx.lineTo(475, chartBaseY);
  ctx.stroke();

  counts.forEach((itemData, idx) => {
    const x = startX + idx * (barWidth + gap);
    const barH = Math.round((itemData.value / maxCount) * maxBarHeight);
    const y = chartBaseY - barH;

    ctx.fillStyle = itemData.color;
    ctx.fillRect(x, y, barWidth, Math.max(barH, 4));

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 13px Calibri, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(itemData.value), x + barWidth / 2, y - 8);

    ctx.fillStyle = "#475569";
    ctx.font = "11px Calibri, Arial, sans-serif";
    ctx.fillText(itemData.label, x + barWidth / 2, chartBaseY + 20);
  });

  // Garis pemisah tengah
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(495, 24);
  ctx.lineTo(495, 316);
  ctx.stroke();

  // PANEL KANAN: TOP 5 NILAI TRANSAKSI TERBESAR
  ctx.textAlign = "left";
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 16px Calibri, Arial, sans-serif";
  ctx.fillText("Top 5 Nilai Transaksi Terbesar", 520, 34);

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Calibri, Arial, sans-serif";
  ctx.fillText("Berdasarkan total nilai pesanan (Rp)", 520, 54);

  const topOrders = [...orders]
    .sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0))
    .slice(0, 5);

  const maxTotal = Math.max(1, ...topOrders.map((o) => Number(o.total) || 0));

  if (topOrders.length === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "13px Calibri, Arial, sans-serif";
    ctx.fillText("Belum ada data transaksi.", 520, 150);
  } else {
    topOrders.forEach((ord, idx) => {
      const rowY = 82 + idx * 46;
      const val = Number(ord.total) || 0;
      const barW = Math.max(12, Math.round((val / maxTotal) * 260));
      const rawName = String(ord.customer || ord.id || "-");
      const custName =
        rawName.length > 22 ? `${rawName.slice(0, 22)}...` : rawName;

      ctx.fillStyle = "#1e293b";
      ctx.font = "bold 12px Calibri, Arial, sans-serif";
      ctx.fillText(custName, 520, rowY);

      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(520, rowY + 6, 260, 14);

      ctx.fillStyle = idx === 0 ? "#2d3270" : "#37649f";
      ctx.fillRect(520, rowY + 6, barW, 14);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 11.5px Calibri, Arial, sans-serif";
      ctx.fillText(`Rp ${formatCurrency(val)}`, 790, rowY + 17);
    });
  }

  return canvas.toDataURL("image/png");
}

export default function DashboardPage({
  user,
  orders = [],
  onSelectOrder,
  onNavigateMenu,
}) {
  const [iframeHeight, setIframeHeight] = useState(1380);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [exporting, setExporting] = useState(false);

  const baseUrl = (
    import.meta.env.VITE_STREAMLIT_URL ||
    "https://dashboardcapstone.streamlit.app"
  ).replace(/\/+$/, "");

  // Gunakan parameter standar agar grafik tetap tampil normal
  const dashboardUrl = `${baseUrl}/?embed=true&embed_options=disable_scrolling&view=1`;

  useEffect(() => {
    const onMessage = (e) => {
      if (
        e.data?.type === "dashboard2-resize" &&
        typeof e.data.height === "number"
      ) {
        setIframeHeight(Math.max(900, e.data.height));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const getGreetingInfo = () => {
    const hour = new Date().getHours();
    if (hour < 11) {
      return { text: "GOOD MORNING", Icon: Sunrise, iconColor: "#fde047" };
    }
    if (hour < 15) {
      return { text: "GOOD AFTERNOON", Icon: Sun, iconColor: "#fde047" };
    }
    if (hour < 19) {
      return { text: "GOOD EVENING", Icon: Sunset, iconColor: "#fdba74" };
    }
    return { text: "GOOD NIGHT", Icon: Moon, iconColor: "#bae6fd" };
  };

  const { text: greetingText, Icon: GreetingIcon, iconColor } = getGreetingInfo();
  const displayName = user?.name || user?.username || "Admin";

  const recentOrders = useMemo(() => {
    return orders.slice(0, 5);
  }, [orders]);

  const handleReload = () => {
    setIsLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  // EXPORT FILE EXCEL ASLI (.xlsx) DENGAN GRAFIK & TABEL RAPI
  const handleDownloadExcel = async () => {
    try {
      setExporting(true);
      const todayIso = formatDateInput();
      const todayReadable = new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "SmartOrder OMS";
      workbook.created = new Date();

      const sheet = workbook.addWorksheet("Ringkasan & Grafik", {
        views: [{ showGridLines: true }],
      });

      sheet.columns = [
        { width: 6 },
        { width: 18 },
        { width: 16 },
        { width: 26 },
        { width: 22 },
        { width: 32 },
        { width: 20 },
        { width: 18 },
        { width: 18 },
      ];

      // 1. Judul Utama
      sheet.mergeCells("A1:I1");
      const titleCell = sheet.getCell("A1");
      titleCell.value =
        "RINGKASAN OPERASIONAL & ANALITIK PENJUALAN - SMARTORDER OMS";
      titleCell.font = {
        name: "Calibri",
        size: 14,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2D3270" },
      };
      titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      sheet.getRow(1).height = 30;

      // Sub-judul
      sheet.mergeCells("A2:I2");
      const subCell = sheet.getCell("A2");
      subCell.value = `PT QA'OS Kreasi Indonesia  |  Tanggal Unduh: ${todayReadable}  |  Oleh: ${displayName}`;
      subCell.font = {
        name: "Calibri",
        size: 10,
        italic: true,
        color: { argb: "FF334155" },
      };
      subCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
      subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      sheet.getRow(2).height = 22;

      // 2. Ringkasan KPI (Baris 4 - 6)
      const totalOmzet = orders.reduce(
        (sum, o) => sum + (Number(o.total) || 0),
        0
      );
      const totalPesanan = orders.length;
      const dalamProduksi = orders.filter(
        (o) => o.status === "Produksi" || o.status === "Siap Dikirim"
      ).length;
      const menungguDp = orders.filter(
        (o) => o.status === "Menunggu DP" || o.status === "Quotation"
      ).length;
      const selesai = orders.filter((o) => o.status === "Selesai").length;

      const kpiBorder = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };

      const setKpiPair = (
        rowIdx,
        labelRange,
        valRange,
        label,
        val,
        isCurrency = false
      ) => {
        sheet.mergeCells(labelRange);
        sheet.mergeCells(valRange);
        const startLabel = labelRange.split(":")[0];
        const startVal = valRange.split(":")[0];

        const lCell = sheet.getCell(startLabel);
        lCell.value = label;
        lCell.font = { bold: true, size: 10.5, color: { argb: "FF1E3A8A" } };
        lCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE0F2FE" },
        };
        lCell.alignment = { vertical: "middle", indent: 1 };

        const vCell = sheet.getCell(startVal);
        vCell.value = val;
        vCell.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
        vCell.alignment = {
          vertical: "middle",
          horizontal: isCurrency ? "right" : "center",
        };
        if (isCurrency) {
          vCell.numFmt = '"Rp "#,##0';
        }

        const row = sheet.getRow(rowIdx);
        row.height = 24;
        [1, 2, 3, 4, 6, 7, 8, 9].forEach((cIdx) => {
          row.getCell(cIdx).border = kpiBorder;
        });
      };

      setKpiPair(4, "A4:B4", "C4:D4", "Total Nilai Transaksi", totalOmzet, true);
      setKpiPair(
        4,
        "F4:G4",
        "H4:I4",
        "Total Pesanan Masuk",
        `${totalPesanan} Pesanan`
      );
      setKpiPair(
        5,
        "A5:B5",
        "C5:D5",
        "Dalam Produksi / Siap Kirim",
        `${dalamProduksi} Pesanan`
      );
      setKpiPair(
        5,
        "F5:G5",
        "H5:I5",
        "Menunggu DP / Quotation",
        `${menungguDp} Pesanan`
      );
      setKpiPair(6, "A6:B6", "C6:D6", "Pesanan Selesai", `${selesai} Pesanan`);

      // 3. Sisipkan Gambar Grafik PNG (Baris 8 s/d 23)
      const chartBase64 = generateSummaryChartBase64(orders);
      const imageId = workbook.addImage({
        base64: chartBase64,
        extension: "png",
      });

      sheet.addImage(imageId, {
        tl: { col: 0, row: 7 },
        ext: { width: 920, height: 325 },
      });

      // 4. Tabel Rincian Pesanan mulai Baris 25
      const tableHeaderRowIdx = 25;
      const headers = [
        "NO",
        "ID PESANAN",
        "TANGGAL",
        "PELANGGAN",
        "PIC / KONTAK",
        "PRODUK & SPESIFIKASI",
        "TOTAL BIAYA",
        "STATUS",
        "TENGGAT WAKTU",
      ];

      const headerRow = sheet.getRow(tableHeaderRowIdx);
      headerRow.height = 26;
      headers.forEach((hText, i) => {
        const cell = headerRow.getCell(i + 1);
        cell.value = hText;
        cell.font = { bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF2D3270" },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal:
            i === 6
              ? "right"
              : i === 0 || i === 2 || i === 7 || i === 8
                ? "center"
                : "left",
        };
        cell.border = kpiBorder;
      });

      const statusColors = {
        Selesai: { bg: "FFDCFCE7", fg: "FF166534" },
        "Siap Dikirim": { bg: "FFDBEAFE", fg: "FF1E40AF" },
        Produksi: { bg: "FFE0E7FF", fg: "FF3730A3" },
        "Menunggu DP": { bg: "FFFEF3C7", fg: "FF92400E" },
        Quotation: { bg: "FFF1F5F9", fg: "FF334155" },
      };

      orders.forEach((ord, idx) => {
        const r = sheet.getRow(tableHeaderRowIdx + 1 + idx);
        r.height = 22;

        r.getCell(1).value = idx + 1;
        r.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

        r.getCell(2).value = ord.id || "-";
        r.getCell(2).font = { bold: true, color: { argb: "FF2D3270" } };
        r.getCell(2).alignment = { vertical: "middle" };

        r.getCell(3).value = ord.date || "-";
        r.getCell(3).alignment = { vertical: "middle", horizontal: "center" };

        r.getCell(4).value = ord.customer || "-";
        r.getCell(4).font = { bold: true };
        r.getCell(4).alignment = { vertical: "middle" };

        r.getCell(5).value = ord.contact || "-";
        r.getCell(5).alignment = { vertical: "middle" };

        r.getCell(6).value = ord.product || "-";
        r.getCell(6).alignment = { vertical: "middle" };

        const totalCell = r.getCell(7);
        totalCell.value = Number(ord.total) || 0;
        totalCell.numFmt = '"Rp "#,##0';
        totalCell.font = { bold: true };
        totalCell.alignment = { vertical: "middle", horizontal: "right" };

        const stCell = r.getCell(8);
        stCell.value = ord.status || "-";
        stCell.alignment = { vertical: "middle", horizontal: "center" };
        const stStyle = statusColors[ord.status] || statusColors.Quotation;
        stCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: stStyle.bg },
        };
        stCell.font = { bold: true, size: 10, color: { argb: stStyle.fg } };

        r.getCell(9).value = ord.deadline || "-";
        r.getCell(9).alignment = { vertical: "middle", horizontal: "center" };

        for (let c = 1; c <= 9; c++) {
          r.getCell(c).border = kpiBorder;
        }
      });

      // Baris Total Akhir
      const footerRowIdx = tableHeaderRowIdx + 1 + Math.max(orders.length, 1);
      const footerRow = sheet.getRow(footerRowIdx);
      footerRow.height = 25;
      sheet.mergeCells(`A${footerRowIdx}:F${footerRowIdx}`);

      const totalLabelCell = footerRow.getCell(1);
      totalLabelCell.value = "TOTAL KESELURUHAN OMZET";
      totalLabelCell.font = { bold: true, size: 11 };
      totalLabelCell.alignment = { vertical: "middle", horizontal: "right" };

      const totalValueCell = footerRow.getCell(7);
      totalValueCell.value = totalOmzet;
      totalValueCell.numFmt = '"Rp "#,##0';
      totalValueCell.font = { bold: true, size: 11, color: { argb: "FF1E3A8A" } };
      totalValueCell.alignment = { vertical: "middle", horizontal: "right" };

      for (let c = 1; c <= 9; c++) {
        const cell = footerRow.getCell(c);
        cell.border = kpiBorder;
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: c === 7 ? "FFE0F2FE" : "FFF1F5F9" },
        };
      }

      // Download file .xlsx
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Ringkasan_Dashboard_QAOS_${todayIso}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const revealProps = {
    variants: scrollReveal,
    initial: "hidden",
    whileInView: "visible",
    viewport: { once: true, amount: 0.12 },
  };

  return (
    <div className="dashboard-page">
      {/* HEADER */}
      <motion.div {...revealProps} className="dashboard-header">
        <div>
          <span className="documents-eyebrow">OVERVIEW & BUSINESS INSIGHT</span>
          <h1>Dashboard &amp; Analitik Bisnis</h1>
          <p>
            Pantau ringkasan pesanan operasional, tren penjualan, dan performa
            produk QA&apos;OS secara real-time.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            className="btn-dash-secondary"
            onClick={handleReload}
            title="Muat ulang grafik analitik"
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="add-order-button"
            onClick={handleDownloadExcel}
            disabled={exporting}
          >
            <Download size={16} />
            {exporting ? "Menyiapkan Excel..." : "Unduh Ringkasan"}
          </button>
        </div>
      </motion.div>

      {/* HERO BANNER SAPAAN */}
      <motion.div {...revealProps} className="dashboard-hero-banner">
        <div className="dashboard-hero-content">
          <span className="dashboard-greeting-pill">
            <GreetingIcon size={13} strokeWidth={2.3} color={iconColor} />
            <span>{greetingText}</span>
          </span>
          <h2>Halo, {displayName}! 👋</h2>
          <p>
            Pantau ringkasan operasional, tren penjualan, dan performa pesanan
            secara real-time pada ekosistem SmartOrder OMS.
          </p>
        </div>

        <div className="dashboard-hero-art" aria-hidden="true">
          <svg
            width="124"
            height="124"
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M60 12L104 37V83L60 108L16 83V37L60 12Z"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M60 12V60M60 60L104 37M60 60L16 37"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </motion.div>

      {/* CONTAINER EMBED DASHBOARD DATA SCIENCE (STREAMLIT) */}
      <motion.div {...revealProps} className="dashboard-embed-wrapper">
        {isLoading && (
          <div className="dashboard-embed-loader">
            <div className="dashboard-spinner" />
            <strong>Memuat Visualisasi Analitik &amp; Grafik Penjualan...</strong>
            <p>
              Menghubungkan ke layanan Data Science. Proses ini membutuhkan waktu
              beberapa detik jika server baru diaktifkan.
            </p>
            <a
              href={baseUrl}
              target="_blank"
              rel="noreferrer"
              className="dashboard-fallback-link"
            >
              <span>Buka dashboard analitik di tab baru</span>
              <ExternalLink size={13} />
            </a>
          </div>
        )}

        {/* Wrapper pemotong untuk menyembunyikan bar 'Built with Streamlit' & 'Fullscreen' */}
        <div
          style={{
            width: "100%",
            height: `${Math.max(850, iframeHeight - 44)}px`,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <iframe
            key={reloadKey}
            src={dashboardUrl}
            title="Dashboard Penjualan SmartOrder OMS"
            scrolling="no"
            onLoad={() => setIsLoading(false)}
            style={{
              width: "100%",
              height: `${iframeHeight}px`,
              border: "none",
              display: "block",
              overflow: "hidden",
              opacity: isLoading ? 0 : 1,
              transition: "opacity 0.25s ease",
            }}
          />
        </div>
      </motion.div>

      {/* PESANAN TERBARU */}
      <motion.section {...revealProps} className="order-table-card">
        <div className="dashboard-recent-toolbar">
          <div>
            <h3>Pesanan Terbaru</h3>
            <p>Daftar pesanan masuk yang sedang berjalan maupun menunggu proses</p>
          </div>

          <button
            type="button"
            className="btn-view-all-orders"
            onClick={() => onNavigateMenu?.("Pesanan")}
          >
            <span>Lihat semua pesanan</span>
            <ArrowRight size={14} />
          </button>
        </div>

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
              {recentOrders.length > 0 ? (
                recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong className="order-id">
                        {String(order.id).length > 10 ? (
                          <>
                            {String(order.id).slice(0, 11)}
                            <br />
                            {String(order.id).slice(11)}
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
                      <button
                        type="button"
                        className="detail-button"
                        onClick={() => onSelectOrder?.(order)}
                        aria-label={`Lihat detail ${order.id}`}
                        title="Lihat detail pesanan"
                      >
                        <ChevronRight size={17} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="empty-orders">
                    Belum ada pesanan tercatat di database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.section>

      <motion.footer {...revealProps} className="order-footer">
        <span>© 2026 SmartOrder OMS</span>
        <span>PT QA&apos;OS Kreasi Indonesia</span>
      </motion.footer>
    </div>
  );
}
