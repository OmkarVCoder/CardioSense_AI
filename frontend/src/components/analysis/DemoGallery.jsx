import React from 'react'
import { Sparkles, Play, Loader2, Activity, Image as ImageIcon } from 'lucide-react'
import { api } from '../../services/api'
import { Card, CardHeader } from '../Card'

function SignalSparkline({ points }) {
  if (!points || points.length < 2) {
    return (
      <div className="flex h-16 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400 dark:bg-slate-800">
        No waveform preview
      </div>
    )
  }

  const width = 320
  const height = 64
  const pad = 6
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1

  const path = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * width
      const y = height - pad - ((v - min) / span) * (height - pad * 2)
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200/80 bg-slate-950 p-1.5 dark:border-slate-700">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-full" aria-hidden="true">
        <path
          d={path}
          fill="none"
          stroke="#2dd4bf"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function DemoGallery({ analysisType, disabled, runningSampleId, onRunSample }) {
  const [signalSamples, setSignalSamples] = React.useState([])
  const [imageSamples, setImageSamples] = React.useState([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      api.getSamples().then((r) => r.samples || []).catch(() => []),
      api.getImageSamples().then((r) => r.samples || []).catch(() => []),
    ])
      .then(([sigs, imgs]) => {
        if (!active) return
        setSignalSamples(sigs)
        setImageSamples(imgs)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const isSignal = analysisType === 'signal'
  const items = isSignal ? signalSamples : imageSamples

  if (loading || items.length === 0) return null

  return (
    <Card className="p-6">
      <CardHeader
        title="One-Click Demo Gallery"
        subtitle={
          isSignal
            ? 'Click any pre-loaded 12-lead ECG recording to run live PyTorch inference immediately.'
            : 'Click any sample ECG image to run live EfficientNet-B0 inference immediately.'
        }
        icon={Sparkles}
        action={
          <span className="hidden rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700 sm:inline-flex dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300">
            Live model inference
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((sample) => {
          const isRunning = runningSampleId === sample.id
          return (
            <div
              key={sample.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition-all hover:border-primary-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-aqua-500/50 dark:hover:bg-slate-800"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {sample.title}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {sample.subtitle}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {sample.file_name}
                  </span>
                </div>

                {isSignal ? (
                  <SignalSparkline points={sample.preview} />
                ) : (
                  <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                    <img
                      src={api.getImageSamplePreviewUrl(sample.id)}
                      alt={sample.title}
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {isSignal ? (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 border border-slate-200 dark:border-slate-700 dark:bg-slate-900">
                        <Activity className="h-3 w-3 text-teal-500" />
                        {sample.num_leads} leads
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 border border-slate-200 dark:border-slate-700 dark:bg-slate-900">
                        {sample.sampling_rate} Hz · {Number(sample.duration).toFixed(0)} s
                      </span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 border border-slate-200 dark:border-slate-700 dark:bg-slate-900">
                      <ImageIcon className="h-3 w-3 text-primary-500" />
                      PNG / JPG · EfficientNet-B0
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRunSample(sample.id)}
                  className="btn-primary !px-3.5 !py-2 !text-xs shrink-0"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Try Sample
                    </>
                  )}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export default DemoGallery
