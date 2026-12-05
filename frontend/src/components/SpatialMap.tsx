import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { SpatialPoint } from '../lib/types';
import { formatDateWITA } from '../lib/date';

interface SpatialMapProps {
  points: SpatialPoint[];
  onSelectPoint: (uploadId: number) => void;
}

const DEFAULT_CENTER: [number, number] = [-2.5, 118.0];
const DEFAULT_ZOOM = 5;

const CLASS_STYLE: Record<string, { color: string; label: string }> = {
  healthy: { color: '#16A34A', label: 'Sehat' },
  bleaching: { color: '#D97706', label: 'Memutih' },
  dead: { color: '#DC2626', label: 'Mati' },
  no_detection: { color: '#64748B', label: 'Tidak Terdeteksi' },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function SpatialMap({ points, onSelectPoint }: SpatialMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectPoint);
  onSelectRef.current = onSelectPoint;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (points.length === 0) {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      return;
    }

    const bounds = L.latLngBounds([]);

    points.forEach((pt) => {
      const clsKey = (pt.verified_class || pt.predicted_class || 'no_detection').toLowerCase();
      const style = CLASS_STYLE[clsKey] ?? CLASS_STYLE.no_detection;

      const marker = L.circleMarker([pt.latitude, pt.longitude], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: style.color,
        fillOpacity: 0.9,
      });

      const title = escapeHtml(pt.site_name || pt.location_name || 'Titik Pemantauan');
      const code = escapeHtml(pt.code);
      const confPct = pt.confidence != null ? `${Math.round(pt.confidence * 100)}%` : '-';
      const depthTxt = pt.depth_m != null ? `${pt.depth_m} m` : '-';
      const dateTxt = escapeHtml(formatDateWITA(pt.created_at));

      const popupEl = document.createElement('div');
      popupEl.className = 'text-xs space-y-1 min-w-[170px]';
      popupEl.innerHTML = `
        <div class="font-bold text-slate-800">${code} • ${title}</div>
        <div class="text-slate-600">Status: <strong style="color:${style.color}">${style.label}</strong></div>
        <div class="text-slate-500">Keyakinan: ${confPct} • Kedalaman: ${depthTxt}</div>
        <div class="text-slate-400">${dateTxt}</div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Lihat Detail →';
      btn.className = 'mt-1.5 inline-block font-bold text-sky-700 hover:underline';
      btn.addEventListener('click', () => onSelectRef.current(pt.id));
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
      marker.addTo(group);
      bounds.extend([pt.latitude, pt.longitude]);
    });

    if (points.length === 1) {
      map.setView([points[0].latitude, points[0].longitude], 15);
    } else if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 });
    }
  }, [points]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-[260px] sm:h-[320px] lg:h-[340px] z-0" />
      <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-1.5rem)] bg-white/95 backdrop-blur-sm rounded-xl px-3 py-2 shadow border border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-semibold text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Sehat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> Memutih
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> Mati
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#64748B]" /> Tidak Terdeteksi
        </span>
      </div>
    </div>
  );
}
