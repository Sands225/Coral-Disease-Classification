# Coral BHD — Buleleng Health Detection

> **Sistem Cerdas Deteksi Dini Kondisi Terumbu Karang**  
> Pokmaswas Mina Sari Segara · Desa Sangsit, Kec. Sawan, Buleleng, Bali

---

## ⚠️ Disclaimer

Sistem ini adalah **alat bantu skrining awal**, bukan pengganti penilaian ahli kelautan. Hasil deteksi AI harus divalidasi oleh tenaga ahli sebelum digunakan sebagai dasar pengambilan keputusan konservasi.

---

## 📋 Deskripsi

Coral BHD adalah aplikasi web deteksi kondisi terumbu karang berbasis AI yang dirancang khusus untuk anggota Pokmaswas Mina Sari Segara. Sistem ini menggunakan model YOLOv11n yang dilatih pada dataset karang untuk mendeteksi tiga kondisi:

| Kondisi | Kode | Warna |
|---------|------|-------|
| Sehat | HC (Healthy Coral) | 🟢 Hijau |
| Memutih | BC (Bleached Coral) | 🟡 Oranye |
| Mati | DC (Dead Coral) | 🔴 Merah |

---

## 🏗️ Arsitektur

```
coral-bhd/
├─ backend/          FastAPI + SQLAlchemy + YOLOv11n
├─ frontend/         React + Vite + TypeScript + Tailwind
├─ docs/             Dokumentasi teknis
│  └─ MODEL_NOTES.md Catatan arsitektur model AI
├─ docker-compose.yml
├─ .env.example
└─ README.md
```

---

## 🤖 Model AI

Model yang digunakan: **YOLOv11n** (Ultralytics YOLO11 nano)  
- Dilatih pada dataset Roboflow [Marjan Detection v7](https://universe.roboflow.com/maha-bil6y/marjan-detection/dataset/7)
- Input: 640×640 px
- 3 kelas deteksi

> 📖 Lihat [docs/MODEL_NOTES.md](docs/MODEL_NOTES.md) untuk detail arsitektur model.

### Menyiapkan File Bobot

**File bobot tidak disertakan dalam repository** karena ukurannya besar. Anda perlu:

1. **Latih model sendiri** menggunakan notebook Google Colab yang ada di repo
2. **Download dari tim** (hubungi I Made Sandika Wijaya - 2405551082)

Setelah mendapatkan file `best.pt`, taruh di:
```
backend/models/best.pt
```

---

## 🚀 Cara Menjalankan (Development)

### Prasyarat

- Python 3.11+
- Node.js 20+
- pip dan npm

### 1. Clone & Siapkan Environment

```bash
git clone <repo-url>
cd coral-bhd

# Salin file env
cp .env.example .env
# Edit .env sesuai kebutuhan (terutama SECRET_KEY!)
```

### 2. Backend Setup

```bash
cd backend

# Buat virtual environment
python -m venv venv

# Aktifkan (Windows)
venv\Scripts\activate
# Aktifkan (Linux/Mac)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Siapkan file bobot model
# → Taruh best.pt di backend/models/best.pt

# Inisialisasi database
alembic upgrade head

# Buat akun admin pertama
python -m app.seed_admin

# Jalankan backend
uvicorn app.main:app --reload --port 8000
```

Backend berjalan di: http://localhost:8000  
API Docs: http://localhost:8000/docs

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Jalankan frontend
npm run dev
```

Frontend berjalan di: http://localhost:5173

---

## 🐳 Cara Menjalankan (Docker Compose)

```bash
# Pastikan best.pt sudah ada di backend/models/best.pt
# Salin dan edit .env
cp .env.example .env

# Jalankan semua service
docker compose up --build

# Buat admin user (jalankan sekali)
docker compose exec backend python -m app.seed_admin
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| API Docs | http://localhost:8000/docs |

---

## 👤 Peran & Akses

### User (Anggota/Pemantau Lapangan)
- Daftar akun sendiri
- Upload foto karang untuk dianalisis
- Lihat hasil deteksi dengan overlay bounding box
- Simpan hasil ke riwayat
- Lihat riwayat deteksi sendiri
- UI mobile-first (max 430px)

### Admin (Admin Desa/Pokmaswas)
- Login terpisah di `/admin/login`
- Dashboard ringkasan statistik
- Lihat semua upload dari semua user
- Filter dan pencarian data
- Hapus data
- Export data ke CSV
- UI desktop dashboard

---

## 🔌 API Endpoints

Base URL: `http://localhost:8000/api/v1`

### Autentikasi
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/auth/register` | Daftar akun baru (role=user) |
| POST | `/auth/login` | Login, return JWT token |
| GET | `/auth/me` | Info user saat ini |

### Upload & Analisis
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/uploads/analyze` | Upload foto + jalankan analisis AI |
| PATCH | `/uploads/{id}/save` | Simpan draft ke saved |
| GET | `/uploads/me` | Riwayat upload user |
| GET | `/uploads/{id}` | Detail upload |
| GET | `/uploads/{id}/image` | Serve gambar |

### Admin
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/admin/summary` | Statistik agregat |
| GET | `/admin/uploads` | Semua uploads (filter+sort+paginasi) |
| GET | `/admin/uploads/{id}` | Detail upload |
| DELETE | `/admin/uploads/{id}` | Hapus upload |
| GET | `/admin/export.csv` | Export semua data |
| GET | `/health` | Health check |

---

## 🧪 Menjalankan Tests

```bash
cd backend

# Aktifkan virtual environment
venv\Scripts\activate  # Windows

# Jalankan tests
pytest tests/ -v

# Dengan coverage
pytest tests/ -v --cov=app
```

---

## 🔒 Keamanan

- Password di-hash menggunakan bcrypt
- JWT token dengan expiry 24 jam
- Rate limiting pada endpoint login (5 request/menit per IP)
- Validasi magic bytes untuk file upload (JPEG, PNG, WebP)
- Maksimum ukuran file: 10 MB
- CORS hanya dari origin frontend yang dikonfigurasi
- File gambar tidak dapat diakses publik (hanya melalui endpoint terautentikasi)
- Route guard di frontend dan dependency check di backend

---

## 📁 Struktur Database

```sql
-- Tabel users
users: id, full_name, email, password_hash, role, created_at

-- Tabel uploads
uploads: id, code (BHD-001), user_id, image_path, original_filename,
         file_size, width, height, latitude, longitude, location_name,
         site_name, depth_m, captured_at, status, created_at

-- Tabel predictions
predictions: id, upload_id, model_version, predicted_class,
             confidence, prob_bleaching, prob_dead, prob_healthy,
             detection_count, inference_ms, raw_output, created_at
```

---

## 🛠️ Tech Stack

| Komponen | Teknologi |
|----------|-----------|
| Backend | Python 3.11, FastAPI, SQLAlchemy, Alembic |
| Auth | JWT (python-jose), bcrypt (passlib) |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Model AI | YOLOv11n (Ultralytics), PyTorch |
| Frontend | React 18, Vite, TypeScript |
| Styling | Tailwind CSS |
| State | TanStack Query, React Router |
| HTTP | Axios |
| Containerization | Docker, Docker Compose |

---

## 🌊 Tentang Pokmaswas Mina Sari Segara

Kelompok Masyarakat Pengawas (Pokmaswas) Mina Sari Segara adalah komunitas nelayan dan pemantau laut di Desa Sangsit, Kecamatan Sawan, Kabupaten Buleleng, Bali yang aktif dalam pelestarian terumbu karang pesisir.

---

*Dibuat untuk Mata Kuliah Sistem Cerdas A — Universitas Udayana*  
*2026*
