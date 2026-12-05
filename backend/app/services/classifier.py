import json
import os
import tempfile
import time
from typing import Any, Dict, List, Optional

from app.core.config import settings

CLASS_NAMES: Dict[int, str] = {
    0: "bleaching",
    1: "dead",
    2: "healthy",
}

CLASS_LABELS_ID: Dict[int, str] = {
    0: "Memutih",
    1: "Mati",
    2: "Sehat",
}


def apply_underwater_enhancement(image_path: str) -> Optional[str]:
    """Apply lightweight Gray World white-balance + LAB L-channel CLAHE.

    Returns path to a temporary enhanced image file, or None if enhancement
    dependencies are unavailable or processing fails.
    """
    try:
        import cv2
        import numpy as np

        bgr = cv2.imread(image_path)
        if bgr is None:
            return None

        # Mild Gray World color constancy
        img_f = bgr.astype(np.float32)
        avg_b, avg_g, avg_r = img_f[:, :, 0].mean(), img_f[:, :, 1].mean(), img_f[:, :, 2].mean()
        avg_gray = (avg_b + avg_g + avg_r) / 3.0
        for c_idx, avg_c in enumerate((avg_b, avg_g, avg_r)):
            if avg_c > 1e-3:
                img_f[:, :, c_idx] = np.clip(img_f[:, :, c_idx] * (avg_gray / avg_c), 0, 255)
        balanced = img_f.astype(np.uint8)

        # CLAHE on luminance channel only to avoid oversaturating bleached white corals
        lab = cv2.cvtColor(balanced, cv2.COLOR_BGR2LAB)
        l_chan, a_chan, b_chan = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        l_eq = clahe.apply(l_chan)
        enhanced = cv2.cvtColor(cv2.merge((l_eq, a_chan, b_chan)), cv2.COLOR_LAB2BGR)

        tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
        tmp_path = tmp.name
        tmp.close()
        cv2.imwrite(tmp_path, enhanced, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
        return tmp_path
    except Exception:
        return None


class CoralClassifier:
    """Wrapper around YOLOv11 for per-image coral health classification."""

    def __init__(
        self,
        model_path: str,
        *,
        imgsz: Optional[int] = None,
        conf: Optional[float] = None,
        iou: Optional[float] = None,
        enhance_underwater: Optional[bool] = None,
    ) -> None:
        if not os.path.isfile(model_path):
            raise FileNotFoundError(
                f"Model weights not found at '{model_path}'. "
                "Please place your yolo11s_marjan_best.onnx file in the backend/models/ directory."
            )
        # Import here so the rest of the app can start even without torch installed
        from ultralytics import YOLO

        self.model = YOLO(model_path, task="detect")
        self.model_version = settings.MODEL_VERSION
        self._model_path = model_path
        self.imgsz = imgsz if imgsz is not None else settings.MODEL_IMGSZ
        self.conf = conf if conf is not None else settings.MODEL_CONF
        self.iou = iou if iou is not None else settings.MODEL_IOU
        self.enhance_underwater = (
            enhance_underwater
            if enhance_underwater is not None
            else settings.ENABLE_UNDERWATER_ENHANCEMENT
        )

    # ------------------------------------------------------------------
    # Inference
    # ------------------------------------------------------------------

    def predict(self, image_path: str) -> Dict[str, Any]:
        """Run inference on a single image using area-weighted ecological aggregation."""
        imgsz = getattr(self, "imgsz", settings.MODEL_IMGSZ)
        conf_thr = getattr(self, "conf", settings.MODEL_CONF)
        iou_thr = getattr(self, "iou", settings.MODEL_IOU)
        enhance = getattr(self, "enhance_underwater", False)

        infer_path = image_path
        temp_enhanced_path: Optional[str] = None
        if enhance:
            temp_enhanced_path = apply_underwater_enhancement(image_path)
            if temp_enhanced_path:
                infer_path = temp_enhanced_path

        try:
            t0 = time.perf_counter()
            results = self.model(
                infer_path,
                imgsz=imgsz,
                conf=conf_thr,
                iou=iou_thr,
                verbose=False,
            )
            inference_ms = (time.perf_counter() - t0) * 1000.0
        finally:
            if temp_enhanced_path and os.path.exists(temp_enhanced_path):
                try:
                    os.remove(temp_enhanced_path)
                except OSError:
                    pass

        detections: List[Dict[str, Any]] = []
        class_areas: Dict[int, float] = {0: 0.0, 1: 0.0, 2: 0.0}
        class_weighted_conf: Dict[int, float] = {0: 0.0, 1: 0.0, 2: 0.0}

        for result in results:
            boxes = result.boxes
            if boxes is None:
                continue
            for box in boxes:
                cls_idx = int(box.cls.item())
                conf = float(box.conf.item())
                xyxy = box.xyxy[0].tolist()
                box_area = max((xyxy[2] - xyxy[0]) * (xyxy[3] - xyxy[1]), 1.0)
                detections.append(
                    {
                        "cls": cls_idx,
                        "cls_name": CLASS_NAMES.get(cls_idx, "unknown"),
                        "conf": round(conf, 6),
                        "xyxy": [round(v, 2) for v in xyxy],
                        "area": round(box_area, 2),
                    }
                )
                class_areas[cls_idx] = class_areas.get(cls_idx, 0.0) + box_area
                class_weighted_conf[cls_idx] = (
                    class_weighted_conf.get(cls_idx, 0.0) + box_area * conf
                )

        detection_count = len(detections)

        # Determine dominant class by bounding-box area (coral cover proxy)
        if detection_count == 0:
            predicted_class = "no_detection"
            agg_confidence = 0.0
            prob_bleaching = 0.0
            prob_dead = 0.0
            prob_healthy = 0.0
        else:
            dominant_cls = max(
                class_areas,
                key=lambda k: (class_areas[k], class_weighted_conf[k]),
            )
            predicted_class = CLASS_NAMES[dominant_cls]
            dom_area = class_areas[dominant_cls]
            agg_confidence = (
                class_weighted_conf[dominant_cls] / dom_area if dom_area > 0 else 0.0
            )
            total_area = max(sum(class_areas.values()), 1.0)
            prob_bleaching = round(class_areas[0] / total_area, 6)
            prob_dead = round(class_areas[1] / total_area, 6)
            prob_healthy = round(class_areas[2] / total_area, 6)

        return {
            "predicted_class": predicted_class,
            "confidence": round(agg_confidence, 6),
            "prob_bleaching": prob_bleaching,
            "prob_dead": prob_dead,
            "prob_healthy": prob_healthy,
            "detection_count": detection_count,
            "inference_ms": round(inference_ms, 3),
            "raw_output": json.dumps(detections),
            "detections": detections,
        }
