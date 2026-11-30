# MODEL NOTES — Coral BHD

## Temuan Riset Repository

**Repository**: https://github.com/Sands225/Coral-Disease-Classification  
**Notebook**: `[Sistem_Cerdas]_Coral_Disease_Detection.ipynb`

---

## 1. Arsitektur Model

| Parameter | Nilai |
|-----------|-------|
| Arsitektur | **YOLOv11n** (YOLO11 nano) |
| Task | **Object Detection** (bukan klasifikasi murni) |
| Framework | **PyTorch** via `ultralytics` library |
| Format Bobot | `.pt` (PyTorch checkpoint) |
| Parameter | 2,590,425 (~2.6 juta) |
| GFLOPs | 6.5 |
| Jumlah Layer | 181 |

## 2. Dataset

- **Sumber**: Roboflow — [Marjan Detection v7](https://universe.roboflow.com/maha-bil6y/marjan-detection/dataset/7)
- **Format Label**: YOLO (bounding box)
- **Total Gambar**: 10,285 (setelah augmentasi offline)
  - Train: 9,655
  - Validation: 272
  - Test: 358
- **Augmentasi Offline**: HorizontalFlip, Affine (rotate ±15°, shear ±10°), ColorJitter (saturation 0.25)

## 3. Kelas Label (WAJIB menggunakan urutan ini)

```yaml
nc: 3
names:
  - Bleached Coral   # index 0 → UI: "Memutih"
  - Dead Coral       # index 1 → UI: "Mati"
  - Healthy Coral    # index 2 → UI: "Sehat"
```

> ⚠️ **PENTING**: Urutan kelas BUKAN alphabetical dari perspektif app. Urutan dataset:
> - `0` = Bleached Coral (Memutih)
> - `1` = Dead Coral (Mati)  
> - `2` = Healthy Coral (Sehat)

## 4. Preprocessing Inferensi

| Parameter | Nilai |
|-----------|-------|
| Input Size | **640 × 640** px |
| Color Space | RGB (YOLO mengkonversi BGR→RGB otomatis) |
| Normalisasi | Dilakukan otomatis oleh ultralytics (0–255 → 0.0–1.0) |
| Confidence Threshold | 0.25 (default ultralytics) |
| IoU Threshold | 0.7 |
| Max Detections | 300 |

## 5. Output Model (Detection)

Karena ini model **deteksi**, bukan klasifikasi:
- Output berupa **daftar bounding box** per objek yang terdeteksi
- Setiap deteksi: `[x1, y1, x2, y2, confidence, class_id]`
- **Tidak ada probabilitas per kelas seperti softmax classifier**

### Mapping ke UI Coral BHD:

Karena model adalah detector dan satu foto bisa mengandung banyak objek karang:
- **Ringkasan**: Hitung jumlah deteksi per kelas dalam satu foto
- **Confidence dominant**: confidence tertinggi dari deteksi yang ada, atau rata-rata
- **Predicted class**: kelas dengan jumlah deteksi terbanyak (majority class)
- **Bounding box**: ditampilkan sebagai overlay di gambar hasil

### Mapping field database:
```
predicted_class = kelas mayoritas (bleaching/dead/healthy)
confidence      = confidence rata-rata semua deteksi
prob_bleaching  = jumlah deteksi Bleached / total deteksi
prob_dead       = jumlah deteksi Dead / total deteksi  
prob_healthy    = jumlah deteksi Healthy / total deteksi
raw_output      = JSON lengkap semua bounding box
```

## 6. File Bobot

> ⚠️ **File bobot TIDAK ada di repository** (hanya kode training)

Letakkan file bobot ONNX di: `backend/models/yolo11s_marjan_best.onnx`

**Cara mendapatkan:**
1. Jalankan notebook training di Google Colab dengan dataset Roboflow dan export ke ONNX
2. Atau download dari Google Drive shared oleh tim (minta ke I Made Sandika Wijaya)
3. Atau training sendiri: ikuti langkah di notebook, simpan & export menjadi `yolo11s_marjan_best.onnx`

**Expected filename**: `backend/models/yolo11s_marjan_best.onnx`  
**Model version string** (di DB): `yolo11s-onnx-v1`

## 7. Hyperparameter Training

```python
MODEL_NAME  = "yolo11n"
EPOCHS      = 300
IMAGE_SIZE  = 640
BATCH_SIZE  = 16
LEARNING_RATE = 0.001
OPTIMIZER   = "SGD"
PATIENCE    = 50  # early stopping
SEED        = 42
```

## 8. Inferensi (Mode Produksi — CoralClassifier)

```python
from ultralytics import YOLO
import time

model = YOLO("backend/models/yolo11s_marjan_best.onnx", task="detect")  # dimuat sekali saat startup

def predict(image_path: str):
    t0 = time.time()
    results = model.predict(
        source=image_path,
        imgsz=640,
        conf=0.25,
        iou=0.7,
        device="cpu",
        verbose=False,
        save=False
    )
    inference_ms = (time.time() - t0) * 1000
    
    boxes = results[0].boxes
    # boxes.xyxy: tensor Nx4 (x1,y1,x2,y2)
    # boxes.conf: tensor N (confidence)
    # boxes.cls:  tensor N (class index)
    
    return results, inference_ms
```

## 9. Asumsi & Catatan

1. Model bersifat **detection**, bukan classification — UI menampilkan bounding box overlay
2. Jika tidak ada deteksi (`len(boxes) == 0`), tampilkan "Tidak ada karang terdeteksi" dan class = `healthy` (default)
3. `prob_*` fields di DB diisi dengan proporsi jumlah deteksi per kelas, bukan softmax probability
4. Bobot tidak tersedia di repo — pengguna **wajib** menyediakan `backend/models/yolo11s_marjan_best.onnx`

---
*Ditulis: 2026-11-27 | Penulis: Coral BHD Development Team*
