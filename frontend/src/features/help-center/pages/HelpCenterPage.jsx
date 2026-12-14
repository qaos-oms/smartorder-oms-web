import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileText,
  HelpCircle,
  LifeBuoy,
  Mail,
  MessageCircle,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import PageTransition from "../../../components/common/PageTransition";
import { item } from "../../../components/common/pageTransitionVariants";
import "../../../styles/css/help-center.css";

const QUICK_GUIDES = [
  {
    step: "01",
    title: "Kelola Katalog Produk",
    desc: "Tambahkan jenis produk, pilihan material bahan, dan harga referensi agar pembuatan pesanan lebih cepat.",
    menu: "Katalog Produk",
    Icon: Package,
  },
  {
    step: "02",
    title: "Catat & Pantau Pesanan",
    desc: "Buat pesanan pelanggan, pantau estimasi durasi produksi dari AI, dan perbarui tahapan status pesanan.",
    menu: "Pesanan",
    Icon: ShoppingBag,
  },
  {
    step: "03",
    title: "Terbitkan Dokumen",
    desc: "Buat dokumen Quotation, Invoice, atau Surat Jalan secara otomatis dari data pesanan yang tercatat.",
    menu: "Dokumen",
    Icon: FileText,
  },
];

const FAQ_ITEMS = [
  {
    q: "Mengapa estimasi waktu produksi masih bertuliskan 'Menunggu prediksi'?",
    a: "Estimasi waktu diproses oleh layanan AI secara otomatis saat pesanan baru dibuat atau diperbarui. Jika server AI baru aktif dari mode sleep, tunggu beberapa detik lalu muat ulang halaman detail pesanan.",
  },
  {
    q: "Bagaimana cara mengubah status pesanan ke tahap Produksi atau Selesai?",
    a: "Buka menu Pesanan, klik ikon panah (>) di sebelah kanan baris pesanan untuk masuk ke halaman Detail Pesanan, lalu ubah status operasional pada panel status dan simpan perubahan.",
  },
  {
    q: "Mengapa grafik analitik di halaman Dashboard memerlukan waktu beberapa detik saat dibuka?",
    a: "Dashboard mengambil visualisasi langsung dari layanan Data Science. Jika layanan sedang bersiap, cukup tunggu hingga indikator loading selesai atau klik tombol Refresh di kanan atas Dashboard.",
  },
  {
    q: "Bagaimana cara mengunduh laporan rekap pesanan dalam format Excel?",
    a: "Masuk ke halaman Dashboard, lalu klik tombol 'Unduh Ringkasan' di pojok kanan atas. Sistem akan menghasilkan file Excel (.xlsx) lengkap dengan ringkasan KPI, grafik, dan tabel rincian pesanan.",
  },
  {
    q: "Bagaimana cara mengganti nama, email, atau foto profil admin?",
    a: "Buka menu Pengaturan di bagian bawah sidebar, ubah informasi profil atau unggah foto baru (maksimal 10 MB), lalu klik tombol 'Simpan Perubahan'.",
  },
];

export default function HelpCenterPage({ onNavigateMenu }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const filteredFaqs = FAQ_ITEMS.filter(
    (faq) =>
      faq.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleFaq = (idx) => {
    setOpenFaqIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <PageTransition className="help-page">
      {/* HEADER */}
      <motion.div variants={item} className="help-header">
        <div>
          <span className="help-eyebrow">SUPPORT &amp; DOCUMENTATION</span>
          <h1>Pusat Bantuan</h1>
          <p>
            Panduan penggunaan operasional, jawaban kendala umum, dan dukungan
            teknis QA&apos;OS SmartOrder.
          </p>
        </div>

        <div className="help-status-pill">
          <CheckCircle2 size={15} />
          <span>Semua Layanan Sistem Aktif</span>
        </div>
      </motion.div>

      {/* SEARCH BAR FAQ */}
      <motion.div variants={item} className="help-search-card">
        <div className="help-search-copy">
          <h2>Ada yang bisa kami bantu hari ini?</h2>
          <p>Cari topik panduan atau kendala operasional dengan cepat.</p>
        </div>

        <div className="help-search-input-wrap">
          <Search size={17} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari pertanyaan, misal: prediksi AI, cetak dokumen, export Excel..."
          />
        </div>
      </motion.div>

      {/* PANDUAN SINGKAT ALUR KERJA */}
      <motion.section variants={item} className="help-section">
        <div className="help-section-title">
          <BookOpen size={17} />
          <h3>Alur Kerja Operasional</h3>
        </div>

        <div className="help-guides-grid">
          {QUICK_GUIDES.map((guide) => {
            const IconComponent = guide.Icon;
            return (
              <div key={guide.step} className="help-guide-card">
                <div className="help-guide-top">
                  <span className="help-guide-icon">
                    <IconComponent size={18} />
                  </span>
                  <span className="help-guide-step">LANGKAH {guide.step}</span>
                </div>
                <h4>{guide.title}</h4>
                <p>{guide.desc}</p>
                <button
                  type="button"
                  className="help-guide-link"
                  onClick={() => onNavigateMenu?.(guide.menu)}
                >
                  <span>Buka {guide.menu}</span>
                  <Sparkles size={13} />
                </button>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* FAQ ACCORDION */}
      <motion.section variants={item} className="help-section">
        <div className="help-section-title">
          <HelpCircle size={17} />
          <h3>Pertanyaan yang Sering Diajukan (FAQ)</h3>
        </div>

        <div className="help-faq-list">
          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={faq.q}
                  className={`help-faq-item ${isOpen ? "open" : ""}`}
                >
                  <button
                    type="button"
                    className="help-faq-question"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                  >
                    <span>{faq.q}</span>
                    <ChevronDown size={17} className="help-faq-chevron" />
                  </button>
                  {isOpen && <div className="help-faq-answer">{faq.a}</div>}
                </div>
              );
            })
          ) : (
            <div className="help-faq-empty">
              Tidak ditemukan pertanyaan yang cocok dengan kata kunci &ldquo;
              {searchQuery}&rdquo;.
            </div>
          )}
        </div>
      </motion.section>

      {/* KONTAK DUKUNGAN */}
      <motion.section variants={item} className="help-contact-card">
        <div className="help-contact-info">
          <div className="help-contact-icon">
            <LifeBuoy size={20} />
          </div>
          <div>
            <h3>Masih butuh bantuan teknis?</h3>
            <p>
              Hubungi tim administrator atau dukungan teknis PT QA&apos;OS
              Kreasi Indonesia jika menemui kendala pada sistem.
            </p>
          </div>
        </div>

        <div className="help-contact-actions">
        <a
            href="mailto:support@qaoskreasi.id?subject=Bantuan%20QA'OS%20SmartOrder"
            className="help-btn-secondary"
          >
            <Mail size={15} />
            <span>Email Support</span>
          </a>
          <a
            href="https://wa.me/6281200000000?text=Halo%20Tim%20IT%20QA'OS%20SmartOrder%2C%20saya%20membutuhkan%20bantuan."
            target="_blank"
            rel="noreferrer"
            className="help-btn-primary"
          >
            <MessageCircle size={15} />
            <span>Hubungi Admin IT</span>
          </a>
        </div>
      </motion.section>
    </PageTransition>
  );
}