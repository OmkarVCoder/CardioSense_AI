import React from 'react'
import { Link } from 'react-router-dom'
import {
  FileSearch,
  Activity,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ImageIcon,
  Clock,
  Award,
} from 'lucide-react'
import { api } from '../services/api'
import StatCard from '../components/dashboard/StatCard'
import { Card, CardHeader, LoadingState, ErrorState, EmptyState } from '../components/Card'
import { formatDate, formatConfidence, getClassColor, signalQualityBadge } from '../utils/helpers'

function Dashboard() {
  const [stats, setStats] = React.useState(null)
  const [recent, setRecent] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [s, h] = await Promise.all([api.getStatistics(), api.getHistory({ page_size: 6 })])
      setStats(s)
      setRecent(h.items)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  if (loading) return <LoadingState message="Loading dashboard..." />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!stats) return null

  const total = stats.total_analyses || 0
  const normalPct = total > 0 ? (stats.normal_count / total) * 100 : 0
  const abnormalPct = total > 0 ? (stats.abnormal_count / total) * 100 : 0
  const signalPct = total > 0 ? (stats.signal_count / total) * 100 : 0
  const imagePct = total > 0 ? (stats.image_count / total) * 100 : 0

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">Dashboard</h1>
          <p className="section-subtitle mt-1">
            Live clinical AI telemetry computed from your analysis history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/analyze" className="btn-primary">
            <Activity className="h-4 w-4" />
            New Analysis
          </Link>
          <button className="btn-secondary" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Analyses"
          value={stats.total_analyses}
          sub="Signal + Image records"
          icon={FileSearch}
          color="primary"
        />
        <StatCard
          label="Signal Analyses"
          value={stats.signal_count}
          sub={`${signalPct.toFixed(1)}% · ECGCNN`}
          icon={Activity}
          color="teal"
        />
        <StatCard
          label="Image Analyses"
          value={stats.image_count}
          sub={`${imagePct.toFixed(1)}% · EfficientNet-B0`}
          icon={ImageIcon}
          color="purple"
        />
        <StatCard
          label="Normal"
          value={stats.normal_count}
          sub={`${normalPct.toFixed(1)}% · NORM + Normal Beat (N)`}
          icon={CheckCircle2}
          color="success"
        />
        <StatCard
          label="Abnormal"
          value={stats.abnormal_count}
          sub={`${abnormalPct.toFixed(1)}% of analyses`}
          icon={AlertTriangle}
          color="danger"
        />
      </div>

      {/* Analysis Mix & Key Highlights */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <CardHeader
            title="Analysis Mix"
            subtitle="Signal vs Image pipeline workload share"
            icon={Activity}
          />
          <div className="space-y-4">
            <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              {total > 0 && (
                <div className="flex h-full w-full">
                  <div
                    className="h-full bg-teal-500 transition-all duration-500"
                    style={{ width: `${signalPct}%` }}
                    title={`Signal: ${stats.signal_count} (${signalPct.toFixed(1)}%)`}
                  />
                  <div
                    className="h-full bg-purple-500 transition-all duration-500"
                    style={{ width: `${imagePct}%` }}
                    title={`Image: ${stats.image_count} (${imagePct.toFixed(1)}%)`}
                  />
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/50">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full bg-teal-500" />
                  <Activity className="h-4 w-4 text-teal-500" />
                  Signal (ECGCNN)
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {stats.signal_count}{' '}
                  <span className="font-normal text-slate-400">({signalPct.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/50">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full bg-purple-500" />
                  <ImageIcon className="h-4 w-4 text-purple-500" />
                  Image (EfficientNet-B0)
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {stats.image_count}{' '}
                  <span className="font-normal text-slate-400">({imagePct.toFixed(1)}%)</span>
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <CardHeader title="Summary Highlights" subtitle="Aggregated runtime metrics" icon={Award} />
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Most common
              </span>
              <span className="text-right text-sm font-bold text-slate-900 dark:text-white">
                {stats.most_common_prediction}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Avg confidence
              </span>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {formatConfidence(stats.average_confidence)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Avg processing
              </span>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {(stats.average_processing_time || 0).toFixed(3)} s
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Analyses */}
      <Card>
        <CardHeader
          title="Recent Analyses"
          subtitle="Latest signal and image predictions"
          icon={Activity}
          action={
            <div className="flex items-center gap-2">
              <Link to="/analytics" className="btn-ghost !px-3 !py-1.5 !text-xs">
                Analytics &amp; Trend
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link to="/history" className="btn-ghost !px-3 !py-1.5 !text-xs">
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          }
        />
        {recent.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="No analyses yet"
            message="Upload an ECG signal or image to get started."
            action={
              <Link to="/analyze" className="btn-primary">
                Analyze ECG
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent.map((item) => {
              const isImg = item.analysis_type === 'image'
              const color = getClassColor(item.prediction, item.prediction_code)
              const quality = item.signal_quality ? signalQualityBadge(item.signal_quality) : null
              return (
                <Link
                  key={item.id}
                  to={`/results/${item.id}`}
                  className="flex flex-wrap items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color.bg} ${color.text} ${color.darkBg}`}
                  >
                    {isImg ? <ImageIcon className="h-5 w-5" /> : <Activity className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {item.file_name}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          isImg
                            ? 'bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300'
                            : 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300'
                        }`}
                      >
                        {isImg ? 'Image' : 'Signal'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{formatDate(item.created_at)}</p>
                  </div>
                  {quality && (
                    <span className={`hidden sm:inline-flex badge ${quality.cls}`}>{quality.label}</span>
                  )}
                  <span className={`badge border ${color.bg} ${color.text} ${color.border} ${color.darkBg}`}>
                    {item.prediction}
                    {item.prediction_code ? ` (${item.prediction_code})` : ''}
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}

export default Dashboard
