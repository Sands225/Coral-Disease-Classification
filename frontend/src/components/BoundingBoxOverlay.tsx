// ============================================================
// BoundingBoxOverlay — Canvas overlay untuk bounding boxes
// ============================================================

import React, { useEffect, useRef } from 'react';
import type { Detection } from '../lib/types';

interface BoundingBoxOverlayProps {
  imageRef: React.RefObject<HTMLImageElement | null>;
  detections: Detection[];
  naturalWidth?: number;
  naturalHeight?: number;
}

const CLASS_COLORS: Record<string, string> = {
  healthy: '#16A34A',
  bleaching: '#D97706',
  dead: '#DC2626',
};

const CLASS_LABELS: Record<string, string> = {
  healthy: 'Sehat',
  bleaching: 'Memutih',
  dead: 'Mati',
};

export default function BoundingBoxOverlay({
  imageRef,
  detections,
  naturalWidth,
  naturalHeight,
}: BoundingBoxOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const boxW = img.clientWidth;
      const boxH = img.clientHeight;
      const srcW = naturalWidth ?? img.naturalWidth;
      const srcH = naturalHeight ?? img.naturalHeight;

      canvas.style.left = `${img.offsetLeft}px`;
      canvas.style.top = `${img.offsetTop}px`;
      canvas.style.width = `${boxW}px`;
      canvas.style.height = `${boxH}px`;
      canvas.width = boxW;
      canvas.height = boxH;

      ctx.clearRect(0, 0, boxW, boxH);

      if (!srcW || !srcH || !boxW || !boxH || detections.length === 0) return;

      const objectFit = window.getComputedStyle(img).objectFit;
      let scaleX = boxW / srcW;
      let scaleY = boxH / srcH;
      let offsetX = 0;
      let offsetY = 0;

      if (objectFit === 'contain') {
        const scale = Math.min(boxW / srcW, boxH / srcH);
        scaleX = scale;
        scaleY = scale;
        offsetX = (boxW - srcW * scale) / 2;
        offsetY = (boxH - srcH * scale) / 2;
      } else if (objectFit === 'cover') {
        const scale = Math.max(boxW / srcW, boxH / srcH);
        scaleX = scale;
        scaleY = scale;
        offsetX = (boxW - srcW * scale) / 2;
        offsetY = (boxH - srcH * scale) / 2;
      }

      const renderW = srcW * scaleX;

      detections.forEach((det) => {
        const x = offsetX + det.x1 * scaleX;
        const y = offsetY + det.y1 * scaleY;
        const w = (det.x2 - det.x1) * scaleX;
        const h = (det.y2 - det.y1) * scaleY;

        const key = (det.class_name || '').toLowerCase();
        const color = CLASS_COLORS[key] ?? '#6B7280';
        const labelText = CLASS_LABELS[key] ?? det.label_id ?? det.class_name;
        const confText = `${Math.round(det.confidence * 100)}%`;
        const fullLabel = `${labelText} ${confText}`;

        // Draw box
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, w, h);

        // Fill box semi-transparent
        ctx.fillStyle = color + '22';
        ctx.fillRect(x, y, w, h);

        // Draw label background
        const fontSize = Math.max(10, Math.min(14, renderW * 0.03));
        ctx.font = `bold ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
        const textMetrics = ctx.measureText(fullLabel);
        const labelW = textMetrics.width + 10;
        const labelH = fontSize + 8;

        // Position label above box, or below if at top
        const labelY = y < labelH + 4 ? Math.min(y + h, boxH - labelH) : y - labelH - 2;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x - 1, labelY, labelW, labelH, 4);
        ctx.fill();

        // Draw label text
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(fullLabel, x + 4, labelY + fontSize + 1);
      });
    };

    // Draw when image is loaded
    if (img.complete && img.naturalWidth > 0) {
      draw();
    } else {
      img.addEventListener('load', draw);
    }

    // Redraw on resize
    const observer = new ResizeObserver(draw);
    observer.observe(img);
    return () => {
      img.removeEventListener('load', draw);
      observer.disconnect();
    };
  }, [imageRef, detections, naturalWidth, naturalHeight]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute pointer-events-none"
      aria-hidden="true"
    />
  );
}
