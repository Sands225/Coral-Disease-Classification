import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Download, Droplet, LogOut, Search, Upload as UploadIcon } from 'lucide-react'
import { getAdminSummary, getAdminUploads, getExportUrl, getImageUrl } from '../../lib/api'
import { useAuth } from '../../hooks/useAuth'
import ClassBadge from '../../components/ClassBadge'
import LoadingSkeleton from '../../components/LoadingSkeleton'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [page, setPage] = useState(1)
  const [filterClass, setFilterClass] = useState('')
  const [search, setSearch] = useState('')

  const { data: summary } = useQuery({
    queryKey: ['admin-summary'],
    queryFn: getAdminSummary,
  })

  const { data: uploadsData, isLoading } = useQuery({
    queryKey: ['admin-uploads', page, filterClass, search],
    queryFn: () =>
      getAdminUploads({
        page,
        size: 12,
        predicted_class: filterClass || undefined,
        search: search || undefined,
      }),
  })

  return (
    <div className="min-h-screen bg-coral-bg">
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-200 px-6 py-3.5 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-coral-primary text-white flex items-center justify-center">
                <Droplet className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-800 leading-tight">Coral BHD</div>
                <div className="text-[11px] text-slate-500">Admin Desa Sangsit</div>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-1 ml-4">
              <Link
                to="/admin/dashboard"
                className="px-3.5 py-1.5 rounded-lg bg-sky-50 text-coral-primary text-xs font-bold"
              >
                Ringkasan
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 hidden sm:inline">
              {user?.full_name || 'Admin'}
            </span>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          </div>
        </div>
      </nav>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Ringkasan Pemantauan Karang</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Pemantauan kondisi terumbu karang di perairan Desa Sangsit, Buleleng
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <a
              href={getExportUrl()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm"
            >
              <Download className="w-4 h-4" /> Export CSV
            </a>
            <button
              onClick={() => navigate('/upload')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-coral-primary hover:bg-coral-primary-dark text-white text-xs font-bold shadow-sm"
            >
              <UploadIcon className="w-4 h-4" /> Unggah Foto
            </button>
          </div>
        </div>

        {/* 3 Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Kondisi Prima</span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-coral-healthy-bg text-coral-healthy">
                Sehat
              </span>
            </div>
            <div className="text-3xl font-extrabold text-slate-800">
              {summary?.count_healthy ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Total foto terklasifikasi sehat</p>
          </div>

          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Perhatian Khusus</span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-coral-bleaching-bg text-coral-bleaching">
                Memutih
              </span>
            </div>
            <div className="text-3xl font-extrabold text-slate-800">
              {summary?.count_bleaching ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Perlu pemantauan lanjutan</p>
          </div>

          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Restorasi Diperlukan</span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-coral-dead-bg text-coral-dead">
                Mati
              </span>
            </div>
            <div className="text-3xl font-extrabold text-slate-800">
              {summary?.count_dead ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Prioritas tindakan konservasi</p>
          </div>
        </div>

        {/* Filter & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
          <h2 className="text-base font-bold text-slate-800">
            Foto Unggahan Terbaru ({uploadsData?.total ?? 0})
          </h2>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Cari kode / spot..."
                className="pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
              />
            </div>
            <select
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value)
                setPage(1)
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
            >
              <option value="">Semua Kondisi</option>
              <option value="healthy">Sehat</option>
              <option value="bleaching">Memutih</option>
              <option value="dead">Mati</option>
            </select>
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <LoadingSkeleton />
            <LoadingSkeleton />
            <LoadingSkeleton />
            <LoadingSkeleton />
          </div>
        ) : !uploadsData || uploadsData.items.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-100">
            <p className="text-sm font-semibold text-slate-600">Belum ada data unggahan.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {uploadsData.items.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-100 flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-100">
                  <img
                    src={getImageUrl(item.id)}
                    alt={item.code}
                    className="w-full h-full object-cover"
                  />
                  {item.prediction && (
                    <div className="absolute top-2.5 right-2.5">
                      <ClassBadge label={item.prediction.predicted_class} />
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                    {item.code}
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="text-sm font-bold text-slate-800 truncate">
                    {item.site_name || item.location_name || 'Desa Sangsit'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {new Date(item.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </div>
                  <div className="mt-auto pt-3 flex items-center justify-between border-t border-slate-100">
                    <span className="text-xs font-bold text-coral-primary">
                      {item.prediction
                        ? `Akurasi ${(item.prediction.confidence * 100).toFixed(0)}%`
                        : '-'}
                    </span>
                    <Link
                      to={`/admin/detail/${item.id}`}
                      className="text-xs font-bold text-slate-700 hover:text-coral-primary"
                    >
                      Lihat Detail →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
