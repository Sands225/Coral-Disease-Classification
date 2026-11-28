import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Info, RotateCcw, Save, User } from 'lucide-react'
import { getImageUrl, getUpload, saveUpload } from '../../lib/api'
import { UploadDetail } from '../../lib/types'
import BoundingBoxOverlay from '../../components/BoundingBoxOverlay'
import LoadingSkeleton from '../../components/LoadingSkeleton'

function getRecommendation(predictedClass?: string): string {
  if (predictedClass === 'bleaching') {
    return 'Terdeteksi pemutihan karang. Lakukan pemantauan lanjutan 7 hari ke depan oleh regu Pokmaswas.'
  }
  if (predictedClass === 'dead') {
    return 'Koloni karang mati terdeteksi. Segera laporkan ke Admin Desa untuk tindakan restorasi.'
  }
  return 'Kondisi terumbu dominan baik. Pertahankan pengawasan berkala di zona ini.'
}

export default function ResultPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const initialData = (location.state as { upload?: UploadDetail } | null)?.upload
  const imgRef = useRef<HTMLImageElement>(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const { data: upload, isLoading } = useQuery({
    queryKey: ['upload', id],
    queryFn: () => getUpload(Number(id)),
    initialData,
    enabled: !!id,
  })

  if (isLoading || !upload) {
    return (
      <div className="min-h-screen bg-coral-bg flex justify-center p-4">
        <div className="w-full max-w-[430px]">
          <LoadingSkeleton />
        </div>
      </div>
    )
  }

  const pred = upload.prediction
  const detections = pred?.detections || []
  const healthyCount = detections.filter((d) => d.class_name === 'healthy').length
  const bleachingCount = detections.filter((d) => d.class_name === 'bleaching').length
  const deadCount = detections.filter((d) => d.class_name === 'dead').length

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      await saveUpload(upload.id)
      setSavedSuccess(true)
      setTimeout(() => navigate('/history'), 900)
    } catch {
      setSaveError('Gagal menyimpan hasil. Coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-coral-bg flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col px-4 py-5">
        {/* Top Bar */}
        <header className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate('/upload')}
            className="p-2 rounded-full bg-white shadow-sm text-slate-700"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-slate-800">Result</h1>
          <button
            onClick={() => navigate('/history')}
            className="w-9 h-9 rounded-full bg-coral-primary text-white flex items-center justify-center shadow-sm"
          >
            <User className="w-4 h-4" />
          </button>
        </header>

        {/* Status & Location */}
        <div className="bg-white rounded-2xl px-3.5 py-2 shadow-sm border border-slate-100 flex items-center justify-between text-xs mb-3">
          <span className="font-semibold text-coral-primary flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-coral-primary" />
            {upload.status === 'saved' || savedSuccess ? 'TERSIMPAN' : 'MODE SIAP SIMPAN'}
          </span>
          <span className="text-slate-500 truncate max-w-[190px]">
            {upload.site_name || upload.location_name || 'Desa Sangsit'}
          </span>
        </div>

        {/* Image + Bounding Box */}
        <div className="relative rounded-3xl overflow-hidden bg-slate-900 shadow-md mb-4">
          <img
            ref={imgRef}
            src={getImageUrl(upload.id)}
            alt={upload.code}
            onLoad={() => setImgLoaded(true)}
            className="w-full h-auto block"
          />
          {imgLoaded && detections.length > 0 && (
            <BoundingBoxOverlay imageRef={imgRef} detections={detections} />
          )}
          <div className="absolute bottom-2.5 left-2.5 bg-slate-900/75 text-white text-[11px] px-2.5 py-1 rounded-full backdrop-blur-sm">
            {pred?.model_version || 'AI Coral-Scan'} • {upload.code}
          </div>
        </div>

        {/* Ringkasan Deteksi */}
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-800">Ringkasan Deteksi</h2>
            <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
              {pred?.detection_count ?? 0} Koloni Terdeteksi
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mb-3">
            <div className="rounded-2xl bg-coral-healthy-bg p-3 text-center">
              <div className="text-lg font-extrabold text-coral-healthy">{healthyCount}</div>
              <div className="text-xs font-semibold text-coral-healthy">Sehat</div>
            </div>
            <div className="rounded-2xl bg-coral-bleaching-bg p-3 text-center">
              <div className="text-lg font-extrabold text-coral-bleaching">{bleachingCount}</div>
              <div className="text-xs font-semibold text-coral-bleaching">Memutih</div>
            </div>
            <div className="rounded-2xl bg-coral-dead-bg p-3 text-center">
              <div className="text-lg font-extrabold text-coral-dead">{deadCount}</div>
              <div className="text-xs font-semibold text-coral-dead">Mati</div>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {getRecommendation(pred?.predicted_class)}
          </p>
        </div>

        {/* Disclaimer */}
        <div className="bg-sky-50/80 border border-sky-200 rounded-2xl p-3.5 flex items-start gap-2.5 mb-4">
          <Info className="w-4 h-4 text-coral-primary shrink-0 mt-0.5" />
          <p className="text-xs text-slate-600 leading-relaxed">
            Hasil ini sinyal awal, perlu validasi ahli. Gunakan sebagai panduan patroli gotong-royong.
          </p>
        </div>

        {saveError && (
          <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {saveError}
          </div>
        )}

        {savedSuccess && (
          <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Data berhasil disimpan ke riwayat!
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-auto grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/upload')}
            className="py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm hover:bg-slate-50"
          >
            <RotateCcw className="w-4 h-4" /> Unggah Lagi
          </button>
          <button
            type="button"
            disabled={saving || upload.status === 'saved' || savedSuccess}
            onClick={handleSave}
            className="py-3 rounded-2xl bg-coral-primary hover:bg-coral-primary-dark disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-md"
          >
            <Save className="w-4 h-4" /> {upload.status === 'saved' || savedSuccess ? 'Tersimpan' : saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  )
}
