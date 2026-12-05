import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Flame,
  Loader2,
  MapPin,
  Printer,
  Ruler,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react'
import {
  deleteAdminUpload,
  fetchAdminGradcamBlob,
  getAdminUpload,
  verifyAdminUpload,
} from '../../lib/api'
import { PredictionVerifyData } from '../../lib/types'
import { formatDateTimeWITA } from '../../lib/date'
import AdminNavbar, { clearLastAdminDetailId, setLastAdminDetailId } from '../../components/AdminNavbar'
import AuthImage from '../../components/AuthImage'
import BoundingBoxOverlay from '../../components/BoundingBoxOverlay'
import ClassBadge from '../../components/ClassBadge'
import LoadingSkeleton from '../../components/LoadingSkeleton'

export default function AdminDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const imgRef = useRef<HTMLImageElement>(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [verifiedClass, setVerifiedClass] = useState<PredictionVerifyData['verified_class']>('healthy')
  const [verificationNote, setVerificationNote] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifySaved, setVerifySaved] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [showGradcam, setShowGradcam] = useState(false)
  const [gradcamTarget, setGradcamTarget] = useState('')
  const [gradcamUrl, setGradcamUrl] = useState<string | null>(null)
  const [gradcamMethod, setGradcamMethod] = useState<string | null>(null)
  const [loadingGradcam, setLoadingGradcam] = useState(false)
  const [gradcamError, setGradcamError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (gradcamUrl) URL.revokeObjectURL(gradcamUrl)
    }
  }, [gradcamUrl])

  useEffect(() => {
    if (id) setLastAdminDetailId(id)
  }, [id])

  const { data: upload, isLoading } = useQuery({
    queryKey: ['admin-upload', id],
    queryFn: () => getAdminUpload(Number(id)),
    enabled: !!id,
  })

  useEffect(() => {
    if (!showGradcam || !upload) return
    let cancelled = false
    setLoadingGradcam(true)
    setGradcamError(null)
    fetchAdminGradcamBlob(upload.id, gradcamTarget || undefined)
      .then(({ blob, method }) => {
        if (cancelled) return
        const nextUrl = URL.createObjectURL(blob)
        setGradcamUrl(nextUrl)
        setGradcamMethod(method)
      })
      .catch(() => {
        if (!cancelled) {
          setGradcamError('Gagal memuat overlay Grad-CAM.')
          setShowGradcam(false)
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingGradcam(false)
      })
    return () => {
      cancelled = true
    }
  }, [showGradcam, gradcamTarget, upload?.id])

  useEffect(() => {
    const pred = upload?.prediction
    if (!pred) return
    const initialCls = (pred.verified_class || pred.predicted_class || 'healthy') as PredictionVerifyData['verified_class']
    if (['healthy', 'bleaching', 'dead', 'no_detection'].includes(initialCls)) {
      setVerifiedClass(initialCls)
    }
    setVerificationNote(pred.verification_note || '')
  }, [upload])

  const handleVerify = async () => {
    if (!upload) return
    setVerifying(true)
    setVerifySaved(false)
    setVerifyError(null)
    try {
      const updated = await verifyAdminUpload(upload.id, {
        verified_class: verifiedClass,
        verification_note: verificationNote.trim() || undefined,
      })
      queryClient.setQueryData(['admin-upload', id], updated)
      queryClient.invalidateQueries({ queryKey: ['admin-uploads'] })
      setVerifySaved(true)
    } catch {
      setVerifyError('Gagal menyimpan verifikasi ahli.')
    } finally {
      setVerifying(false)
    }
  }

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
      <div className="min-h-screen bg-coral-bg p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">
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
      <div className="py-5 sm:py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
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
                {upload.site_name || upload.location_name || 'Lokasi belum dicatat'}
              </p>
            </div>
            {pred && <ClassBadge label={pred.predicted_class} />}
          </div>

          {/* xAI Grad-CAM Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white rounded-2xl px-4 py-3 border border-slate-100 shadow-sm mb-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="font-bold text-slate-700">Explainable AI (Grad-CAM)</span>
              {showGradcam && gradcamMethod && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                  {gradcamMethod === 'pytorch-gradcam'
                    ? 'PyTorch Grad-CAM [16,19,22]'
                    : 'ONNX Multi-Scale Activation'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
              <select
                value={gradcamTarget}
                onChange={(e) => setGradcamTarget(e.target.value)}
                disabled={loadingGradcam}
                aria-label="Target kelas Grad-CAM"
                className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="">Target: Otomatis</option>
                <option value="bleaching">Target: Memutih</option>
                <option value="dead">Target: Mati</option>
                <option value="healthy">Target: Sehat</option>
              </select>
              <button
                type="button"
                disabled={loadingGradcam}
                onClick={() => setShowGradcam((v) => !v)}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${showGradcam
                    ? 'bg-amber-500 text-white hover:bg-amber-600'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                {loadingGradcam ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat...
                  </>
                ) : showGradcam ? (
                  'Sembunyikan Heatmap'
                ) : (
                  'Tampilkan Heatmap'
                )}
              </button>
            </div>
          </div>
          {gradcamError && (
            <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 print:hidden">
              {gradcamError}
            </div>
          )}

          {/* Image */}
          <div className="relative rounded-3xl overflow-hidden bg-slate-900 shadow-md mb-6">
            <AuthImage
              ref={imgRef}
              uploadId={upload.id}
              overrideSrc={showGradcam ? gradcamUrl : null}
              alt={upload.code}
              onLoad={() => setImgLoaded(true)}
              className="w-full max-h-[520px] object-contain mx-auto block"
            />
            {imgLoaded && detections.length > 0 && (
              <BoundingBoxOverlay imageRef={imgRef} detections={detections} />
            )}
          </div>

          {/* Metadata Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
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
                  : upload.location_name || 'Belum dicatat'}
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
          <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-100 shadow-sm mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-slate-800">Tabel Hasil Deteksi AI</h2>
              {pred && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>Proporsi Area:</span>
                  <span className="font-semibold text-coral-healthy">
                    Sehat {(pred.prob_healthy * 100).toFixed(0)}%
                  </span>
                  <span>•</span>
                  <span className="font-semibold text-coral-bleaching">
                    Memutih {(pred.prob_bleaching * 100).toFixed(0)}%
                  </span>
                  <span>•</span>
                  <span className="font-semibold text-coral-dead">
                    Mati {(pred.prob_dead * 100).toFixed(0)}%
                  </span>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-sm">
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

          {/* Expert Validation / Active Learning Panel */}
          {pred && (
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-coral-primary" />
                  <h2 className="text-base font-bold text-slate-800">
                    Validasi Ahli / Koreksi Label (Active Learning)
                  </h2>
                </div>
                {pred.verified_class && (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>Label Terverifikasi:</span>
                    <ClassBadge label={pred.verified_class} size="sm" />
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Konfirmasi atau koreksi kelas dominan hasil deteksi (terutama kasus partial bleaching) sebagai catatan validasi ahli.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kelas Terverifikasi
                  </label>
                  <select
                    value={verifiedClass}
                    onChange={(e) =>
                      setVerifiedClass(e.target.value as PredictionVerifyData['verified_class'])
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-coral-primary"
                  >
                    <option value="healthy">Sehat (Healthy Coral)</option>
                    <option value="bleaching">Memutih (Bleached Coral)</option>
                    <option value="dead">Mati (Dead Coral)</option>
                    <option value="no_detection">Tidak Terdeteksi / Bukan Karang</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Catatan Pakar / Pengamat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={verificationNote}
                    onChange={(e) => setVerificationNote(e.target.value)}
                    placeholder="Contoh: Partial bleaching di bagian pucuk koloni Acropora"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
                  />
                </div>
              </div>

              {verifyError && (
                <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {verifyError}
                </div>
              )}
              {verifySaved && (
                <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Verifikasi ahli berhasil disimpan.
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleVerify}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-coral-primary hover:bg-coral-primary-dark text-white text-xs font-bold shadow-sm disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {verifying ? 'Menyimpan...' : 'Simpan Validasi'}
                </button>
              </div>
            </div>
          )}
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
