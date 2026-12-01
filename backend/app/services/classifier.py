import json
import os
import time
from typing import Any, Dict, List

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


class CoralClassifier:
    """Wrapper around YOLOv11 for per-image coral health classification."""

    def __init__(self, model_path: str) -> None:
        if not os.path.isfile(model_path):
            raise FileNotFoundError(
                f"Model weights not found at '{model_path}'. "
                "Please place your yolo11s_marjan_best.onnx file in the backend/models/ directory."
            )
        # Import here so the rest of the app can start even without torch installed
        from ultralytics import YOLO

        self.model = YOLO(model_path, task="detect")
        self.model_version = "yolo11s-onnx-v1"
        self._model_path = model_path

    # ------------------------------------------------------------------
    # Inference
    # ------------------------------------------------------------------

    def predict(self, image_path: str) -> Dict[str, Any]:
        """Run inference on a single image.

        Args:
            image_path: Absolute or relative path to the image file.

        Returns:
            dict with keys:
                - predicted_class (str): dominant class name
                - confidence (float): highest detection confidence
                - prob_bleaching, prob_dead, prob_healthy (float): proportion of detections
                - detection_count (int): total number of bounding boxes
                - inference_ms (float): wall-clock inference time in milliseconds
                - raw_output (str): JSON-encoded list of all detections
                - detections (list[dict]): parsed detections with xyxy/conf/cls
        """
        t0 = time.perf_counter()
        results = self.model(image_path, imgsz=640, conf=0.10, iou=0.7, verbose=False)
        inference_ms = (time.perf_counter() - t0) * 1000.0

        detections: List[Dict[str, Any]] = []
        class_counts: Dict[int, int] = {0: 0, 1: 0, 2: 0}

        for result in results:
            boxes = result.boxes
            if boxes is None:
                continue
            for box in boxes:
                cls_idx = int(box.cls.item())
                conf = float(box.conf.item())
                xyxy = box.xyxy[0].tolist()
                detections.append(
                    {
                        "cls": cls_idx,
                        "cls_name": CLASS_NAMES.get(cls_idx, "unknown"),
                        "conf": round(conf, 6),
                        "xyxy": [round(v, 2) for v in xyxy],
                    }
                )
                class_counts[cls_idx] = class_counts.get(cls_idx, 0) + 1

        detection_count = len(detections)

        # Determine dominant class
        if detection_count == 0:
            # No detections → healthy by default with low confidence
            predicted_class = "healthy"
            best_confidence = 0.0
        else:
            # Class with most detections wins; ties broken by max confidence
            dominant_cls = max(class_counts, key=lambda k: class_counts[k])
            predicted_class = CLASS_NAMES[dominant_cls]
            best_confidence = max(
                (d["conf"] for d in detections if d["cls"] == dominant_cls),
                default=0.0,
            )

        # Per-class detection proportions
        total = max(detection_count, 1)
        prob_bleaching = round(class_counts[0] / total, 6)
        prob_dead = round(class_counts[1] / total, 6)
        prob_healthy = round(class_counts[2] / total, 6)

        return {
            "predicted_class": predicted_class,
            "confidence": round(best_confidence, 6),
            "prob_bleaching": prob_bleaching,
            "prob_dead": prob_dead,
            "prob_healthy": prob_healthy,
            "detection_count": detection_count,
            "inference_ms": round(inference_ms, 3),
            "raw_output": json.dumps(detections),
            "detections": detections,
        }
