import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  Layers,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import logoQaos from "../../../assets/logo-qaos.png";
import "../../../styles/css/landing.css";

const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.14,
      delayChildren: 0.06,
    },
  },
};

const glideDown = {
  hidden: { opacity: 0, y: -16 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.8,
      ease: "easeInOut",
    },
  },
};

const revealUp = {
  hidden: { opacity: 0, y: 22 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.8,
      delay,
      ease: "easeInOut",
    },
  }),
};

const WORKFLOW_STEPS = [
  {
    num: "01",
    tag: "KATALOG & ORDER",
    title: "Pencatatan Pesanan Terstruktur",
    desc: "Admin menginput detail pesanan pelanggan berdasarkan katalog produk, material bahan, dan standar harga perusahaan.",
  },
  {
    num: "02",
    tag: "PREDIKSI AI",
    title: "Estimasi Durasi Produksi Otomatis",
    desc: "Sistem AI menghitung perkiraan waktu pengerjaan secara cerdas sehingga jadwal produksi lebih terukur.",
  },
  {
    num: "03",
    tag: "DOKUMEN & LAPORAN",
    title: "Penerbitan Dokumen & Rekap Real-time",
    desc: "Terbitkan Quotation, Invoice, serta Surat Jalan secara instan dan pantau performa bisnis melalui Dashboard.",
  },
];

export default function LandingPage() {
  return (
    <div className="lp-wrapper">
      {/* FLOATING FROSTED GLASS TOPBAR */}
      <header className="lp-navbar-wrap">
        <motion.div
          className="lp-glass-navbar"
          initial={{ opacity: 0, y: -18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: "easeInOut" }}
        >
          <a href="#beranda" className="lp-brand">
            <div className="lp-brand-logo">
              <img src={logoQaos} alt="Logo PT QA'OS Kreasi Indonesia" />
            </div>
            <div className="lp-brand-text">
              <span className="lp-brand-name">
                QA&apos;OS <span>SmartOrder</span>
              </span>
              <small className="lp-brand-sub">PT QA&apos;OS Kreasi Indonesia</small>
            </div>
          </a>

          <nav className="lp-nav-links" aria-label="Navigasi Utama">
            <a href="#beranda">Beranda</a>
            <a href="#fitur">Fitur Utama</a>
            <a href="#alur">Alur Kerja</a>
            <a href="#keunggulan">Keunggulan</a>
          </nav>
        </motion.div>
      </header>

      {/* HERO SECTION DENGAN ANIMATED HIGH-CONTRAST BLUE & WHITE WAVES */}
      <section id="beranda" className="lp-hero">
        <div className="lp-aurora-stage" aria-hidden="true">
          <motion.div
            className="lp-aurora-wave lp-wave-deep"
            animate={{
              x: ["-15%", "28%", "-8%", "-15%"],
              y: ["-10%", "18%", "-5%", "-10%"],
              scale: [1, 1.18, 0.95, 1],
            }}
            transition={{
              duration: 9,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <motion.div
            className="lp-aurora-wave lp-wave-white-1"
            animate={{
              x: ["22%", "-26%", "15%", "22%"],
              y: ["-8%", "20%", "-12%", "-8%"],
              scale: [1.05, 0.92, 1.15, 1.05],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <motion.div
            className="lp-aurora-wave lp-wave-cyan"
            animate={{
              x: ["18%", "-22%", "24%", "18%"],
              y: ["14%", "-18%", "8%", "14%"],
              scale: [0.95, 1.16, 1, 0.95],
            }}
            transition={{
              duration: 10.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <motion.div
            className="lp-aurora-wave lp-wave-white-2"
            animate={{
              x: ["-18%", "24%", "-14%", "-18%"],
              y: ["16%", "-14%", "10%", "16%"],
            }}
            transition={{
              duration: 8.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </div>

        <div className="lp-hero-fade-bottom" aria-hidden="true" />

        <div className="lp-container lp-hero-grid">
          {/* KOLOM KIRI */}
          <motion.div
            className="lp-hero-copy"
            variants={staggerContainer}
            initial="hidden"
            animate="show"
          >
            <motion.div variants={glideDown} className="lp-hero-pill">
              <Sparkles size={14} />
              <span>ENTERPRISE ORDER MANAGEMENT SYSTEM</span>
            </motion.div>

            <motion.h1 variants={glideDown}>
              Transformasi Digital Manajemen{" "}
              <span className="lp-title-accent">Pesanan &amp; Produksi.</span>
            </motion.h1>

            <motion.p variants={glideDown} className="lp-hero-desc">
              Platform operasional terpadu untuk{" "}
              <strong>PT QA&apos;OS Kreasi Indonesia</strong>—mengintegrasikan
              pencatatan pesanan, prediksi durasi produksi berbasis AI,
              penerbitan dokumen transaksi, dan analitik dalam satu sistem.
            </motion.p>

            <motion.div variants={glideDown} className="lp-hero-cta">
              <Link to="/login" className="lp-btn-modern-primary">
                <span>Masuk ke Workspace</span>
                <span className="lp-btn-icon-circle">
                  <ArrowRight size={15} />
                </span>
              </Link>

              <a href="#fitur" className="lp-btn-modern-glass">
                <span>Pelajari Fitur</span>
              </a>
            </motion.div>

            <motion.div variants={glideDown} className="lp-hero-footnote">
              <Building2 size={15} />
              <span>
                Sistem Internal Resmi • <strong>PT QA&apos;OS Kreasi Indonesia</strong>
              </span>
            </motion.div>
          </motion.div>

          {/* KOLOM KANAN: GLASS ORBIT BRAND EMBLEM VISUAL */}
          <motion.div
            className="lp-hero-visual-stage"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.2, ease: "easeInOut" }}
          >
            <div className="lp-orbit-container">
              <motion.div
                className="lp-orbit-ring lp-ring-outer"
                animate={{ rotate: 360 }}
                transition={{ duration: 34, repeat: Infinity, ease: "linear" }}
              >
                <span className="lp-orbit-node node-top" />
                <span className="lp-orbit-node node-bottom" />
              </motion.div>

              <motion.div
                className="lp-orbit-ring lp-ring-inner"
                animate={{ rotate: -360 }}
                transition={{ duration: 26, repeat: Infinity, ease: "linear" }}
              >
                <span className="lp-orbit-node node-left" />
              </motion.div>

              <motion.div
                className="lp-emblem-glass-card"
                animate={{ y: [-5, 5, -5] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
              >
                <div className="lp-emblem-logo-box">
                  <img src={logoQaos} alt="Logo PT QA'OS Kreasi Indonesia" />
                </div>
                <span className="lp-emblem-tag">QA&apos;OS SMARTORDER</span>
                <strong>PT QA&apos;OS Kreasi Indonesia</strong>
                <small>Integrated Apparel &amp; Production Hub</small>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* BENTO GRID FITUR UNGGULAN */}
      <section id="fitur" className="lp-section">
        <div className="lp-container">
          <motion.div
            className="lp-section-head"
            variants={revealUp}
            custom={0}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            <span className="lp-eyebrow">KAPABILITAS UTAMA</span>
            <h2>Satu Platform untuk Seluruh Siklus Order</h2>
            <p>
              Dirancang khusus untuk mendukung kecepatan dan ketepatan operasional
              produksi PT QA&apos;OS Kreasi Indonesia.
            </p>
          </motion.div>

          <div className="lp-bento-grid">
            <motion.div
              className="lp-bento-card lp-bento-wide"
              variants={revealUp}
              custom={0.06}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
            >
              <div className="lp-bento-content">
                <div className="lp-bento-badge">
                  <Bot size={14} /> AI PRODUCTION ENGINE
                </div>
                <h3>Prediksi Durasi Pengerjaan Otomatis</h3>
                <p>
                  Membantu tim admin menentukan jadwal selesai produksi dengan
                  lebih akurat berdasarkan kuantitas dan spesifikasi pesanan.
                </p>
              </div>
              <div className="lp-bento-visual">
                <div className="lp-mini-pill-row">
                  <span>Estimasi Produksi</span>
                  <span className="ok">Berbasis AI</span>
                </div>
                <div className="lp-mini-kpi">
                  <div>
                    <small>Parameter</small>
                    <strong>Multi-Faktor</strong>
                  </div>
                  <div>
                    <small>Output</small>
                    <strong>Real-time</strong>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="lp-bento-card"
              variants={revealUp}
              custom={0.14}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
            >
              <div className="lp-bento-badge">
                <FileCheck2 size={14} /> DOCUMENT CENTER
              </div>
              <h3>Quotation, Invoice &amp; Surat Jalan</h3>
              <p>
                Terbitkan dokumen administrasi resmi perusahaan dalam hitungan
                detik tanpa pengetikan ulang.
              </p>
              <div className="lp-doc-chips">
                <span>QUOTATION</span>
                <span>INVOICE</span>
                <span>SURAT JALAN</span>
              </div>
            </motion.div>

            <motion.div
              className="lp-bento-card"
              variants={revealUp}
              custom={0.22}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
            >
              <div className="lp-bento-badge">
                <BarChart3 size={14} /> LIVE ANALYTICS
              </div>
              <h3>Dashboard Visual &amp; Export Excel</h3>
              <p>
                Pantau ringkasan omzet dan distribusi status pesanan, lalu unduh
                laporan lengkap dalam format Excel (.xlsx).
              </p>
              <div className="lp-mini-chart">
                <span style={{ height: "42%" }} />
                <span style={{ height: "64%" }} />
                <span style={{ height: "54%" }} />
                <span style={{ height: "82%" }} />
                <span className="peak" style={{ height: "100%" }} />
              </div>
            </motion.div>

            <motion.div
              className="lp-bento-card lp-bento-wide"
              variants={revealUp}
              custom={0.3}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
            >
              <div className="lp-bento-content">
                <div className="lp-bento-badge">
                  <Layers size={14} /> MASTER CATALOG &amp; TRACKING
                </div>
                <h3>Katalog Produk Terpusat &amp; Status Terpantau</h3>
                <p>
                  Kelola daftar produk, pilihan material kain, serta tahapan
                  status pesanan dari penawaran hingga pengiriman.
                </p>
              </div>
              <div className="lp-bento-visual lp-visual-status">
                <div className="lp-track-step done">
                  <CheckCircle2 size={15} /> Quotation &amp; Pembayaran
                </div>
                <div className="lp-track-step active">
                  <Zap size={15} /> Tahap Produksi
                </div>
                <div className="lp-track-step">
                  <PackageCheck size={15} /> Siap Dikirim &amp; Selesai
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* WORKFLOW SECTION */}
      <section id="alur" className="lp-section lp-section-alt">
        <div className="lp-container">
          <motion.div
            className="lp-section-head"
            variants={revealUp}
            custom={0}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            <span className="lp-eyebrow">ALUR KERJA TERINTEGRASI</span>
            <h2>Dari Pesanan Masuk hingga Pengiriman dalam 3 Langkah</h2>
          </motion.div>

          <div className="lp-steps-grid">
            {WORKFLOW_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                className="lp-step-card"
                variants={revealUp}
                custom={idx * 0.16}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
              >
                <div className="lp-step-top">
                  <span className="lp-step-num">{step.num}</span>
                  <span className="lp-step-tag">{step.tag}</span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section id="keunggulan" className="lp-section">
        <div className="lp-container">
          <motion.div
            className="lp-cta-box"
            variants={revealUp}
            custom={0.1}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            <div className="lp-cta-glow" aria-hidden="true" />
            <div className="lp-cta-badges">
              <span>
                <Clock size={14} /> Efisiensi Operasional
              </span>
              <span>
                <FileSpreadsheet size={14} /> Rekap Otomatis
              </span>
              <span>
                <ShieldCheck size={14} /> Workspace Terproteksi
              </span>
            </div>

            <h2>Siap Mengelola Operasional QA&apos;OS SmartOrder?</h2>
            <p>
              Masuk ke Admin Workspace PT QA&apos;OS Kreasi Indonesia untuk
              memantau pesanan aktif, menjalankan prediksi AI, dan menerbitkan
              dokumen.
            </p>

            <Link to="/login" className="lp-btn-modern-primary lp-cta-btn">
              <span>Masuk ke Workspace Sekarang</span>
              <span className="lp-btn-icon-circle">
                <ArrowRight size={15} />
              </span>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-footer-brand">
            <img src={logoQaos} alt="Logo" />
            <strong>QA&apos;OS SmartOrder</strong>
            <span>• PT QA&apos;OS Kreasi Indonesia</span>
          </div>
          <p>© 2026 QA&apos;OS SmartOrder. Seluruh hak cipta dilindungi.</p>
        </div>
      </footer>
    </div>
  );
}