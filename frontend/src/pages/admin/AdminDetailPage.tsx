import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Calendar, MapPin, Printer, Ruler, Trash2, User, X } from 'lucide-react'
import { deleteAdminUpload, getAdminUpload, getImageUrl } from '../../lib/api'
import { formatDateTimeWITA } from '../../lib/date'
import AdminNavbar, { clearLastAdminDetailId, setLastAdminDetailId } from '../../components/AdminNavbar'
import BoundingBoxOverlay from '../../components/BoundingBoxOverlay'
import ClassBadge from '../../components/ClassBadge'
import LoadingSkeleton from '../../components/LoadingSkeleton'

export default function AdminDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const imgRef = useRef<HTMLImageElement>(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (id) setLastAdminDetailId(id)
  }, [id])

  const { data: upload, isLoading } = useQuery({
    queryKey: ['admin-upload', id],
    queryFn: () => getAdminUpload(Number(id)),
    enabled: !!id,
  })

  const handleDelete = async () => {
    if (!upload) return
    setDeleting(true)
    try {
      await deleteAdminUpload(upload.id)
      clearLastAdminDetailId()
      navigate('/admin/dashboard')
    } finally {
      setDeleting(false)
    }
  }

  if (isLoading || !upload) {
    return (
      <div className="min-h-screen bg-coral-bg p-8">
        <div className="max-w-5xl mx-auto">
          <LoadingSkeleton />
        </div>
      </div>
    )
  }

  const pred = upload.prediction
  const detections = pred?.detections || []

  return (
    <div className="min-h-screen bg-coral-bg">
      <AdminNavbar detailId={id} />
      <div className="py-8 px-6">
        <div className="max-w-5xl mx-auto">
        {/* Top Actions */}
        <div className="flex items-center justify-end mb-6 print:hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" /> Cetak
            </button>
            <button
              disabled={deleting}
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" /> Hapus Data
            </button>
          </div>
        </div>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">
              Detail Deteksi #{upload.code}
            </h1>
            <p className="text-sm text-slate-500">
              {upload.site_name || upload.location_name || 'Desa Sangsit, Buleleng'}
            </p>
          </div>
          {pred && <ClassBadge label={pred.predicted_class} />}
        </div>

        {/* Image */}
        <div className="relative rounded-3xl overflow-hidden bg-slate-900 shadow-md mb-6">
          <img
            ref={imgRef}
            src={getImageUrl(upload.id)}
            alt={upload.code}
            onLoad={() => setImgLoaded(true)}
            className="w-full max-h-[520px] object-contain mx-auto block"
          />
          {imgLoaded && detections.length > 0 && (
            <BoundingBoxOverlay imageRef={imgRef} detections={detections} />
          )}
        </div>

        {/* Metadata Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-2xl p-4 border border-slate-100">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <Calendar className="w-3.5 h-3.5" /> Waktu Unggah
            </div>
            <div className="text-sm font-bold text-slate-800">
              {formatDateTimeWITA(upload.created_at)}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-100">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <MapPin className="w-3.5 h-3.5" /> Lokasi & Koordinat
            </div>
            <div className="text-sm font-bold text-slate-800">
              {upload.latitude && upload.longitude
                ? `${upload.latitude.toFixed(4)}, ${upload.longitude.toFixed(4)}`
                : upload.location_name || 'Desa Sangsit'}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-100">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <User className="w-3.5 h-3.5" /> Pelapor
            </div>
            <div className="text-sm font-bold text-slate-800">
              {upload.uploader_name || 'Pemantau'}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-100">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <Ruler className="w-3.5 h-3.5" /> Kedalaman Air
            </div>
            <div className="text-sm font-bold text-slate-800">
              {upload.depth_m != null ? `${upload.depth_m} Meter` : 'Tidak dicatat'}
            </div>
          </div>
        </div>

        {/* AI Detection Table */}
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
          <h2 className="text-base font-bold text-slate-800 mb-4">Tabel Hasil Deteksi AI</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">No</th>
                  <th className="py-2.5 pr-4">Klasifikasi</th>
                  <th className="py-2.5 pr-4">Tingkat Keyakinan</th>
                  <th className="py-2.5">Rekomendasi Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detections.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400 text-xs">
                      Tidak ada objek karang terdeteksi pada foto ini.
                    </td>
                  </tr>
                ) : (
                  detections.map((d, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-4 font-semibold text-slate-600">{idx + 1}</td>
                      <td className="py-3 pr-4">
                        <ClassBadge label={d.class_name} />
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-coral-primary rounded-full"
                              style={{ width: `${Math.round(d.confidence * 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-700">
                            {(d.confidence * 100).toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-xs text-slate-600">
                        {d.class_name === 'healthy'
                          ? 'Pertahankan zona perlindungan'
                          : d.class_name === 'bleaching'
                          ? 'Pemantauan lanjutan 7 hari'
                          : 'Prioritas restorasi / transplantasi'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>

      {/* Modal Konfirmasi Hapus */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 border border-slate-100">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h2 id="delete-modal-title" className="text-lg font-extrabold text-slate-800">
              Hapus Data #{upload.code}?
            </h2>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Foto dan seluruh hasil deteksi AI untuk data{' '}
              <span className="font-semibold text-slate-700">{upload.code}</span> akan dihapus
              secara permanen. Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deleting ? 'Menghapus...' : 'Ya, Hapus Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
