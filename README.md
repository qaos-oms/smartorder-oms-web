# SmartOrder OMS

SmartOrder OMS adalah aplikasi **Order Management System** untuk PT QA'OS Kreasi Indonesia. Aplikasi ini membantu tim mencatat dan memantau pesanan, mengelola katalog produk dan harga, memantau pembayaran, serta membuat dokumen pesanan yang dapat diunduh sebagai PDF. Fitur AI dapat mengekstrak rincian pesanan dari teks WhatsApp dan memperkirakan durasi produksi; hasil ekstraksi perlu ditinjau sebelum pesanan disimpan.

## Teknologi

- Frontend: React 19, Vite, dan React Router.
- Backend: Node.js, Express, dan PostgreSQL.
- Migrasi skema: `node-pg-migrate`.
- Dashboard analitik: aplikasi Streamlit terpisah.
- Integrasi AI: layanan QA'OS OMS AI Engine berbasis FastAPI.

## Setup environment

### Prasyarat

- Node.js **20.19+** atau **22.12+**, beserta npm.
- PostgreSQL yang dapat diakses oleh backend.
- Git.
- Python **3.10+** jika ingin menjalankan dashboard Streamlit secara lokal.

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
- `AI_SERVICE_API_KEY`: API key untuk AI Engine. Nilainya harus sama dengan `AI_ENGINE_API_KEY` yang dikonfigurasi di layanan AI.
- `DS_SERVICE_API_KEY`: secret untuk mengizinkan dashboard Streamlit membaca data melalui backend. Gunakan nilai yang sama pada konfigurasi Streamlit.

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

Dashboard analitik secara default menggunakan URL yang tercantum pada `VITE_STREAMLIT_URL` di `frontend/.env.example`. Ubah nilainya di `frontend/.env` jika ingin memakai instance dashboard lain.

Dashboard yang di-host membaca pesanan dari backend Express yang dikonfigurasi untuk dashboard tersebut. Karena itu, saat menjalankan web frontend lokal dengan URL bawaan ini, dashboard tetap menampilkan data dari backend deployment, bukan database lokal.

#### Jalankan dashboard dengan backend lokal (opsional)

Dashboard berada di [repositori Streamlit QA'OS](https://github.com/MuhammadHanifZidan/Streamlit-QAOS). Clone repositori itu, lalu buat environment-nya:

```powershell
git clone https://github.com/MuhammadHanifZidan/Streamlit-QAOS.git
cd Streamlit-QAOS
Copy-Item .env.example .env
python -m pip install -r requirements.txt
```

Atur `Streamlit-QAOS/.env` agar dashboard memakai backend lokal, bukan data mock:

```env
DATA_SOURCE=api
USE_MOCK=false
EXPRESS_URL=http://localhost:5000
DS_SERVICE_API_KEY=secret-yang-sama-dengan-backend
```

Isi `DS_SERVICE_API_KEY` dengan nilai yang sama pada `backend/.env` dan `Streamlit-QAOS/.env`. Lalu jalankan dashboard dari root repositori Streamlit:

```powershell
streamlit run dashboard/app.py
```

Dashboard lokal berjalan di `http://localhost:8501`. Atur `VITE_STREAMLIT_URL=http://localhost:8501` di `frontend/.env`, lalu jalankan ulang Vite. Untuk dashboard yang di-host, atur `EXPRESS_URL` dan `DS_SERVICE_API_KEY` melalui konfigurasi environment/secrets Streamlit; URL Express harus menunjuk ke backend deployment.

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

Backend mengirim permintaan ke [QA'OS OMS AI Engine](https://github.com/thierryudha/qaos-oms-ai-engine) (secara default di `https://qaos-oms-ai-engine.onrender.com`). Endpoint di kolom **AI Engine** adalah endpoint layanan eksternal, bukan endpoint backend di repositori web ini:

| Fitur | Endpoint aplikasi ini | Endpoint AI Engine |
| --- | --- | --- |
| Ekstraksi teks pesanan | `POST /api/ai/extract-orders` | `POST /api/v1/extract-orders` |
| Prediksi durasi pesanan | `POST /api/orders/:id/prediction` | `POST /api/v1/duration-prediction/predict` |

Ekstraksi chat menggunakan layanan Gemini; prediksi durasi produksi menggunakan model Machine Learning. File model `duration_model.joblib` disertakan di repositori AI Engine dan dimuat otomatis oleh layanan dari `app/duration_prediction/` saat startup. Untuk mengunduh artefak model secara terpisah, gunakan [QAOS Duration Prediction Model di Google Drive](https://drive.google.com/drive/folders/1nNpgsI2X62biaJziXHLVEkgsAc2NP0pD?usp=drive_link) dan tempatkan file di direktori tersebut.

Ekstraksi berjalan saat pengguna memilih **Ekstrak & Isi Form**. Prediksi durasi dijalankan dari detail pesanan. Untuk memakai instance AI lain, atur `AI_ENGINE_BASE_URL` di `backend/.env`. Samakan `AI_SERVICE_API_KEY` di backend dengan `AI_ENGINE_API_KEY` pada layanan AI; endpoint AI memerlukan API key.

Dashboard Streamlit mengambil data pesanan dari endpoint `GET /api/orders` pada backend Express. Jika permintaan data gagal, dashboard menampilkan pesan kegagalan dan tombol **Coba Lagi**. Pastikan `DS_SERVICE_API_KEY` di backend dan Streamlit cocok.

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
