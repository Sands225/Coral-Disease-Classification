import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Info, RotateCcw, Save } from 'lucide-react'
import { getUpload, saveUpload } from '../../lib/api'
import { UploadDetail } from '../../lib/types'
import AuthImage from '../../components/AuthImage'
import BoundingBoxOverlay from '../../components/BoundingBoxOverlay'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import ThemeToggle from '../../components/ThemeToggle'
import UserProfileMenu from '../../components/UserProfileMenu'

function getRecommendation(predictedClass?: string): string {
  if (predictedClass === 'bleaching') {
    return 'Terdeteksi pemutihan karang. Lakukan pemantauan lanjutan 7 hari ke depan oleh tim pemantau.'
  }
  if (predictedClass === 'dead') {
    return 'Koloni karang mati terdeteksi. Segera laporkan ke Admin untuk tindakan restorasi.'
  }
  if (predictedClass === 'no_detection') {
    return 'Tidak ada koloni karang terdeteksi pada foto ini. Pastikan objek karang terlihat jelas dan pencahayaan cukup, lalu coba ambil foto ulang.'
  }
  return 'Kondisi terumbu dominan baik. Pertahankan pengawasan berkala di zona ini.'
}

export default function ResultPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const initialData = (location.state as { upload?: UploadDetail } | null)?.upload
  const imgRef = useRef<HTMLImageElement>(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [siteName, setSiteName] = useState('')
  const [locationName, setLocationName] = useState('')
  const [depthM, setDepthM] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')

  const { data: upload, isLoading } = useQuery({
    queryKey: ['upload', id],
    queryFn: () => getUpload(Number(id)),
    initialData,
    enabled: !!id,
  })

  useEffect(() => {
    if (!upload) return
    setSiteName(upload.site_name ?? '')
    setLocationName(upload.location_name ?? '')
    setDepthM(upload.depth_m != null ? String(upload.depth_m) : '')
    setLatitude(upload.latitude != null ? String(upload.latitude) : '')
    setLongitude(upload.longitude != null ? String(upload.longitude) : '')
  }, [upload])

  if (isLoading || !upload) {
    return (
      <div className="min-h-screen bg-coral-bg flex justify-center p-4 sm:p-6">
        <div className="w-full md:max-w-4xl lg:max-w-6xl">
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
      const parsedDepth = depthM.trim() ? Number(depthM) : undefined
      const parsedLat = latitude.trim() ? Number(latitude) : undefined
      const parsedLng = longitude.trim() ? Number(longitude) : undefined
      if (
        (parsedDepth !== undefined && Number.isNaN(parsedDepth)) ||
        (parsedLat !== undefined && Number.isNaN(parsedLat)) ||
        (parsedLng !== undefined && Number.isNaN(parsedLng))
      ) {
        setSaveError('Kedalaman atau koordinat GPS harus berupa angka valid.')
        setSaving(false)
        return
      }

      const updated = await saveUpload(upload.id, {
        site_name: siteName.trim() || undefined,
        location_name: locationName.trim() || undefined,
        depth_m: parsedDepth,
        latitude: parsedLat,
        longitude: parsedLng,
      })
      queryClient.setQueryData(['upload', id], updated)
      queryClient.invalidateQueries({ queryKey: ['my-uploads'] })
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
      <div className="w-full md:max-w-4xl lg:max-w-6xl min-h-screen flex flex-col px-4 sm:px-6 py-4 sm:py-6 md:py-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate('/upload')}
            className="p-2 rounded-full bg-white shadow-sm text-slate-700"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-slate-800">Result</h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <UserProfileMenu />
          </div>
        </header>

        {/* Status & Location */}
        <div className="bg-white rounded-2xl px-3.5 py-2 shadow-sm border border-slate-100 flex items-center justify-between text-xs mb-4">
          <span className="font-semibold text-coral-primary flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-coral-primary" />
            {upload.status === 'saved' || savedSuccess ? 'Tersimpan di Riwayat' : 'Draf • Belum Disimpan'}
          </span>
          <span className="text-slate-500 truncate max-w-[190px] sm:max-w-xs">
            {upload.site_name || upload.location_name || 'Lokasi belum dicatat'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start flex-1">
          {/* Image + Bounding Box */}
          <div className="lg:col-span-7">
            <div className="relative rounded-3xl overflow-hidden bg-slate-900 shadow-md">
              <AuthImage
                ref={imgRef}
                uploadId={upload.id}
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
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Ringkasan Deteksi */}
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100">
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
                  <div className="text-[10px] text-coral-healthy/80 mt-0.5">
                    {((pred?.prob_healthy ?? 0) * 100).toFixed(0)}% area
                  </div>
                </div>
                <div className="rounded-2xl bg-coral-bleaching-bg p-3 text-center">
                  <div className="text-lg font-extrabold text-coral-bleaching">{bleachingCount}</div>
                  <div className="text-xs font-semibold text-coral-bleaching">Memutih</div>
                  <div className="text-[10px] text-coral-bleaching/80 mt-0.5">
                    {((pred?.prob_bleaching ?? 0) * 100).toFixed(0)}% area
                  </div>
                </div>
                <div className="rounded-2xl bg-coral-dead-bg p-3 text-center">
                  <div className="text-lg font-extrabold text-coral-dead">{deadCount}</div>
                  <div className="text-xs font-semibold text-coral-dead">Mati</div>
                  <div className="text-[10px] text-coral-dead/80 mt-0.5">
                    {((pred?.prob_dead ?? 0) * 100).toFixed(0)}% area
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {getRecommendation(pred?.predicted_class)}
              </p>
            </div>

            {/* Disclaimer */}
            <div className="bg-sky-50/80 border border-sky-200 rounded-2xl p-3.5 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-coral-primary shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 leading-relaxed">
                Hasil analisis ini merupakan indikasi awal dan memerlukan verifikasi ahli untuk validasi ilmiah.
              </p>
            </div>

            {/* Editable Metadata Form (before saving draft) */}
            {upload.status === 'draft' && !savedSuccess && (
              <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Lengkapi / Koreksi Metadata Sebelum Simpan
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nama Spot
                  </label>
                  <input
                    type="text"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    placeholder="Contoh: Zona Terumbu Utara - Spot A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="Contoh: Wilayah Pesisir / Perairan"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Kedalaman (m)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={depthM}
                      onChange={(e) => setDepthM(e.target.value)}
                      placeholder="4.5"
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="-8.07..."
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="115.17..."
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
                    />
                  </div>
                </div>
              </div>
            )}

            {saveError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {saveError}
              </div>
            )}

            {savedSuccess && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Data berhasil disimpan ke riwayat!
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-1">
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
      </div>
    </div>
  )
}
