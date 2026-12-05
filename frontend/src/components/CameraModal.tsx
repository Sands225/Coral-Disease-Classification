import { useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw, X } from 'lucide-react'

interface CameraModalProps {
  onCapture: (file: File) => void
  onClose: () => void
  onFallbackFilePicker: () => void
}

export default function CameraModal({
  onCapture,
  onClose,
  onFallbackFilePicker,
}: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }

  useEffect(() => {
    let cancelled = false

    const startCamera = async () => {
      stopStream()
      setReady(false)
      setError(null)

      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Browser ini tidak mendukung akses kamera langsung.')
        return
      }

      try {
        let stream: MediaStream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          })
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          })
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
          setReady(true)
        }
      } catch {
        if (!cancelled) {
          setError(
            'Tidak dapat mengakses kamera perangkat. Pastikan izin kamera diberikan atau gunakan berkas foto.'
          )
        }
      }
    }

    startCamera()
    return () => {
      cancelled = true
      stopStream()
    }
  }, [facingMode])

  const handleSnap = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
        const capturedFile = new File([blob], `coral_camera_${timestamp}.jpg`, {
          type: 'image/jpeg',
        })
        stopStream()
        onCapture(capturedFile)
      },
      'image/jpeg',
      0.92
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kamera Perangkat"
    >
      <div className="w-full max-w-[430px] sm:max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Camera className="w-4 h-4 text-coral-primary" />
            Kamera Perangkat
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream()
              onClose()
            }}
            aria-label="Tutup Kamera"
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative bg-slate-900 aspect-[4/3] flex items-center justify-center">
          {error ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-red-200 leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={() => {
                  stopStream()
                  onClose()
                  onFallbackFilePicker()
                }}
                className="px-4 py-2 rounded-xl bg-coral-primary text-white text-xs font-bold"
              >
                Pilih dari Perangkat
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-white">
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Balik Kamera
          </button>

          <button
            type="button"
            disabled={!ready || !!error}
            onClick={handleSnap}
            className="flex-1 py-2.5 rounded-xl bg-coral-primary hover:bg-coral-primary-dark disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md"
          >
            <Camera className="w-4 h-4" /> Ambil Gambar
          </button>
        </div>
      </div>
    </div>
  )
}
