# SmartOrder OMS

SmartOrder OMS adalah aplikasi **Order Management System** untuk PT QA'OS Kreasi Indonesia. Aplikasi ini membantu tim mencatat dan memantau pesanan, mengelola katalog produk dan harga, memantau pembayaran, serta membuat dokumen pesanan yang dapat diunduh sebagai PDF. Fitur AI dapat mengekstrak rincian pesanan dari teks WhatsApp dan memperkirakan durasi produksi; hasil ekstraksi perlu ditinjau sebelum pesanan disimpan.

## Teknologi

- Frontend: React 19, Vite, dan React Router.
- Backend: Node.js, Express, dan PostgreSQL.
- Migrasi skema: `node-pg-migrate`.
- Integrasi AI: layanan QA'OS OMS AI Engine.

## Setup environment

### Prasyarat

- Node.js **20.19+** atau **22.12+**, beserta npm.
- PostgreSQL yang dapat diakses oleh backend.
- Git.

### Pasang dependensi

Dari root repositori:

```powershell
cd backend
npm ci
cd ..\frontend
npm ci
```

### Konfigurasi backend

Buat `backend/.env` dari berkas contoh:

```powershell
cd ..\backend
Copy-Item .env.example .env
```

Sesuaikan konfigurasi di `backend/.env`, terutama:

- `DATABASE_URL`: koneksi PostgreSQL yang dipakai aplikasi.
- `DB_NAME` dan `MAINTENANCE_DATABASE_URL`: koneksi untuk perintah `db:create`.
- `DB_SSL`: gunakan `false` untuk PostgreSQL lokal; sesuaikan untuk database hosted.
- `JWT_SECRET`: ganti dengan secret acak yang kuat.
- `CORS_ORIGIN` dan `FRONTEND_URL`: alamat frontend, secara lokal `http://localhost:5173`.
- `SMTP_*`: konfigurasi SMTP untuk email reset kata sandi. Contoh Gmail, Mailpit, dan mode pengembangan dijelaskan di `backend/.env.example`.
- `AI_ENGINE_BASE_URL`: opsional; jika kosong backend menggunakan layanan AI default yang tercantum di bagian [Integrasi AI](#integrasi-ai).
- `AI_SERVICE_API_KEY`: opsional, isi jika layanan AI yang dipakai memerlukan API key.

### Konfigurasi frontend

Buat `frontend/.env` dari contoh:

```powershell
cd ..\frontend
Copy-Item .env.example .env
```

Untuk backend lokal, alamat API bawaan adalah `http://localhost:5000/api`. `frontend/.env.example` menyediakan `VITE_API_URL`. Jika alamat backend berbeda, atur `VITE_API_URL` dan `VITE_API_BASE_URL` ke alamat API yang sama, misalnya:

```env
VITE_API_URL=http://localhost:5000/api
VITE_API_BASE_URL=http://localhost:5000/api
```

Dashboard analitik menggunakan `https://dashboardcapstone.streamlit.app` secara default. Variabel ini belum tercantum di `frontend/.env.example`; jika ingin memakai instance dashboard lain, tambahkan ke `frontend/.env`:

```env
VITE_STREAMLIT_URL=https://alamat-dashboard-anda
```

### Siapkan database dan data awal

Pastikan PostgreSQL berjalan dan konfigurasi backend sudah benar. Dari direktori `backend/`:

```powershell
npm run db:create
npm run migrate:up
npm run seed:up
```

Migrasi menyiapkan skema database, sedangkan seeder menyiapkan akun dan data katalog awal.

Akun bawaan berikut ditujukan untuk pengembangan lokal. Ganti atau timpa nilainya melalui `SEED_ADMIN_*` dan `SEED_OWNER_*` di `backend/.env` sebelum memakai environment bersama.

| Peran | Email | Kata sandi awal |
| --- | --- | --- |
| `ADMIN` | `admin@qaoskreasi.id` | `QaosAdmin#2026` |
| `OWNER` | `owner@qaoskreasi.id` | `QaosOwner#2026` |

## Integrasi AI

Repositori ini tidak berisi file model untuk diunduh atau dimuat secara lokal. Backend mengirim permintaan ke [QA'OS OMS AI Engine](https://qaos-oms-ai-engine.onrender.com) secara default. Endpoint di kolom **AI Engine** adalah endpoint layanan eksternal, bukan endpoint backend di repositori ini:

| Fitur | Endpoint aplikasi ini | Endpoint AI Engine |
| --- | --- | --- |
| Ekstraksi teks pesanan | `POST /api/ai/extract-orders` | `POST /api/v1/extract-orders` |
| Prediksi durasi pesanan | `POST /api/orders/:id/prediction` | `POST /api/v1/duration-prediction/predict` |

Ekstraksi berjalan saat pengguna memilih **Ekstrak & Isi Form**. Prediksi durasi dijalankan dari detail pesanan. Backend meneruskan kedua permintaan ke AI Engine. Untuk memakai instance lain, atur `AI_ENGINE_BASE_URL` di `backend/.env`; isi `AI_SERVICE_API_KEY` jika layanan tersebut memerlukannya. Tidak ada tautan unduh model yang didefinisikan di repositori ini.

## Menjalankan aplikasi

Selesaikan konfigurasi database dan setup di atas. Jalankan backend dan frontend di terminal terpisah.

Terminal backend, dari `backend/`:

```powershell
npm run dev
```

Terminal frontend, dari `frontend/`:

```powershell
npm run dev
```

Buka aplikasi di [http://localhost:5173](http://localhost:5173) dan masuk melalui halaman `/login`. Backend berjalan di [http://localhost:5000](http://localhost:5000). Endpoint `GET /health` memeriksa koneksi database, misalnya [http://localhost:5000/health](http://localhost:5000/health).

Lihat [`backend/.env.example`](backend/.env.example) dan [`frontend/.env.example`](frontend/.env.example) untuk daftar konfigurasi yang tersedia.
