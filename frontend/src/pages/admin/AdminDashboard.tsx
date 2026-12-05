import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Download, MapPin, Search, Upload as UploadIcon } from 'lucide-react'
import {
  downloadAdminExportCsv,
  getAdminSpatial,
  getAdminSummary,
  getAdminUploads,
} from '../../lib/api'
import { formatDateWITA } from '../../lib/date'
import AdminNavbar from '../../components/AdminNavbar'
import AuthImage from '../../components/AuthImage'
import ClassBadge from '../../components/ClassBadge'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import SpatialMap from '../../components/SpatialMap'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [filterClass, setFilterClass] = useState('')
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [exporting, setExporting] = useState(false)

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      await downloadAdminExportCsv({
        predicted_class: filterClass || undefined,
        search: search || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      })
    } catch {
      window.alert('Gagal mengekspor CSV. Silakan coba lagi.')
    } finally {
      setExporting(false)
    }
  }

  const { data: summary } = useQuery({
    queryKey: ['admin-summary'],
    queryFn: getAdminSummary,
  })

  const { data: uploadsData, isLoading } = useQuery({
    queryKey: ['admin-uploads', page, filterClass, search, dateFrom, dateTo],
    queryFn: () =>
      getAdminUploads({
        page,
        size: 12,
        predicted_class: filterClass || undefined,
        search: search || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
  })

  const { data: spatialData } = useQuery({
    queryKey: ['admin-spatial', filterClass, search, dateFrom, dateTo],
    queryFn: () =>
      getAdminSpatial({
        predicted_class: filterClass || undefined,
        search: search || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
  })

  return (
    <div className="min-h-screen bg-coral-bg">
      <AdminNavbar />

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Ringkasan Pemantauan Karang</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Pemantauan kondisi kesehatan terumbu karang secara menyeluruh
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm disabled:opacity-50"
            >
              <Download className="w-4 h-4" /> {exporting ? 'Mengunduh...' : 'Export CSV'}
            </button>
            <button
              onClick={() => navigate('/upload')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-coral-primary hover:bg-coral-primary-dark text-white text-xs font-bold shadow-sm"
            >
              <UploadIcon className="w-4 h-4" /> Unggah Foto
            </button>
          </div>
        </div>

        {/* 3 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
          <h2 className="text-base font-bold text-slate-800">
            Foto Unggahan Terbaru ({uploadsData?.total ?? 0})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <div className="relative w-full sm:col-span-2 lg:w-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Cari kode / lokasi / spot..."
                className="w-full lg:w-auto pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-coral-primary"
              />
            </div>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setPage(1)
              }}
              aria-label="Dari tanggal"
              className="w-full lg:w-auto px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value)
                setPage(1)
              }}
              aria-label="Sampai tanggal"
              className="w-full lg:w-auto px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700"
            />
            <select
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value)
                setPage(1)
              }}
              className="w-full sm:col-span-2 lg:w-auto px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
            >
              <option value="">Semua Kondisi</option>
              <option value="healthy">Sehat</option>
              <option value="bleaching">Memutih</option>
              <option value="dead">Mati</option>
              <option value="no_detection">Tidak Terdeteksi</option>
            </select>
          </div>
        </div>

        {/* Spatial Map & Site Trends */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
          <div className="lg:col-span-2 bg-white rounded-3xl p-4 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-coral-primary" />
                <h3 className="text-sm font-bold text-slate-800">
                  Peta Sebaran Spasial ({spatialData?.points.length ?? 0} Titik GPS)
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Data Koordinat GPS</span>
            </div>
            <SpatialMap
              points={spatialData?.points ?? []}
              onSelectPoint={(uploadId) => navigate(`/admin/detail/${uploadId}`)}
            />
          </div>

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex flex-col">
            <h3 className="text-sm font-bold text-slate-800 mb-3">Ringkasan Tren per Spot</h3>
            {!spatialData || spatialData.site_trends.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 py-8">
                Belum ada data spot pada rentang filter ini.
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto max-h-[340px] pr-1">
                {spatialData.site_trends.map((site) => (
                  <div
                    key={site.site_name}
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-slate-800 truncate">{site.site_name}</span>
                      <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                        {site.total} foto
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] mb-1.5">
                      <span className="text-coral-healthy font-semibold">
                        Sehat: {site.count_healthy}
                      </span>
                      <span className="text-coral-bleaching font-semibold">
                        Memutih: {site.count_bleaching}
                      </span>
                      <span className="text-coral-dead font-semibold">
                        Mati: {site.count_dead}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${Math.round(site.bleaching_rate * 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                      <span>Rasio Memutih: {(site.bleaching_rate * 100).toFixed(0)}%</span>
                      <span>{formatDateWITA(site.latest_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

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
                  <AuthImage
                    uploadId={item.id}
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
                    {item.site_name || item.location_name || 'Lokasi belum dicatat'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {formatDateWITA(item.created_at)}
                  </div>
                  <div className="mt-auto pt-3 flex items-center justify-between border-t border-slate-100">
                    <span className="text-xs font-bold text-coral-primary">
                      {item.prediction
                        ? `Keyakinan Model ${(item.prediction.confidence * 100).toFixed(0)}%`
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

        {uploadsData && uploadsData.pages > 1 && (
          <div className="flex items-center justify-between pt-6">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              Sebelumnya
            </button>
            <span className="text-xs font-semibold text-slate-500">
              Halaman {page} dari {uploadsData.pages}
            </span>
            <button
              type="button"
              disabled={page >= uploadsData.pages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              Berikutnya
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
