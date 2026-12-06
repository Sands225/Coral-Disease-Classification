import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Camera,
  CloudOff,
  History,
  Image as ImageIcon,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  UploadCloud,
} from 'lucide-react'
import { analyzeUpload } from '../../lib/api'
import { getUserRole } from '../../lib/auth'
import { extractExifMetadata } from '../../lib/exif'
import { compressImageFile } from '../../lib/imageUtils'
import {
  enqueueOfflineUpload,
  listOfflineUploads,
  syncOfflineUploads,
} from '../../lib/offlineQueue'
import CameraModal from '../../components/CameraModal'
import ThemeToggle from '../../components/ThemeToggle'
import UserProfileMenu from '../../components/UserProfileMenu'

export default function UploadPage() {
  const navigate = useNavigate()
  const isAdmin = getUserRole() === 'admin'
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [gpsStatus, setGpsStatus] = useState<'checking' | 'valid' | 'exif' | 'unavailable'>('checking')
  const [capturedAt, setCapturedAt] = useState<string | undefined>(undefined)
  const [siteName, setSiteName] = useState('')
  const [locationName, setLocationName] = useState('')
  const [depthM, setDepthM] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isCompressing, setIsCompressing] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [pendingCount, setPendingCount] = useState(0)
  const [isSyncing, setIsSyncing] = useState(false)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refreshQueueCount = useCallback(async () => {
    try {
      const items = await listOfflineUploads()
      setPendingCount(items.length)
    } catch {
      // IndexedDB unavailable
    }
  }, [])

  const handleSyncQueue = useCallback(async () => {
    if (!navigator.onLine) return
    setIsSyncing(true)
    try {
      const { synced, failed } = await syncOfflineUploads()
      await refreshQueueCount()
      if (synced > 0) {
        setInfoMsg(
          failed > 0
            ? `${synced} foto tersinkronisasi, ${failed} gagal. Coba lagi nanti.`
            : `${synced} foto offline berhasil disinkronkan ke riwayat.`
        )
      }
    } finally {
      setIsSyncing(false)
    }
  }, [refreshQueueCount])

  useEffect(() => {
    refreshQueueCount()
    if (navigator.onLine) {
      handleSyncQueue()
    }

    const onOnline = () => {
      setIsOnline(true)
      handleSyncQueue()
    }
    const onOffline = () => setIsOnline(false)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [handleSyncQueue, refreshQueueCount])

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGpsStatus((prev) => (prev === 'exif' ? prev : 'unavailable'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords((prev) => prev ?? { lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGpsStatus((prev) => (prev === 'exif' ? prev : 'valid'))
      },
      () => {
        setGpsStatus((prev) => (prev === 'exif' ? prev : 'unavailable'))
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }, [])

  // Revoke object URL whenever previewUrl changes or on unmount
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const processSelectedFile = async (selected: File) => {
    setError(null)
    setInfoMsg(null)
    if (selected.size > 25 * 1024 * 1024) {
      setError('Ukuran file mentah terlalu besar (maksimum 25 MB sebelum kompresi).')
      return
    }

    setIsCompressing(true)
    try {
      // Extract EXIF GPS & capture time before canvas compression strips EXIF
      const exif = await extractExifMetadata(selected)
      if (exif.latitude !== undefined && exif.longitude !== undefined) {
        setCoords({ lat: exif.latitude, lng: exif.longitude })
        setGpsStatus('exif')
      }
      setCapturedAt(exif.capturedAt)

      const processed = await compressImageFile(selected, 1280, 0.85)
      if (processed.size > 10 * 1024 * 1024) {
        setError('Ukuran file melebihi batas maksimum 10 MB setelah kompresi.')
        return
      }

      setFile(processed)
      setPreviewUrl(URL.createObjectURL(processed))
    } finally {
      setIsCompressing(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (!selected) return
    void processSelectedFile(selected)
    e.target.value = ''
  }

  const queueCurrentUpload = async (selectedFile: File) => {
    const parsedDepth = depthM.trim() ? Number(depthM) : undefined
    await enqueueOfflineUpload({
      file: selectedFile,
      filename: selectedFile.name,
      latitude: coords?.lat,
      longitude: coords?.lng,
      location_name: locationName.trim(),
      site_name: siteName.trim() || undefined,
      depth_m: parsedDepth !== undefined && !Number.isNaN(parsedDepth) ? parsedDepth : undefined,
      captured_at: capturedAt,
    })
    await refreshQueueCount()
    setFile(null)
    setPreviewUrl(null)
    setInfoMsg('Koneksi offline — foto disimpan ke antrean dan akan otomatis dianalisis saat online.')
  }

  const handleAnalyze = async () => {
    if (!file) {
      setError('Pilih atau ambil foto karang terlebih dahulu.')
      return
    }
    setIsAnalyzing(true)
    setError(null)
    setInfoMsg(null)

    if (!navigator.onLine) {
      try {
        await queueCurrentUpload(file)
      } catch {
        setError('Gagal menyimpan foto ke antrean offline.')
      } finally {
        setIsAnalyzing(false)
      }
      return
    }

    try {
      const formData = new FormData()
      formData.append('file', file)
      if (coords) {
        formData.append('latitude', String(coords.lat))
        formData.append('longitude', String(coords.lng))
      }
      if (locationName.trim()) formData.append('location_name', locationName.trim())
      if (siteName.trim()) formData.append('site_name', siteName.trim())
      if (depthM.trim()) formData.append('depth_m', depthM.trim())
      if (capturedAt) formData.append('captured_at', capturedAt)

      const result = await analyzeUpload(formData)
      navigate(`/result/${result.id}`, { state: { upload: result } })
    } catch (err: any) {
      if (!err?.response) {
        try {
          await queueCurrentUpload(file)
          return
        } catch {
          // fall through to standard error message
        }
      }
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
      <div className="w-full md:max-w-4xl lg:max-w-6xl min-h-screen flex flex-col px-4 sm:px-6 py-4 sm:py-6 md:py-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between mb-4">
          {isAdmin ? (
            <button
              onClick={() => navigate('/admin/dashboard')}
              aria-label="Kembali ke Dashboard Admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white shadow-sm text-xs font-bold text-coral-primary hover:bg-sky-50 border border-slate-100 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Dashboard Admin</span>
            </button>
          ) : (
            <button
              onClick={() => navigate('/history')}
              aria-label="Riwayat"
              className="p-2 rounded-full bg-white shadow-sm text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h1 className="text-lg font-bold text-slate-800">Upload</h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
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
        <div className="bg-white rounded-2xl px-3.5 py-2.5 shadow-sm border border-slate-100 flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
            />
            <span className="truncate font-medium">
              {isOnline ? 'Koneksi Aktif • Siap Menganalisis' : 'Mode Offline • Antrean Lokal'}
            </span>
          </div>
          {gpsStatus === 'valid' || gpsStatus === 'exif' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-coral-primary border border-sky-200 shrink-0">
              <MapPin className="w-3 h-3" /> {gpsStatus === 'exif' ? 'GPS EXIF' : 'GPS AKTIF'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 shrink-0">
              GPS Tidak Aktif
            </span>
          )}
        </div>

        {/* Offline Queue Banner */}
        {pendingCount > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 mb-3 flex items-center justify-between gap-2 text-xs text-amber-800">
            <span className="flex items-center gap-1.5 font-semibold">
              {isOnline ? <UploadCloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
              {pendingCount} foto menunggu sinkronisasi
            </span>
            {isOnline && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSyncQueue}
                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px] disabled:opacity-50"
              >
                {isSyncing ? 'Menyinkron...' : 'Sinkronkan'}
              </button>
            )}
          </div>
        )}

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start flex-1">
          <div className="lg:col-span-7 space-y-4">
            {/* Two Action Cards */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowCamera(true)}
                className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-2 hover:border-coral-primary transition"
              >
                <div className="w-11 h-11 rounded-full bg-sky-50 text-coral-primary flex items-center justify-center">
                  <Camera className="w-5 h-5" />
                </div>
                <span className="text-sm font-bold text-slate-800">Ambil Foto</span>
                <span className="text-[11px] text-slate-400">Gunakan Kamera</span>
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
                <span className="text-[11px] text-slate-400">Pilih Berkas Foto</span>
              </button>
            </div>

            {/* Preview Card */}
            {isCompressing ? (
              <div className="bg-white rounded-3xl p-8 text-center shadow-sm border border-slate-100 flex flex-col items-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-coral-primary" />
                <p className="text-xs font-medium text-slate-500">Mengoptimalkan ukuran foto...</p>
              </div>
            ) : previewUrl && file ? (
              <div className="bg-white rounded-3xl p-3 shadow-sm border border-slate-100">
                <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] lg:aspect-[16/10]">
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
                  <span className="truncate max-w-[200px] sm:max-w-[280px] font-medium text-slate-700">{file.name}</span>
                  <span>
                    {(file.size / (1024 * 1024)).toFixed(2)} MB •{' '}
                    {gpsStatus === 'exif'
                      ? 'GPS EXIF'
                      : gpsStatus === 'valid'
                        ? 'GPS Valid'
                        : 'Tanpa GPS'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-white/70 border-2 border-dashed border-slate-200 rounded-3xl p-8 lg:py-16 text-center">
                <p className="text-sm text-slate-500">Belum ada foto dipilih.</p>
                <p className="text-xs text-slate-400 mt-1">Format: JPG, PNG, WebP (Maks 10 MB)</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Optional Metadata */}
            <div className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm border border-slate-100 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Spot (Opsional)
                </label>
                <input
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="Contoh: Zona Terumbu Utara - Spot A"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Lokasi / Perairan (Opsional)
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="Contoh: Perairan Utara / Teluk A"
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

            {infoMsg && (
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-800">
                {infoMsg}
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="pt-1">
              <button
                type="button"
                disabled={!file || isAnalyzing || isCompressing}
                onClick={handleAnalyze}
                className="w-full py-3.5 rounded-2xl bg-coral-primary hover:bg-coral-primary-dark disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Menganalisis...
                  </>
                ) : !isOnline ? (
                  <>
                    <CloudOff className="w-4 h-4" /> Simpan ke Antrean Offline
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" /> Analisis
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {showCamera && (
        <CameraModal
          onCapture={(capturedFile) => {
            setShowCamera(false)
            void processSelectedFile(capturedFile)
          }}
          onClose={() => setShowCamera(false)}
          onFallbackFilePicker={() => cameraInputRef.current?.click()}
        />
      )}
    </div>
  )
}
