"""Evaluate per-class Precision/Recall/F1 across confidence thresholds on a YOLO dataset.

Focuses on Bleached Coral Recall to support early bleaching detection tuning.

Usage (from backend/):
    python -m scripts.tune_threshold --data path/to/data.yaml --model models/yolo11s_marjan_best.onnx
"""

import argparse
from typing import List


def main() -> None:
    parser = argparse.ArgumentParser(description="Confidence Threshold Tuning for Coral BHD")
    parser.add_argument("--model", default="models/yolo11s_marjan_best.onnx")
    parser.add_argument("--data", required=True, help="Path to YOLO data.yaml (val/test split)")
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--iou", type=float, default=0.70)
    parser.add_argument("--confs", nargs="+", type=float, default=[0.15, 0.20, 0.25, 0.30, 0.35])
    args = parser.parse_args()

    from ultralytics import YOLO

    model = YOLO(args.model, task="detect")
    confs: List[float] = args.confs

    print(f"{'conf':>6} | {'mAP50':>7} | {'P(all)':>7} | {'R(all)':>7} | {'R(Bleach)':>9}")
    print("-" * 48)
    for conf in confs:
        metrics = model.val(data=args.data, imgsz=args.imgsz, conf=conf, iou=args.iou, verbose=False)
        box = metrics.box
        bleach_recall = float(box.r[0]) if len(box.r) > 0 else 0.0
        print(
            f"{conf:6.2f} | {float(box.map50):7.4f} | {float(box.mp):7.4f} | "
            f"{float(box.mr):7.4f} | {bleach_recall:9.4f}"
        )


if __name__ == "__main__":
    main()
