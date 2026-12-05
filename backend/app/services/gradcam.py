import os
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

from app.core.config import settings

CLASS_NAME_TO_ID: Dict[str, int] = {
    "bleaching": 0,
    "dead": 1,
    "healthy": 2,
}


def letterbox_image(
    img_rgb: np.ndarray,
    new_shape: int = 640,
    color: Tuple[int, int, int] = (114, 114, 114),
) -> Tuple[np.ndarray, dict]:
    """Resize and pad image with stride-consistent letterbox matching Ultralytics."""
    orig_h, orig_w = img_rgb.shape[:2]
    ratio = min(new_shape / orig_h, new_shape / orig_w)
    unpad_w = int(round(orig_w * ratio))
    unpad_h = int(round(orig_h * ratio))

    dw = (new_shape - unpad_w) / 2.0
    dh = (new_shape - unpad_h) / 2.0

    if (orig_w, orig_h) != (unpad_w, unpad_h):
        resized = cv2.resize(img_rgb, (unpad_w, unpad_h), interpolation=cv2.INTER_LINEAR)
    else:
        resized = img_rgb.copy()

    top = int(round(dh - 0.1))
    bottom = int(round(dh + 0.1))
    left = int(round(dw - 0.1))
    right = int(round(dw + 0.1))

    if unpad_h + top + bottom != new_shape:
        bottom += new_shape - (unpad_h + top + bottom)
    if unpad_w + left + right != new_shape:
        right += new_shape - (unpad_w + left + right)

    img_lb = cv2.copyMakeBorder(
        resized, top, bottom, left, right, cv2.BORDER_CONSTANT, value=color
    )
    meta = {
        "orig_h": orig_h,
        "orig_w": orig_w,
        "ratio": ratio,
        "top": top,
        "bottom": bottom,
        "left": left,
        "right": right,
        "new_shape": new_shape,
    }
    return img_lb, meta


def unletterbox_heatmap(cam_640: np.ndarray, meta: dict) -> np.ndarray:
    """Remove letterbox padding and resize CAM heatmap back to original dimensions."""
    s = meta["new_shape"]
    y_end = s - meta["bottom"] if meta["bottom"] > 0 else s
    x_end = s - meta["right"] if meta["right"] > 0 else s
    cam_unpad = cam_640[meta["top"]:y_end, meta["left"]:x_end]
    cam_orig = cv2.resize(
        cam_unpad.astype(np.float32),
        (meta["orig_w"], meta["orig_h"]),
        interpolation=cv2.INTER_CUBIC,
    )
    cam_orig = np.clip(cam_orig, 0.0, None)
    if cam_orig.max() > 1e-8:
        cam_orig = (cam_orig - cam_orig.min()) / (cam_orig.max() - cam_orig.min() + 1e-8)
    return cam_orig


def overlay_heatmap(img_rgb: np.ndarray, cam_norm: np.ndarray, alpha: float = 0.45) -> bytes:
    """Blend JET heatmap onto RGB image and encode as PNG bytes."""
    heatmap_uint8 = np.uint8(255 * np.clip(cam_norm, 0.0, 1.0))
    heatmap_bgr = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
    heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)
    blended = (1.0 - alpha) * img_rgb.astype(np.float32) + alpha * heatmap_rgb.astype(np.float32)
    blended_bgr = cv2.cvtColor(np.clip(blended, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
    ok, encoded = cv2.imencode(".png", blended_bgr)
    if not ok:
        raise RuntimeError("Failed to encode Grad-CAM PNG image.")
    return encoded.tobytes()


class GradCAMService:
    """Generate multi-scale xAI activation overlays for YOLO11 coral detections.

    Uses true PyTorch Grad-CAM hooks on neck layers [16, 19, 22] when a `.pt`
    checkpoint is present, and falls back to multi-scale ONNX detection head
    activation mapping when only `.onnx` weights are deployed.
    """

    def __init__(
        self,
        pt_model_path: Optional[str] = None,
        onnx_model_path: Optional[str] = None,
        target_layers: Tuple[int, ...] = (16, 19, 22),
    ) -> None:
        self.pt_model_path = pt_model_path or settings.PT_MODEL_PATH
        self.onnx_model_path = onnx_model_path or settings.MODEL_PATH
        self.target_layers = list(target_layers)
        self._pt_model = None
        self._ort_session = None

    def _get_pt_model(self):
        if self._pt_model is None and os.path.isfile(self.pt_model_path):
            from ultralytics import YOLO

            yolo = YOLO(self.pt_model_path, task="detect")
            self._pt_model = yolo
        return self._pt_model

    def _get_ort_session(self):
        if self._ort_session is None and os.path.isfile(self.onnx_model_path):
            import onnxruntime as ort

            self._ort_session = ort.InferenceSession(
                self.onnx_model_path, providers=["CPUExecutionProvider"]
            )
        return self._ort_session

    def generate_overlay(
        self,
        image_path: str,
        target_class: Optional[str] = None,
        imgsz: int = 640,
        conf_thres: float = 0.25,
    ) -> Tuple[bytes, str]:
        """Return `(png_bytes, method_name)` for the requested image."""
        if not os.path.isfile(image_path):
            raise FileNotFoundError(f"Image not found at '{image_path}'")

        with Image.open(image_path) as im:
            img_rgb = np.asarray(im.convert("RGB"))

        target_cls_id = CLASS_NAME_TO_ID.get(target_class) if target_class else None

        pt_yolo = self._get_pt_model()
        if pt_yolo is not None:
            cam_norm = self._pytorch_gradcam(
                pt_yolo, img_rgb, target_cls_id=target_cls_id, imgsz=imgsz, conf_thres=conf_thres
            )
            return overlay_heatmap(img_rgb, cam_norm), "pytorch-gradcam"

        ort_session = self._get_ort_session()
        if ort_session is not None:
            cam_norm = self._onnx_multiscale_activation(
                ort_session, img_rgb, target_cls_id=target_cls_id, imgsz=imgsz
            )
            return overlay_heatmap(img_rgb, cam_norm), "onnx-multiscale-activation"

        raise FileNotFoundError(
            "Neither PyTorch (.pt) nor ONNX (.onnx) weights are available for Grad-CAM."
        )

    def _pytorch_gradcam(
        self,
        yolo_wrapper,
        img_rgb: np.ndarray,
        *,
        target_cls_id: Optional[int],
        imgsz: int,
        conf_thres: float,
    ) -> np.ndarray:
        import torch

        raw_model = yolo_wrapper.model.to("cpu")
        raw_model.eval()
        num_classes = len(yolo_wrapper.names)

        img_lb, meta = letterbox_image(img_rgb, new_shape=imgsz)
        img_tensor = (
            torch.from_numpy(img_lb)
            .permute(2, 0, 1)
            .unsqueeze(0)
            .float()
            .div(255.0)
            .requires_grad_(True)
        )

        activations: Dict[int, object] = {}
        hooks = []
        for idx in self.target_layers:
            layer = raw_model.model[idx]

            def make_hook(layer_idx: int):
                def hook_fn(_module, _inp, out):
                    activations[layer_idx] = out[0] if isinstance(out, (tuple, list)) else out

                return hook_fn

            hooks.append(layer.register_forward_hook(make_hook(idx)))

        try:
            with torch.enable_grad():
                preds = raw_model(img_tensor)
                raw_out = preds[0] if isinstance(preds, (tuple, list)) else preds
                pred_mat = raw_out[0].transpose(0, 1)  # [8400, 4+nc]
                cls_scores = pred_mat[:, 4:4 + num_classes]
                max_scores, pred_cls = cls_scores.max(dim=1)

                if target_cls_id is None:
                    best_anchor = int(max_scores.argmax().item())
                    cls_used = int(pred_cls[best_anchor].item())
                else:
                    cls_used = int(target_cls_id)

                keep = cls_scores[:, cls_used] >= conf_thres
                if keep.any():
                    target_score = cls_scores[keep, cls_used].sum()
                else:
                    target_score = cls_scores[:, cls_used].max()

                act_list = [activations[idx] for idx in self.target_layers if idx in activations]
                grads = torch.autograd.grad(
                    target_score, act_list, retain_graph=False, allow_unused=True
                )

                scale_cams: List[np.ndarray] = []
                for act, grad in zip(act_list, grads):
                    if grad is None:
                        continue
                    weights = grad.mean(dim=(2, 3), keepdim=True)
                    cam = torch.relu((weights * act).sum(dim=1, keepdim=True))
                    cam_up = (
                        torch.nn.functional.interpolate(
                            cam, size=(imgsz, imgsz), mode="bilinear", align_corners=False
                        )
                        .squeeze()
                        .detach()
                        .cpu()
                        .numpy()
                    )
                    if cam_up.max() > 1e-8:
                        cam_up = (cam_up - cam_up.min()) / (cam_up.max() - cam_up.min() + 1e-8)
                    scale_cams.append(cam_up)

            if scale_cams:
                fused = np.mean(scale_cams, axis=0)
                if fused.max() > 1e-8:
                    fused = (fused - fused.min()) / (fused.max() - fused.min() + 1e-8)
                return unletterbox_heatmap(fused, meta)
            return np.zeros((meta["orig_h"], meta["orig_w"]), dtype=np.float32)
        finally:
            for h in hooks:
                h.remove()

    def _onnx_multiscale_activation(
        self,
        ort_session,
        img_rgb: np.ndarray,
        *,
        target_cls_id: Optional[int],
        imgsz: int,
    ) -> np.ndarray:
        img_lb, meta = letterbox_image(img_rgb, new_shape=imgsz)
        inp = (np.transpose(img_lb.astype(np.float32) / 255.0, (2, 0, 1)))[None, ...]
        input_name = ort_session.get_inputs()[0].name
        raw_out = ort_session.run(None, {input_name: inp})[0]  # [1, 4+nc, N]

        pred_mat = raw_out[0].T  # [N, 4+nc]
        cls_scores = pred_mat[:, 4:]
        if cls_scores.shape[1] == 0:
            return np.zeros((meta["orig_h"], meta["orig_w"]), dtype=np.float32)

        if target_cls_id is None or target_cls_id >= cls_scores.shape[1]:
            best_anchor = int(np.argmax(cls_scores.max(axis=1)))
            cls_used = int(np.argmax(cls_scores[best_anchor]))
        else:
            cls_used = int(target_cls_id)

        scores = np.maximum(cls_scores[:, cls_used] - 0.05, 0.0)

        # Standard YOLOv11 640x640 FPN pyramid: 80x80 (6400) + 40x40 (1600) + 20x20 (400) = 8400
        if imgsz == 640 and len(scores) == 8400:
            grid_slices = [(0, 6400, 80), (6400, 8000, 40), (8000, 8400, 20)]
            scale_cams = []
            for start, end, grid_size in grid_slices:
                grid = scores[start:end].reshape(grid_size, grid_size).astype(np.float32)
                if grid.max() > 1e-8:
                    grid = (grid - grid.min()) / (grid.max() - grid.min() + 1e-8)
                up = cv2.resize(grid, (imgsz, imgsz), interpolation=cv2.INTER_CUBIC)
                scale_cams.append(np.clip(up, 0.0, None))
            fused = np.mean(scale_cams, axis=0)
        else:
            # Generic fallback: splat anchor centers onto 640x640 canvas
            fused = np.zeros((imgsz, imgsz), dtype=np.float32)
            for idx in np.where(scores > 0)[0]:
                cx, cy, bw, bh = pred_mat[idx, :4]
                x1 = max(0, int(cx - bw * 0.35))
                y1 = max(0, int(cy - bh * 0.35))
                x2 = min(imgsz, int(cx + bw * 0.35))
                y2 = min(imgsz, int(cy + bh * 0.35))
                if x2 > x1 and y2 > y1:
                    fused[y1:y2, x1:x2] = np.maximum(fused[y1:y2, x1:x2], float(scores[idx]))
            fused = cv2.GaussianBlur(fused, (31, 31), 0)

        if fused.max() > 1e-8:
            fused = (fused - fused.min()) / (fused.max() - fused.min() + 1e-8)
        return unletterbox_heatmap(fused, meta)


gradcam_service = GradCAMService()
