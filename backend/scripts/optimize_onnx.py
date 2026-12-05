"""Quantize the YOLOv11 ONNX model (Dynamic INT8) and benchmark CPU latency.

Usage (from backend/):
    python -m scripts.optimize_onnx --model models/yolo11s_marjan_best.onnx
"""

import argparse
import glob
import os
import time
from typing import List

import numpy as np


def quantize_model(src_path: str, dst_path: str) -> None:
    from onnxruntime.quantization import QuantType, quantize_dynamic

    os.makedirs(os.path.dirname(dst_path) or ".", exist_ok=True)
    quantize_dynamic(
        model_input=src_path,
        model_output=dst_path,
        weight_type=QuantType.QUInt8,
    )


def benchmark_onnx(model_path: str, image_paths: List[str], imgsz: int = 640, runs: int = 10) -> float:
    import onnxruntime as ort
    from PIL import Image

    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name

    if image_paths:
        tensors = []
        for path in image_paths[:runs]:
            with Image.open(path) as img:
                rgb = img.convert("RGB").resize((imgsz, imgsz))
                arr = np.asarray(rgb, dtype=np.float32) / 255.0
                tensors.append(np.transpose(arr, (2, 0, 1))[None, ...])
    else:
        tensors = [np.random.rand(1, 3, imgsz, imgsz).astype(np.float32) for _ in range(runs)]

    # Warm-up
    session.run(None, {input_name: tensors[0]})

    latencies_ms: List[float] = []
    for i in range(runs):
        inp = tensors[i % len(tensors)]
        t0 = time.perf_counter()
        session.run(None, {input_name: inp})
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    return float(np.mean(latencies_ms))


def main() -> None:
    parser = argparse.ArgumentParser(description="ONNX INT8 Quantization & CPU Benchmark")
    parser.add_argument("--model", default="models/yolo11s_marjan_best.onnx")
    parser.add_argument("--out", default="models/yolo11s_marjan_best_int8.onnx")
    parser.add_argument("--images-glob", default="uploads/*.*")
    parser.add_argument("--runs", type=int, default=10)
    args = parser.parse_args()

    if not os.path.isfile(args.model):
        raise SystemExit(f"Model file not found: {args.model}")

    quantize_model(args.model, args.out)
    fp32_mb = os.path.getsize(args.model) / (1024 * 1024)
    int8_mb = os.path.getsize(args.out) / (1024 * 1024)

    images = [p for p in glob.glob(args.images_glob) if p.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))]
    fp32_ms = benchmark_onnx(args.model, images, runs=args.runs)
    int8_ms = benchmark_onnx(args.out, images, runs=args.runs)

    print(f"FP32 : {args.model} ({fp32_mb:.2f} MB) -> avg CPU latency: {fp32_ms:.2f} ms")
    print(f"INT8 : {args.out} ({int8_mb:.2f} MB) -> avg CPU latency: {int8_ms:.2f} ms")


if __name__ == "__main__":
    main()
