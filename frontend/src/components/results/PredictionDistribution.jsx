import React from 'react'
import { Activity, ImageIcon, Layers } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts'
import { Card, CardHeader, EmptyState } from '../Card'
import { getClassColor, PREDICTION_CODE_MAP, SUBCLASS_LABEL_MAP, SUBCLASS_ORDER } from '../../utils/helpers'

const SIGNAL_ORDER = ['NORM', 'MI', 'STTC', 'CD', 'HYP']

function buildFallbackSignalList(stats) {
  const dist = stats?.prediction_distribution || {}
  const signalCount = stats?.signal_count || 0
  const totalAnalyses = stats?.total_analyses || 0
  return SIGNAL_ORDER.map((code) => {
    const label = PREDICTION_CODE_MAP[code]
    const count = dist[label] || 0
    return {
      code,
      label,
      model_type: 'signal',
      model_label: 'Signal Model (ECGCNN)',
      count,
      percentage: signalCount > 0 ? Number(((count / signalCount) * 100).toFixed(1)) : 0,
      total_percentage: totalAnalyses > 0 ? Number(((count / totalAnalyses) * 100).toFixed(1)) : 0,
      is_normal: code === 'NORM',
    }
  })
}

function buildFallbackImageList(stats) {
  const dist = stats?.image_prediction_distribution || {}
  const imageCount = stats?.image_count || 0
  const totalAnalyses = stats?.total_analyses || 0
  return SUBCLASS_ORDER.map((code) => {
    const label = SUBCLASS_LABEL_MAP[code]
    const count = dist[label] || dist[code] || 0
    return {
      code,
      label,
      model_type: 'image',
      model_label: 'Image Model (EfficientNet-B0)',
      count,
      percentage: imageCount > 0 ? Number(((count / imageCount) * 100).toFixed(1)) : 0,
      total_percentage: totalAnalyses > 0 ? Number(((count / totalAnalyses) * 100).toFixed(1)) : 0,
      is_normal: code === 'N',
    }
  })
}

function DistributionTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null
  const item = payload[0].payload
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.fill }}
        />
        <span>{item.label}</span>
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {item.code}
        </span>
      </div>
      <p className="mt-1 text-slate-500 dark:text-slate-400">{item.model_label}</p>
      <div className="mt-1.5 space-y-0.5 text-slate-700 dark:text-slate-200">
        <p>
          Analyses: <span className="font-bold">{item.count}</span>
        </p>
        <p>
          Share in {item.model_type} model: <span className="font-semibold">{item.percentage.toFixed(1)}%</span>
        </p>
        <p>
          Share of all analyses: <span className="font-semibold">{item.total_percentage.toFixed(1)}%</span>
        </p>
      </div>
    </div>
  )
}

function CategoryRow({ item }) {
  const color = getClassColor(item.label, item.code)
  const isSignal = item.model_type === 'signal'
  return (
    <div
      className={`rounded-xl border px-3 py-2 transition-colors ${
        item.count > 0
          ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/60'
          : 'border-slate-100 bg-slate-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-900/30'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color.hex }}
          />
          <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
            {item.label}
          </span>
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {item.code}
          </span>
          <span
            className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium sm:inline-flex ${
              isSignal
                ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300'
                : 'bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300'
            }`}
          >
            {isSignal ? 'Signal' : 'Image'}
          </span>
        </div>
        <div className="flex shrink-0 items-baseline gap-2 text-xs">
          <span className="font-bold text-slate-900 dark:text-white">{item.count}</span>
          <span className="w-11 text-right text-[11px] text-slate-400">
            {item.percentage.toFixed(1)}%
          </span>
        </div>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.min(item.percentage, 100)}%`,
            backgroundColor: color.hex,
          }}
        />
      </div>
    </div>
  )
}

function PredictionDistribution({ stats, showMultiLabelDetections = false }) {
  const [filter, setFilter] = React.useState('all')

  const signalItems = React.useMemo(
    () => (stats?.signal_distribution?.length ? stats.signal_distribution : buildFallbackSignalList(stats)),
    [stats]
  )
  const imageItems = React.useMemo(
    () => (stats?.image_distribution?.length ? stats.image_distribution : buildFallbackImageList(stats)),
    [stats]
  )

  const visibleItems = React.useMemo(() => {
    const raw =
      filter === 'signal'
        ? signalItems
        : filter === 'image'
          ? imageItems
          : [...signalItems, ...imageItems]

    return raw.map((item) => ({
      ...item,
      fill: getClassColor(item.label, item.code).hex,
      axisLabel: `${item.label} (${item.code}) · ${item.model_type === 'signal' ? 'Signal' : 'Image'}`,
    }))
  }, [filter, signalItems, imageItems])

  const chartData = React.useMemo(() => {
    const activeOnly = visibleItems.filter((item) => item.count > 0)
    return activeOnly.length > 0 ? activeOnly : []
  }, [visibleItems])

  const detections = stats?.signal_class_detections || {}
  const detectionEntries = Object.entries(detections).filter(([, count]) => count > 0)

  const totalShownCount =
    filter === 'signal'
      ? stats?.signal_count || 0
      : filter === 'image'
        ? stats?.image_count || 0
        : stats?.total_analyses || 0

  return (
    <Card>
      <CardHeader
        title="Prediction Distribution"
        subtitle="Primary classifications across Signal (5 classes) & Image (15 beat classes)"
        icon={Layers}
        action={
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/70"
            role="tablist"
            aria-label="Filter prediction distribution by model"
          >
            {[
              { id: 'all', label: `All (${signalItems.length + imageItems.length})` },
              { id: 'signal', label: `Signal (${signalItems.length})` },
              { id: 'image', label: `Image (${imageItems.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-primary-700 shadow-sm dark:bg-slate-900 dark:text-aqua-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Legend strip */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-800/50">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Activity className="h-3.5 w-3.5 text-teal-500" />
            Signal Model (ECGCNN): <strong>{stats?.signal_count || 0}</strong>
          </span>
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <ImageIcon className="h-3.5 w-3.5 text-purple-500" />
            Image Model (EfficientNet-B0): <strong>{stats?.image_count || 0}</strong>
          </span>
        </div>
        <span className="text-slate-400">
          {totalShownCount} {totalShownCount === 1 ? 'analysis' : 'analyses'} in view
        </span>
      </div>

      {chartData.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No predictions yet"
          message={
            filter === 'signal'
              ? 'Analyze an ECG signal to populate Signal Model predictions.'
              : filter === 'image'
                ? 'Analyze an ECG image to populate Image Model predictions.'
                : 'Analyze an ECG signal or image to populate prediction distributions.'
          }
        />
      ) : (
        <div className="mb-6">
          <ResponsiveContainer width="100%" height={Math.max(180, chartData.length * 42 + 24)}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis
                type="category"
                dataKey="axisLabel"
                width={215}
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <Tooltip content={<DistributionTooltip />} cursor={{ fill: 'rgba(148,163,184,0.1)' }} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={22}>
                {chartData.map((entry) => (
                  <Cell key={`${entry.model_type}-${entry.code}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Full model-specific taxonomy breakdown */}
      <div className="space-y-5">
        {(filter === 'all' || filter === 'signal') && (
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Activity className="h-3.5 w-3.5 text-teal-500" />
                Signal Model Classes (ECGCNN · 5 Categories)
              </h4>
              <span className="text-[11px] text-slate-400">1 primary class per signal</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {signalItems.map((item) => (
                <CategoryRow key={`sig-${item.code}`} item={item} />
              ))}
            </div>
          </div>
        )}

        {(filter === 'all' || filter === 'image') && (
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <ImageIcon className="h-3.5 w-3.5 text-purple-500" />
                Image Model Beat Classes (EfficientNet-B0 · 15 Categories)
              </h4>
              <span className="text-[11px] text-slate-400">1 primary beat class per image</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {imageItems.map((item) => (
                <CategoryRow key={`img-${item.code}`} item={item} />
              ))}
            </div>
          </div>
        )}
      </div>

      {showMultiLabelDetections && detectionEntries.length > 0 && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Signal Multi-Label Class Detections
            </h4>
            <span className="text-[11px] text-slate-400">
              Thresholded multi-label detections (non-exclusive; separate from analysis counts)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {detectionEntries.map(([label, count]) => {
              const color = getClassColor(label)
              return (
                <span
                  key={label}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${color.bg} ${color.text} ${color.border} ${color.darkBg}`}
                >
                  {label}: <strong>{count}</strong>
                </span>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}

export default PredictionDistribution
