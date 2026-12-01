import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Camera, History, Image as ImageIcon, Loader2, MapPin, RefreshCw, Search } from 'lucide-react'
import { analyzeUpload } from '../../lib/api'
import CameraModal from '../../components/CameraModal'
import UserProfileMenu from '../../components/UserProfileMenu'

export default function UploadPage() {
  const navigate = useNavigate()
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [gpsStatus, setGpsStatus] = useState<'checking' | 'valid' | 'unavailable'>('checking')
  const [siteName, setSiteName] = useState('')
  const [depthM, setDepthM] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('unavailable')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGpsStatus('valid')
      },
      () => {
        setGpsStatus('unavailable')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (!selected) return
    setError(null)
    if (selected.size > 10 * 1024 * 1024) {
      setError('Ukuran file melebihi batas maksimum 10 MB.')
      return
    }
    setFile(selected)
    setPreviewUrl(URL.createObjectURL(selected))
  }

  const handleAnalyze = async () => {
    if (!file) {
      setError('Pilih atau ambil foto karang terlebih dahulu.')
      return
    }
    setIsAnalyzing(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      if (coords) {
        formData.append('latitude', String(coords.lat))
        formData.append('longitude', String(coords.lng))
      }
      formData.append('location_name', 'Desa Sangsit, Kec. Sawan, Buleleng')
      if (siteName.trim()) formData.append('site_name', siteName.trim())
      if (depthM.trim()) formData.append('depth_m', depthM.trim())

      const result = await analyzeUpload(formData)
      navigate(`/result/${result.id}`, { state: { upload: result } })
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        'Gagal menganalisis foto. Pastikan server dan model AI aktif.'
      setError(msg)
    } finally {
      setIsAnalyzing(false)
    }
  }

  return (
    <div className="min-h-screen bg-coral-bg flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col px-4 py-5">
        {/* Top Bar */}
        <header className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate('/history')}
            aria-label="Riwayat"
            className="p-2 rounded-full bg-white shadow-sm text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-slate-800">Upload</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/history')}
              title="Riwayat Deteksi"
              className="p-2 rounded-full bg-white shadow-sm text-coral-primary hover:bg-slate-50"
            >
              <History className="w-5 h-5" />
            </button>
            <UserProfileMenu />
          </div>
        </header>

        {/* Status Bar */}
        <div className="bg-white rounded-2xl px-3.5 py-2.5 shadow-sm border border-slate-100 flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate font-medium">Mode Laut: Siap Deteksi (Sangsit)</span>
          </div>
          {gpsStatus === 'valid' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-coral-primary border border-sky-200 shrink-0">
              <MapPin className="w-3 h-3" /> GPS AKTIF
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 shrink-0">
              GPS Tidak Aktif
            </span>
          )}
        </div>

        {/* Hidden Inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Two Action Cards */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <button
            type="button"
            onClick={() => setShowCamera(true)}
            className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-2 hover:border-coral-primary transition"
          >
            <div className="w-11 h-11 rounded-full bg-sky-50 text-coral-primary flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold text-slate-800">Ambil Foto</span>
            <span className="text-[11px] text-slate-400">Kamera Bawah Air</span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-2 hover:border-coral-primary transition"
          >
            <div className="w-11 h-11 rounded-full bg-sky-50 text-coral-primary flex items-center justify-center">
              <ImageIcon className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold text-slate-800">Pilih dari Galeri</span>
            <span className="text-[11px] text-slate-400">Berkas Memori</span>
          </button>
        </div>

        {/* Preview Card */}
        {previewUrl && file ? (
          <div className="bg-white rounded-3xl p-3 shadow-sm border border-slate-100 mb-4">
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3]">
              <img src={previewUrl} alt="Pratinjau Karang" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="absolute top-2.5 right-2.5 bg-slate-900/75 text-white text-xs font-medium px-3 py-1.5 rounded-full flex items-center gap-1.5 backdrop-blur-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Ganti Foto
              </button>
            </div>
            <div className="mt-2.5 px-1 flex items-center justify-between text-xs text-slate-500">
              <span className="truncate max-w-[200px] font-medium text-slate-700">{file.name}</span>
              <span>
                {(file.size / (1024 * 1024)).toFixed(2)} MB •{' '}
                {gpsStatus === 'valid' ? 'GPS Valid' : 'Tanpa GPS'}
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-white/70 border-2 border-dashed border-slate-200 rounded-3xl p-8 text-center mb-4">
            <p className="text-sm text-slate-500">Belum ada foto dipilih.</p>
            <p className="text-xs text-slate-400 mt-1">Format: JPG, PNG, WebP (Maks 10 MB)</p>
          </div>
        )}

        {/* Optional Metadata */}
        <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 space-y-2.5 mb-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Spot (Opsional)
            </label>
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="Contoh: Batu Mejan - Spot A"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Kedalaman Air (Meter, Opsional)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={depthM}
              onChange={(e) => setDepthM(e.target.value)}
              placeholder="Contoh: 4.5"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-auto pt-2">
          <button
            type="button"
            disabled={!file || isAnalyzing}
            onClick={handleAnalyze}
            className="w-full py-3.5 rounded-2xl bg-coral-primary hover:bg-coral-primary-dark disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Menganalisis...
              </>
            ) : (
              <>
                <Search className="w-4 h-4" /> Analisis
              </>
            )}
          </button>
        </div>
      </div>

      {showCamera && (
        <CameraModal
          onCapture={(capturedFile) => {
            setError(null)
            setFile(capturedFile)
            setPreviewUrl(URL.createObjectURL(capturedFile))
            setShowCamera(false)
          }}
          onClose={() => setShowCamera(false)}
          onFallbackFilePicker={() => cameraInputRef.current?.click()}
        />
      )}
    </div>
  )
}
