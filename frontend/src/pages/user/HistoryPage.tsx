import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Plus, Upload as UploadIcon } from 'lucide-react'
import { getImageUrl, getMyUploads } from '../../lib/api'
import { formatDateWITA } from '../../lib/date'
import ClassBadge from '../../components/ClassBadge'
import LoadingSkeleton from '../../components/LoadingSkeleton'

export default function HistoryPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['my-uploads', page],
    queryFn: () => getMyUploads(page, 10),
  })

  return (
    <div className="min-h-screen bg-coral-bg flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col px-4 py-5">
        <header className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate('/upload')}
            className="p-2 rounded-full bg-white shadow-sm text-slate-700"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-slate-800">Riwayat Deteksi</h1>
          <button
            onClick={() => navigate('/upload')}
            className="p-2 rounded-full bg-coral-primary text-white shadow-sm"
            title="Unggah Baru"
          >
            <Plus className="w-5 h-5" />
          </button>
        </header>

        {isLoading ? (
          <div className="space-y-3">
            <LoadingSkeleton />
            <LoadingSkeleton />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center shadow-sm border border-slate-100 mt-6">
            <UploadIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">Belum ada hasil deteksi</p>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Mulai unggah foto karang pertama Anda untuk memantau kondisi terumbu.
            </p>
            <button
              onClick={() => navigate('/upload')}
              className="px-5 py-2.5 rounded-xl bg-coral-primary text-white text-xs font-bold"
            >
              Unggah Foto
            </button>
          </div>
        ) : (
          <div className="space-y-3 flex-1">
            {data.items.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(`/result/${item.id}`)}
                className="w-full bg-white rounded-2xl p-3 shadow-sm border border-slate-100 flex items-center gap-3 text-left hover:border-coral-primary transition"
              >
                <img
                  src={getImageUrl(item.id)}
                  alt={item.code}
                  className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-800">{item.code}</span>
                    {item.prediction && <ClassBadge label={item.prediction.predicted_class} />}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {item.site_name || item.location_name || 'Desa Sangsit'}
                  </p>
                  <div className="flex items-center justify-between mt-1 text-[11px] text-slate-400">
                    <span>{formatDateWITA(item.created_at)}</span>
                    {item.prediction && (
                      <span className="font-semibold text-coral-primary">
                        Akurasi {(item.prediction.confidence * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}

            {data.total > 10 && (
              <div className="flex items-center justify-between pt-3">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3.5 py-2 rounded-xl bg-white border text-xs font-semibold disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <span className="text-xs text-slate-500">Halaman {page}</span>
                <button
                  disabled={page * 10 >= data.total}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3.5 py-2 rounded-xl bg-white border text-xs font-semibold disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
