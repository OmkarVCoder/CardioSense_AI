import React from 'react'
import { Link } from 'react-router-dom'
import {
  FileSearch,
  Activity,
  TrendingUp,
  RefreshCw,
  ImageIcon,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import { api } from '../services/api'
import { Card, CardHeader, LoadingState, ErrorState, EmptyState } from '../components/Card'
import StatCard from '../components/dashboard/StatCard'
import PredictionDistribution from '../components/results/PredictionDistribution'
import {
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts'

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null
  const count = payload[0].value
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="font-semibold text-slate-800 dark:text-slate-100">{label}</p>
      <p className="mt-0.5 text-slate-600 dark:text-slate-300">
        Analyses: <span className="font-bold text-primary-600 dark:text-aqua-400">{count}</span>
      </p>
    </div>
  )
}

function formatAxisDate(dateStr) {
  if (!dateStr) return ''
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function Analytics() {
  const [stats, setStats] = React.useState(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setStats(await api.getStatistics())
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    load()
  }, [])

  if (loading) return <LoadingState message="Loading analytics..." />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!stats) return null

  const trendData = (stats.trend_data || []).map((t) => ({
    date: t.date,
    label: formatAxisDate(t.date),
    count: t.count,
  }))

  const total = stats.total_analyses || 0
  const normalPct = total > 0 ? (stats.normal_count / total) * 100 : 0
  const abnormalPct = total > 0 ? (stats.abnormal_count / total) * 100 : 0

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">Analytics</h1>
          <p className="section-subtitle mt-1">Real statistics computed from your analysis history.</p>
        </div>
        <button className="btn-secondary" onClick={load}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total Analyses" value={stats.total_analyses} icon={FileSearch} color="primary" />
        <StatCard label="Signal Analyses" value={stats.signal_count} icon={Activity} color="teal" />
        <StatCard label="Image Analyses" value={stats.image_count} icon={ImageIcon} color="purple" />
        <StatCard
          label="Normal"
          value={stats.normal_count}
          sub={`${normalPct.toFixed(1)}% · NORM + N`}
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

      {/* Primary location for daily analysis trend */}
      <Card>
        <CardHeader
          title="Analyses Trend"
          subtitle="Daily analysis volume recorded in SQLite"
          icon={TrendingUp}
        />
        {trendData.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No trend data yet"
            message="Analyze ECG signals or images to populate daily trends."
            action={
              <Link to="/analyze" className="btn-primary">
                Analyze ECG
              </Link>
            }
          />
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="trendAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickMargin={8}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip content={<TrendTooltip />} />
              <Area
                type="monotone"
                dataKey="count"
                stroke="#2563eb"
                strokeWidth={2.5}
                fill="url(#trendAreaGradient)"
                dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Shared, model-specific prediction distribution */}
      <PredictionDistribution stats={stats} showMultiLabelDetections />

      <div className="card p-5 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          All statistics are computed live from records in your analysis database — no values are hardcoded.
        </p>
        <Link to="/analyze" className="btn-primary mt-4">
          Analyze another ECG
        </Link>
      </div>
    </div>
  )
}

export default Analytics
