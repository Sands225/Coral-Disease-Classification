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
  Healthy: '#16A34A',
  healthy: '#16A34A',
  Bleaching: '#D97706',
  bleaching: '#D97706',
  Dead: '#DC2626',
  dead: '#DC2626',
};

const CLASS_LABELS: Record<string, string> = {
  Healthy: 'Sehat',
  healthy: 'Sehat',
  Bleaching: 'Memutih',
  bleaching: 'Memutih',
  Dead: 'Mati',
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

      const displayW = img.clientWidth;
      const displayH = img.clientHeight;
      const srcW = naturalWidth ?? img.naturalWidth;
      const srcH = naturalHeight ?? img.naturalHeight;

      canvas.width = displayW;
      canvas.height = displayH;

      ctx.clearRect(0, 0, displayW, displayH);

      if (!srcW || !srcH || detections.length === 0) return;

      // Hitung area gambar aktual (memperhitungkan object-contain letterboxing)
      const scale = Math.min(displayW / srcW, displayH / srcH);
      const renderedW = srcW * scale;
      const renderedH = srcH * scale;
      const offsetX = (displayW - renderedW) / 2;
      const offsetY = (displayH - renderedH) / 2;

      detections.forEach((det) => {
        const x = offsetX + det.x1 * scale;
        const y = offsetY + det.y1 * scale;
        const w = (det.x2 - det.x1) * scale;
        const h = (det.y2 - det.y1) * scale;

        const color = CLASS_COLORS[det.class_name] ?? '#6B7280';
        const labelText = CLASS_LABELS[det.class_name] ?? det.class_name;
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
        const fontSize = Math.max(10, Math.min(14, displayW * 0.03));
        ctx.font = `bold ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
        const textMetrics = ctx.measureText(fullLabel);
        const labelW = textMetrics.width + 10;
        const labelH = fontSize + 8;

        // Position label above box, or below if at top
        const labelY = y < labelH + 4 ? y + h : y - labelH - 2;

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
      img.onload = draw;
    }

    // Redraw on resize
    const observer = new ResizeObserver(draw);
    observer.observe(img);
    return () => observer.disconnect();
  }, [imageRef, detections, naturalWidth, naturalHeight]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{ width: '100%', height: '100%' }}
      aria-hidden="true"
    />
  );
}
