import React from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  HeartPulse,
  Play,
  Pause,
  RotateCcw,
  Gauge,
  BookOpen,
  Info,
  ShieldAlert,
  ChevronLeft,
  LayoutDashboard,
} from 'lucide-react'
import { Card, CardHeader } from '../components/Card'
import LiveECGMonitor from '../components/ecg/LiveECGMonitor'
import { ECG_PATTERNS, PATTERN_ORDER, SPEED_OPTIONS } from '../utils/ecgSimulator'

const WAVEFORM_COMPONENTS = [
  {
    name: 'P Wave',
    role: 'Atrial depolarization',
    color: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/30',
    detail: 'Small, smooth upward deflection representing electrical activation spreading across the atria before contraction.',
  },
  {
    name: 'PR Interval',
    role: 'Time between atrial and ventricular electrical activation',
    color: 'bg-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/30',
    detail: 'Spans from the start of the P wave to the start of the QRS complex, reflecting AV node conduction delay.',
  },
  {
    name: 'QRS Complex',
    role: 'Ventricular depolarization',
    color: 'bg-teal-500',
    badge: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:border-teal-500/30',
    detail: 'Sharp, high-amplitude spike (Q, R, and S waves) generated as electrical impulse rapidly depolarizes both ventricles.',
  },
  {
    name: 'ST Segment',
    role: 'Period between ventricular depolarization and repolarization',
    color: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30',
    detail: 'Short flat segment connecting the end of the QRS complex to the beginning of the T wave, normally aligned with the baseline.',
  },
  {
    name: 'T Wave',
    role: 'Ventricular repolarization',
    color: 'bg-purple-500',
    badge: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:border-purple-500/30',
    detail: 'Smooth recovery wave showing the electrical resetting of ventricular muscle cells before the next heartbeat.',
  },
]

function AnnotatedBeatLegend() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-950 p-4 dark:border-slate-700">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Waveform Reference Legend
        </span>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-sky-400">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            P Wave
          </span>
          <span className="flex items-center gap-1.5 text-teal-400">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
            QRS Complex
          </span>
          <span className="flex items-center gap-1.5 text-purple-400">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
            T Wave
          </span>
        </div>
      </div>

      <svg viewBox="0 0 520 120" className="w-full" aria-label="Annotated P-QRS-T waveform diagram">
        {/* Subtle grid */}
        <line x1="0" y1="82" x2="520" y2="82" stroke="rgba(148,163,184,0.25)" strokeDasharray="4 4" />
        {/* Baseline left */}
        <path d="M 10 82 L 85 82" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />
        {/* P wave */}
        <path d="M 85 82 Q 112 52 140 82" fill="none" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
        {/* PR segment */}
        <path d="M 140 82 L 185 82" fill="none" stroke="#818cf8" strokeWidth="2.5" strokeLinecap="round" />
        {/* QRS complex */}
        <path
          d="M 185 82 L 198 94 L 218 18 L 236 102 L 248 82"
          fill="none"
          stroke="#2dd4bf"
          strokeWidth="3.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* ST segment */}
        <path d="M 248 82 L 305 82" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
        {/* T wave */}
        <path d="M 305 82 Q 350 38 395 82" fill="none" stroke="#c084fc" strokeWidth="3.5" strokeLinecap="round" />
        {/* Baseline right */}
        <path d="M 395 82 L 510 82" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />

        {/* Labels */}
        <text x="112" y="46" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="700">P</text>
        <text x="162" y="102" textAnchor="middle" fill="#818cf8" fontSize="10" fontWeight="600">PR</text>
        <text x="218" y="12" textAnchor="middle" fill="#2dd4bf" fontSize="11" fontWeight="700">QRS</text>
        <text x="276" y="102" textAnchor="middle" fill="#fbbf24" fontSize="10" fontWeight="600">ST</text>
        <text x="350" y="34" textAnchor="middle" fill="#c084fc" fontSize="11" fontWeight="700">T</text>
      </svg>
    </div>
  )
}

function LiveECGSimulator() {
  const [patternId, setPatternId] = React.useState('normal')
  const [bpm, setBpm] = React.useState(ECG_PATTERNS.normal.defaultBpm)
  const [speed, setSpeed] = React.useState(1)
  const [isRunning, setIsRunning] = React.useState(true)
  const [resetSignal, setResetSignal] = React.useState(0)
  const [pulseActive, setPulseActive] = React.useState(false)
  const pulseTimeoutRef = React.useRef(null)

  const currentPattern = ECG_PATTERNS[patternId]

  const handleBeatPulse = React.useCallback(() => {
    setPulseActive(true)
    if (pulseTimeoutRef.current) window.clearTimeout(pulseTimeoutRef.current)
    pulseTimeoutRef.current = window.setTimeout(() => {
      setPulseActive(false)
    }, 150)
  }, [])

  React.useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current) window.clearTimeout(pulseTimeoutRef.current)
    }
  }, [])

  const handleSelectPattern = (nextId) => {
    setPatternId(nextId)
    setBpm(ECG_PATTERNS[nextId].defaultBpm)
  }

  const handlePause = () => setIsRunning(false)
  const handleResume = () => setIsRunning(true)
  const handleReset = () => {
    setBpm(currentPattern.defaultBpm)
    setSpeed(1)
    setIsRunning(true)
    setResetSignal((n) => n + 1)
  }

  const rrMs = Math.round(60000 / bpm)

  return (
    <div className="space-y-6">
      {/* 1. Page title, description, and back navigation */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Link to="/" className="btn-ghost !px-2.5 !py-1.5 !text-xs">
              <ChevronLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
            <Link to="/dashboard" className="btn-ghost !px-2.5 !py-1.5 !text-xs">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </div>
          <h1 className="section-title">Live ECG Simulator</h1>
          <p className="section-subtitle mt-1">
            Explore how ECG waveforms change with heart rate, rhythm patterns, and signal speed.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              isRunning
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isRunning ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {isRunning ? 'Running' : 'Paused'}
          </div>
        </div>
      </div>

      {/* 2. Large Animated ECG Monitor */}
      <Card className="overflow-hidden p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-150 ${
                pulseActive && isRunning ? 'scale-110' : 'scale-100'
              } ${
                currentPattern.isSimulatedAbnormal
                  ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                  : 'bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400'
              }`}
            >
              <HeartPulse className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {currentPattern.name}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    currentPattern.isSimulatedAbnormal
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      : 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
                  }`}
                >
                  {currentPattern.badge}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simulated Lead II monitor · R-R interval ~{rrMs} ms · Scroll speed {speed}x
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 dark:border-slate-700 dark:bg-slate-800/60">
            <span
              className={`h-2.5 w-2.5 rounded-full transition-opacity duration-150 ${
                pulseActive && isRunning ? 'opacity-100 bg-emerald-500' : 'opacity-40 bg-slate-400'
              }`}
            />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Live Heart Rate
              </p>
              <p className="font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">
                {bpm} <span className="text-xs font-semibold text-slate-500">BPM</span>
              </p>
            </div>
          </div>
        </div>

        <LiveECGMonitor
          pattern={patternId}
          bpm={bpm}
          speed={speed}
          isRunning={isRunning}
          resetSignal={resetSignal}
          onBeatPulse={handleBeatPulse}
        />

        {/* 5. Pause, Resume, and Reset buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePause}
              disabled={!isRunning}
              className="btn-secondary !py-2"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>
            <button
              type="button"
              onClick={handleResume}
              disabled={isRunning}
              className="btn-primary !py-2"
            >
              <Play className="h-4 w-4" />
              Resume
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="btn-ghost border border-slate-200 !py-2 dark:border-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>

          <p className="text-xs text-slate-400">
            Synthetic educational waveform · Runs locally in browser
          </p>
        </div>
      </Card>

      {/* 3 & 4. Pattern selection + Heart Rate & Waveform Speed sliders */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="ECG Pattern Selection"
            subtitle="Switch rhythms to compare beat timing and morphology"
            icon={Activity}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {PATTERN_ORDER.map((id) => {
              const p = ECG_PATTERNS[id]
              const selected = patternId === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectPattern(id)}
                  className={`rounded-xl border-2 p-3.5 text-left transition-all ${
                    selected
                      ? p.isSimulatedAbnormal
                        ? 'border-amber-500 bg-amber-50/70 dark:border-amber-400 dark:bg-amber-500/10'
                        : 'border-primary-500 bg-primary-50/70 dark:border-aqua-400 dark:bg-primary-500/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {p.name}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {p.defaultBpm} BPM
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{p.badge}</p>
                </button>
              )
            })}
          </div>

          <div
            className={`mt-4 rounded-xl border p-3.5 text-xs leading-relaxed ${
              currentPattern.isSimulatedAbnormal
                ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300'
            }`}
          >
            <p className="font-semibold">
              {currentPattern.name}
              {currentPattern.isSimulatedAbnormal ? ' (Simulated Educational Example)' : ''}
            </p>
            <p className="mt-1">{currentPattern.summary}</p>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Rate &amp; Sweep Controls"
            subtitle="Adjust beat frequency (BPM) and monitor scroll speed independently"
            icon={Gauge}
          />
          <div className="space-y-6">
            {/* Heart Rate Slider */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="hr-slider" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Heart Rate (BPM)
                </label>
                <span className="rounded-lg bg-primary-50 px-2.5 py-1 font-mono text-sm font-bold text-primary-700 dark:bg-primary-500/15 dark:text-aqua-300">
                  {bpm} BPM
                </span>
              </div>
              <input
                id="hr-slider"
                type="range"
                min={40}
                max={180}
                step={1}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-primary-600"
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                <span>40 BPM (Slow)</span>
                <span>100 BPM</span>
                <span>180 BPM (Fast)</span>
              </div>
            </div>

            {/* Waveform Speed Slider */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="speed-slider" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Waveform Speed
                </label>
                <span className="rounded-lg bg-teal-50 px-2.5 py-1 font-mono text-sm font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                  {speed}x
                </span>
              </div>
              <input
                id="speed-slider"
                type="range"
                min={0.5}
                max={2}
                step={0.5}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-teal-600"
              />
              <div className="mt-2.5 flex gap-2">
                {SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSpeed(opt)}
                    className={`flex-1 rounded-lg border py-1 text-xs font-semibold transition-colors ${
                      speed === opt
                        ? 'border-teal-500 bg-teal-50 text-teal-700 dark:border-teal-400 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* 6. Live Simulator Information */}
      <Card>
        <CardHeader title="Live Simulator Status" subtitle="Active telemetry parameters" icon={Info} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/40">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Selected Pattern
            </p>
            <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
              {currentPattern.name}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/40">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Heart Rate
            </p>
            <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
              {bpm} BPM <span className="font-normal text-slate-400">(~{rrMs} ms R-R)</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/40">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Animation Speed
            </p>
            <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
              {speed}x Monitor Sweep
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/40">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Simulator Status
            </p>
            <p
              className={`mt-1 font-display text-sm font-bold ${
                isRunning
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {isRunning ? 'Running' : 'Paused'}
            </p>
          </div>
        </div>
      </Card>

      {/* 7. Understand Your ECG Educational Section */}
      <Card>
        <CardHeader
          title="Understand Your ECG"
          subtitle="Interactive guide to waveform components and the selected rhythm"
          icon={BookOpen}
        />

        <div className="space-y-6">
          <AnnotatedBeatLegend />

          <div className="rounded-xl border border-primary-200/80 bg-primary-50/60 p-4 dark:border-primary-500/30 dark:bg-primary-500/10">
            <p className="text-sm font-bold text-primary-900 dark:text-aqua-300">
              Current Simulation: {currentPattern.name} ({bpm} BPM)
              {currentPattern.isSimulatedAbnormal ? ' — Simulated Educational Pattern' : ''}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {currentPattern.summary}
            </p>
            <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {currentPattern.visibleCharacteristics.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500 dark:bg-aqua-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {WAVEFORM_COMPONENTS.map((comp) => (
              <div
                key={comp.name}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${comp.color}`} />
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {comp.name}
                    </h3>
                  </div>
                </div>
                <span className={`mb-2 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${comp.badge}`}>
                  {comp.role}
                </span>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {comp.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Educational Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Educational Simulation Notice:</strong> This simulator generates synthetic ECG
          waveforms mathematically in your browser for educational visualization only. Simulated
          patterns are not real patient ECGs and are not intended for clinical diagnosis or medical
          decision-making.
        </p>
      </div>
    </div>
  )
}

export default LiveECGSimulator
