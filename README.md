# CoralLens — Bleached, Healthy, Dead

> **Sistem Cerdas Deteksi Dini Kondisi Terumbu Karang**  
> Dikembangkan untuk **Pokmaswas Mina Sari Segara**, Desa Sangsit, Kec. Sawan, Kabupaten Buleleng, Bali.

---

## 👥 Tim Pengembang (Kelompok Sistem Cerdas A)

| No | Nama Lengkap | NIM |
|----|--------------|-----|
| 1 | I Gusti Bagus Narendratanaya Wiweka | 2405551007 |
| 2 | Kadek Satya Adi Wiryatama | 2405551013 |
| 3 | I Made Sandika Wijaya | 2405551082 |

---

## ⚠️ Disclaimer

Aplikasi ini merupakan **alat bantu skrining awal** berbasis kecerdasan buatan (*Artificial Intelligence*) untuk membantu pemantauan kondisi terumbu karang di lapangan, **bukan pengganti penilaian ahli kelautan**. Setiap hasil deteksi perlu divalidasi oleh tenaga ahli sebelum dijadikan dasar keputusan konservasi atau restorasi.

---

## 📋 Tentang Project

**CoralLens (Bleached, Healthy, Dead)** adalah aplikasi web full-stack terintegrasi model *deep learning* untuk mendeteksi dan memantau kondisi kesehatan terumbu karang secara dini.

Aplikasi menyediakan dua antarmuka terpisah sesuai kebutuhan pengguna, lengkap dengan fitur **Light Mode & Dark Mode** (*theme toggle* yang tersimpan otomatis di `localStorage`):
1. **Antarmuka Pemantau Lapangan (`user`)** — desain responsif (*mobile-first*) untuk anggota Pokmaswas mengambil foto langsung melalui kamera perangkat (*WebRTC*), mengunggah dari galeri (dengan kompresi otomatis & ekstraksi GPS/EXIF), mengantrekan unggahan saat *offline* (sinkronisasi otomatis saat kembali *online*), melihat hasil deteksi *bounding box* secara instan, mengganti tema terang/gelap, mengelola profil & reset kata sandi, serta menyimpan riwayat pemantauan.
2. **Dashboard Admin Desa (`admin`)** — desain desktop untuk Admin Desa / Pokmaswas melihat ringkasan statistik, peta sebaran lokasi (*SpatialMap*), memfilter seluruh unggahan berdasarkan kondisi/lokasi/kode/spot, meninjau detail deteksi per foto (lengkap dengan nama pelapor & timestamp WITA/UTC+8), mencetak laporan, menghapus data dengan modal konfirmasi, mengekspor laporan ke CSV, mengganti tema terang/gelap, serta mengelola & mereset kata sandi akun pengguna.

### Kelas Kondisi Karang

| Kondisi | Kode | Label Model | Indikator Warna |
|---------|------|-------------|-----------------|
| **Sehat** | `HC` | `Healthy Coral` | 🟢 Hijau |
| **Memutih** | `BC` | `Bleached Coral` | 🟡 Oranye / Kuning |
| **Mati** | `DC` | `Dead Coral` | 🔴 Merah |

---

## 🤖 Model AI & Catatan Teknis

- **Arsitektur**: **YOLOv11s / YOLOv11n** (*Object Detection*, Ultralytics YOLO11 — file produksi `yolo11s_marjan_best.onnx`)
- **Framework**: ONNX Runtime (`onnxruntime`) via Ultralytics & PyTorch
- **Dataset**: Roboflow — [Marjan Detection v7](https://universe.roboflow.com/maha-bil6y/marjan-detection/dataset/7) (10.285 gambar setelah augmentasi)
- **Input Inferensi**: `640 × 640` px, `conf=0.10`, `iou=0.7` (berjalan di CPU, dimuat sekali saat startup melalui FastAPI `lifespan`)
- **Output**: Daftar *bounding box* (`x1, y1, x2, y2`), `confidence`, dan kelas per koloni terdeteksi.
- Detail riset model dapat dibaca di [docs/MODEL_NOTES.md](docs/MODEL_NOTES.md).

### Menyiapkan Bobot Model (`yolo11s_marjan_best.onnx`)

File bobot model ONNX **tidak disertakan di repository**. Sebelum menjalankan fitur analisis gambar:
1. Latih dan ekspor model ke format ONNX menggunakan notebook `[Sistem_Cerdas]_Coral_Disease_Detection.ipynb` atau gunakan file `yolo11s_marjan_best.onnx` hasil training tim.
2. Letakkan file bobot tersebut di:
   ```text
   backend/models/yolo11s_marjan_best.onnx
   ```
   *(Server tetap bisa menyala tanpa `yolo11s_marjan_best.onnx`, namun endpoint analisis akan mengembalikan status `503` hingga bobot tersedia.)*

---

## 🛠️ Arsitektur & Tech Stack

| Lapisan | Teknologi |
|---------|-----------|
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS |
| **State & Routing** | TanStack Query v5, React Router v6, Axios, Lucide Icons |
| **Backend** | Python 3.11–3.14, FastAPI, Pydantic v2, Uvicorn |
| **Database & ORM** | SQLAlchemy 2.0, Alembic (SQLite untuk dev, siap migrasi ke PostgreSQL) |
| **Autentikasi & Keamanan** | JWT (`python-jose`), Bcrypt (`bcrypt`), Rate Limiting (`slowapi`), isolasi portal lupa/reset sandi, validasi *magic bytes* file upload |
| **AI / ML Inference** | Ultralytics YOLO11 (`task="detect"`), ONNX Runtime, PyTorch, Pillow |
| **Infrastruktur** | Docker, Docker Compose, Nginx |

### Struktur Direktori

```text
Coral-Disease-Classification/
├─ backend/
│  ├─ alembic/                # Migrasi database Alembic
│  ├─ app/
│  │  ├─ api/                 # Endpoint router (auth, uploads, admin, health)
│  │  ├─ core/                # Config env, JWT security, role dependencies
│  │  ├─ db/                  # Engine & session SQLAlchemy
│  │  ├─ models/              # Model ORM (User, Upload, Prediction)
│  │  ├─ schemas/             # Skema validasi Pydantic v2
│  │  ├─ services/            # CoralClassifier, StorageService, cleanup, code generator
│  │  ├─ main.py              # Entry point FastAPI + lifespan model loader
│  │  └─ seed_admin.py        # Script pembuatan akun admin awal
│  ├─ models/                 # Tempat menaruh file bobot yolo11s_marjan_best.onnx
│  ├─ uploads/                # Penyimpanan gambar terproteksi (non-publik)
│  ├─ tests/                  # Automated tests (pytest)
│  ├─ Dockerfile
│  └─ requirements.txt
├─ frontend/
│  ├─ public/images/          # Aset banner terumbu karang lokal
│  ├─ src/
│  │  ├─ components/          # AdminNavbar, AuthImage, BoundingBoxOverlay, CameraModal, ClassBadge, LoadingSkeleton, SpatialMap, ThemeToggle, UserProfileMenu
│  │  ├─ hooks/               # Custom hooks (useAuth, useTheme)
│  │  ├─ lib/                 # Axios client, auth helper, date (WITA), exif, imageUtils, offlineQueue, types
│  │  ├─ pages/
│  │  │  ├─ auth/             # ForgotPasswordPage, ResetPasswordPage (isolasi role user/admin)
│  │  │  ├─ user/             # Splash, Login, Register, Upload, Result, History
│  │  │  └─ admin/            # AdminLogin, AdminDashboard, AdminDetail, AdminUsers
│  │  ├─ routes/              # ProtectedRoute (role guard)
│  │  ├─ App.tsx
│  │  └─ main.tsx
│  ├─ Dockerfile
│  ├─ nginx.conf
│  └─ package.json
├─ docs/
│  └─ MODEL_NOTES.md
├─ docker-compose.yml
├─ .env.example
└─ README.md
```

---

## 📦 Persyaratan Sistem

Untuk menjalankan secara lokal (tanpa Docker):
- **Python**: versi `3.11` atau lebih baru
- **Node.js**: versi `20` atau lebih baru (beserta `npm`)
- **Git**

Untuk menjalankan menggunakan container:
- **Docker** & **Docker Compose**

---

## 🚀 Cara Menjalankan Project

### 1. Siapkan Environment Variables

Salin `.env.example` menjadi `.env` di root proyek:

```powershell
Copy-Item .env.example .env
```

Pastikan variabel berikut disesuaikan bila perlu:
- `SECRET_KEY`: string acak minimal 32 karakter untuk JWT.
- `ADMIN_EMAIL` & `ADMIN_PASSWORD`: kredensial admin awal untuk script seeding.
- `CORS_ORIGINS`: format JSON array, misal `["http://localhost:5173","http://localhost:3000"]`.

---

### Opsi A — Menjalankan Lokal (Development)

#### 1. Jalankan Backend (FastAPI)

```powershell
cd backend

# Buat dan aktifkan virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Jalankan migrasi database
alembic upgrade head

# Buat akun admin awal
python -m app.seed_admin

# Jalankan server backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Backend berjalan di: `http://localhost:8000`
- Dokumentasi interaktif (Swagger): `http://localhost:8000/docs`

#### 2. Jalankan Frontend (React + Vite)

Buka terminal baru:

```powershell
cd frontend

# Install dependencies
npm install

# Jalankan development server
npm run dev
```

- Frontend berjalan di: `http://localhost:5173`

---

### Opsi B — Menjalankan dengan Docker Compose

Pastikan file `backend/models/yolo11s_marjan_best.onnx` dan `.env` sudah siap, lalu jalankan dari root proyek:

```powershell
docker compose up --build -d

# Jalankan seeding admin (cukup sekali saat pertama kali setup)
docker compose exec backend python -m app.seed_admin
```

| Service | URL |
|---------|-----|
| Frontend | `http://localhost:5173` |
| Backend API | `http://localhost:8000` |
| Swagger Docs | `http://localhost:8000/docs` |

---

## 🧪 Menjalankan Pengujian (Tests)

```powershell
cd backend
.\venv\Scripts\Activate.ps1
pytest tests/ -v
```

---

## 🔌 Ringkasan API Endpoints (`/api/v1`)

| Kategori | Method | Endpoint | Akses | Deskripsi |
|----------|--------|----------|-------|-----------|
| **Auth** | `POST` | `/auth/register` | Publik | Pendaftaran akun baru (role `user`) |
| **Auth** | `POST` | `/auth/login` | Publik | Login dan mendapatkan JWT token *(rate limit 5/menit)* |
| **Auth** | `GET` | `/auth/me` | Login | Profil pengguna yang sedang aktif |
| **Auth** | `POST` | `/auth/forgot-password` | Publik | Verifikasi email sesuai portal (`user`/`admin`) & terbitkan reset token |
| **Auth** | `POST` | `/auth/reset-password` | Publik | Reset kata sandi menggunakan reset token yang valid |
| **Upload** | `POST` | `/uploads/analyze` | Login | Unggah foto + jalankan inferensi YOLO (status awal `draft`) |
| **Upload** | `PATCH` | `/uploads/{id}/save` | Pemilik | Simpan hasil deteksi dari `draft` ke `saved` |
| **Upload** | `GET` | `/uploads/me` | Login | Riwayat unggahan milik user (paginasi) |
| **Upload** | `GET` | `/uploads/{id}` | Pemilik / Admin | Detail unggahan dan hasil deteksi |
| **Upload** | `GET` | `/uploads/{id}/image` | Pemilik / Admin | Akses file gambar terproteksi |
| **Admin** | `GET` | `/admin/summary` | Admin | Statistik agregat (total & jumlah per kelas) |
| **Admin** | `GET` | `/admin/uploads` | Admin | Daftar seluruh unggahan (filter, cari kode/lokasi/spot, sort, paginasi) |
| **Admin** | `GET` | `/admin/uploads/{id}` | Admin | Detail lengkap unggahan |
| **Admin** | `DELETE` | `/admin/uploads/{id}` | Admin | Hapus data unggahan beserta file gambar |
| **Admin** | `GET` | `/admin/export.csv` | Admin | Unduh laporan CSV seluruh data |
| **Admin** | `GET` | `/admin/users` | Admin | Daftar akun pemantau (`user`) |
| **Admin** | `PATCH` | `/admin/users/{id}/reset-password` | Admin | Reset kata sandi akun `user` oleh admin |
| **System** | `GET` | `/health` | Publik | Status server & ketersediaan model AI |

---

## 🔒 Fitur Keamanan

- Password di-hash menggunakan **bcrypt** (`bcrypt`).
- Autentikasi berbasis **JWT** dengan masa berlaku 24 jam.
- **Rate limiting** pada endpoint login (`5/minute` per IP).
- Validasi upload memeriksa **ekstensi, ukuran maksimal 10 MB, dan *magic bytes*** (JPEG, PNG, WebP).
- Gambar disimpan di direktori lokal terproteksi dan hanya dapat diakses melalui endpoint berotorisasi.
- CORS dibatasi hanya untuk origin frontend yang dikonfigurasi di `.env`.
