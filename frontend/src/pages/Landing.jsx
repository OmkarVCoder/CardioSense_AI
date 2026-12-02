import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  HeartPulse,
  Heart,
  Activity,
  LayoutDashboard,
  Upload,
  BrainCircuit,
  Sparkles,
  LineChart,
  BarChart3,
  ShieldCheck,
  FileText,
  ArrowRight,
  Cpu,
  Database,
  Eye,
  Wifi,
  Sun,
  Moon,
  Box,
} from 'lucide-react'
import ECGWaveform from '../components/ecg/ECGWaveform'
import { useTheme } from '../context/ThemeContext'
import { api } from '../services/api'

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: 'easeOut' },
  }),
}

function Feature({ icon: Icon, title, desc, color = 'primary' }) {
  const colorMap = {
    primary: 'bg-primary-500/10 text-primary-600 ring-1 ring-primary-500/20 dark:bg-aqua-500/10 dark:text-aqua-300 dark:ring-aqua-400/25',
    teal: 'bg-teal-500/10 text-teal-600 ring-1 ring-teal-500/20 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-400/25',
    purple: 'bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/20 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/25',
    blue: 'bg-sky-500/10 text-sky-600 ring-1 ring-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/25',
    amber: 'bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/25',
    red: 'bg-pulse-500/10 text-pulse-600 ring-1 ring-pulse-500/20 dark:bg-pulse-500/10 dark:text-pulse-400 dark:ring-pulse-400/25',
  }
  return (
    <motion.div variants={fadeUp} custom={0} className="card card-hover p-6">
      <span className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${colorMap[color]}`}>
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mb-2 font-display text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{desc}</p>
    </motion.div>
  )
}

function Landing() {
  const { theme, toggleTheme } = useTheme()
  const [modelStatus, setModelStatus] = React.useState(null)
  const [stats, setStats] = React.useState(null)

  React.useEffect(() => {
    api.getHealth().then((h) => setModelStatus(h)).catch(() => setModelStatus({ model_loaded: false }))
    api.getStatistics().then((s) => setStats(s)).catch(() => {})
  }, [])

  const steps = [
    { icon: Upload, title: 'Upload', desc: 'Upload a 12-lead ECG recording (WFDB .hea/.dat, or .mat, .csv, .npy).' },
    { icon: BrainCircuit, title: 'Analyze', desc: 'A real trained deep learning model processes the signal with the original preprocessing pipeline.' },
    { icon: Eye, title: 'Explain', desc: 'View predictions, probabilities, and signal attribution — with clear caveats.' },
    { icon: FileText, title: 'Review', desc: 'Save analyses to history, generate PDF reports, and explore analytics.' },
  ]

  return (
    <div className="min-h-screen">
      <nav className="glass fixed top-0 z-50 w-full border-b border-slate-200/70 dark:border-cyan-500/15">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 via-teal-500 to-aqua-400 text-white shadow-glow">
              <HeartPulse className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-pulse-500 ring-2 ring-white dark:ring-surface-dark" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              CardioSense <span className="bg-gradient-to-r from-primary-600 to-teal-500 bg-clip-text text-transparent dark:from-aqua-300 dark:to-teal-300">AI</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/dashboard" className="btn-ghost hidden sm:inline-flex">Dashboard</Link>
            <Link to="/heart-explorer" className="btn-ghost hidden md:inline-flex">3D Heart Explorer</Link>
            <Link to="/simulator" className="btn-ghost hidden sm:inline-flex">Live ECG Simulator</Link>
            <Link to="/model" className="btn-ghost hidden sm:inline-flex">Model</Link>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-600 transition-colors hover:border-primary-400 hover:text-primary-600 dark:border-cyan-500/20 dark:bg-slate-900/80 dark:text-aqua-300 dark:hover:border-aqua-400/50"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/analyze" className="btn-primary">
              <Activity className="h-4 w-4" />
              Analyze ECG
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#040814] via-[#071124] to-[#081529] pb-20 pt-32 text-white">
        <div className="ecg-grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="expo-dot-bg pointer-events-none absolute inset-0 opacity-30" />
        <div className="pointer-events-none absolute -right-24 top-12 h-[28rem] w-[28rem] rounded-full bg-aqua-500/20 blur-[110px]" />
        <div className="pointer-events-none absolute -left-28 bottom-4 h-96 w-96 rounded-full bg-pulse-500/15 blur-[110px]" />
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-teal-500/10 blur-[100px]" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={0}>
              <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-aqua-400/35 bg-aqua-500/10 px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-aqua-300 shadow-glow">
                <span className="h-2 w-2 animate-ping rounded-full bg-pulse-400" />
                <Sparkles className="h-3.5 w-3.5" />
                Deep Learning Cardiac Telemetry Platform
              </span>
            </motion.div>
            <motion.h1
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={1}
              className="font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl md:text-6xl"
            >
              Smart Cardiac AI.
              <br />
              <span className="bg-gradient-to-r from-aqua-300 via-teal-300 to-pulse-400 bg-clip-text text-transparent">
                ECG &amp; 3D Insights.
              </span>
            </motion.h1>
            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={2}
              className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
            >
              Classify 12-lead ECG recordings and ECG scans with dual PyTorch models (ECGCNN &amp; EfficientNet-B0),
              inspect signal attributions, simulate live rhythms, and explore a 3D beating heart.
            </motion.p>
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={3}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <Link to="/analyze" className="btn-primary !px-6 !py-3 !text-base">
                Start Analysis
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/heart-explorer"
                className="btn border border-pulse-400/40 bg-pulse-500/15 !px-6 !py-3 !text-base text-rose-100 backdrop-blur hover:border-pulse-400/70 hover:bg-pulse-500/25"
              >
                <Box className="h-5 w-5 text-pulse-400" />
                3D Heart Explorer
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.7 }}
            className="mx-auto mt-14 max-w-5xl"
          >
            <div className="rounded-3xl border border-cyan-400/20 bg-[#070f20]/85 p-5 shadow-glow backdrop-blur-xl sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-2 font-mono font-semibold text-teal-300">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal-400 shadow-[0_0_10px_#34d399]" />
                    LIVE 12-LEAD TELEMETRY MONITOR
                  </span>
                  <span className="hidden rounded-md border border-pulse-500/30 bg-pulse-500/10 px-2 py-0.5 font-mono text-[11px] text-pulse-300 sm:inline-flex">
                    ECGCNN + EfficientNet-B0
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-slate-400">
                  <span>10 s · 100 Hz</span>
                  {stats && typeof stats.total_analyses === 'number' && (
                    <span className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-aqua-300">
                      {stats.total_analyses} Stored Analyses
                    </span>
                  )}
                </div>
              </div>
              <ECGWaveform />
            </div>
          </motion.div>

          {modelStatus && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.75 }}
              className="mx-auto mt-6 flex max-w-5xl flex-wrap items-center justify-center gap-4 rounded-2xl border border-cyan-500/20 bg-[#081022]/80 px-6 py-3 font-mono text-xs text-slate-300 backdrop-blur"
            >
              <span className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-aqua-400" />
                DEVICE: {(modelStatus.device || 'cpu').toUpperCase()}
              </span>
              <span className="hidden h-3 w-px bg-white/15 sm:inline-block" />
              <span className="flex items-center gap-2">
                <Database className="h-4 w-4 text-teal-400" />
                MODEL v{modelStatus.version || '1.0'}
              </span>
              <span className="hidden h-3 w-px bg-white/15 sm:inline-block" />
              <span
                className={`flex items-center gap-2 ${
                  modelStatus.model_loaded ? 'text-teal-300' : 'text-amber-300'
                }`}
              >
                <Wifi className="h-4 w-4" />
                {modelStatus.model_loaded ? 'STATUS: MODEL LOADED' : 'STATUS: MODEL OFFLINE'}
              </span>
            </motion.div>
          )}
        </div>
      </section>

      {/* Quick Access Workspace Cards */}
      <section className="pt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="telemetry-chip mb-2">Interactive Modules</span>
              <h2 className="section-title">Explore the CardioSense Suite</h2>
            </div>
            <p className="section-subtitle max-w-md">
              Jump straight into clinical AI inference, live rhythm simulation, or interactive 3D cardiac electrophysiology.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/dashboard" className="card card-hover group flex flex-col justify-between p-6">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-500/10 text-primary-600 ring-1 ring-primary-500/25 dark:bg-aqua-500/10 dark:text-aqua-300 dark:ring-aqua-400/25">
                    <LayoutDashboard className="h-6 w-6" />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">Telemetry</span>
                </div>
                <h3 className="mb-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  Dashboard
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  View live analysis statistics, normal vs. abnormal counts, and recent ECG predictions.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 transition-transform group-hover:translate-x-1 dark:text-aqua-300">
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link to="/heart-explorer" className="card card-hover group flex flex-col justify-between p-6 hover:!border-pulse-400/60">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pulse-500/10 text-pulse-600 ring-1 ring-pulse-500/25 dark:bg-pulse-500/15 dark:text-pulse-400 dark:ring-pulse-400/30">
                    <Heart className="h-6 w-6" />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-pulse-500">3D Anatomy</span>
                </div>
                <h3 className="mb-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  3D Heart Explorer
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Rotate a translucent 3D glass heart, inspect chambers &amp; valves, and trace electrical signals to ECG waves.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-pulse-600 transition-transform group-hover:translate-x-1 dark:text-pulse-400">
                Explore 3D Heart
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link to="/simulator" className="card card-hover group flex flex-col justify-between p-6 hover:!border-teal-400/60">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 ring-1 ring-teal-500/25 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-400/30">
                    <HeartPulse className="h-6 w-6" />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-500">Real-Time Sim</span>
                </div>
                <h3 className="mb-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  Live ECG Simulator
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Explore real-time ECG waveforms and understand how heart rate and rhythm affect ECG patterns.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 transition-transform group-hover:translate-x-1 dark:text-teal-300">
                Launch Simulator
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link to="/analyze" className="card card-hover group flex flex-col justify-between p-6">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 ring-1 ring-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/30">
                    <Activity className="h-6 w-6" />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-500">AI Inference</span>
                </div>
                <h3 className="mb-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  Analyze ECG
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Upload 12-lead ECG signals or ECG scan images for live PyTorch inference and explainability.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 transition-transform group-hover:translate-x-1 dark:text-sky-300">
                Start Analysis
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} className="mb-12 text-center">
            <span className="telemetry-chip mb-3">Diagnostic Pipeline</span>
            <h2 className="section-title">How it works</h2>
            <p className="section-subtitle mx-auto mt-2 max-w-xl">
              From raw ECG to clear, explainable insights in four steps.
            </p>
          </motion.div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <motion.div key={s.title} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i}>
                <div className="card card-hover relative h-full p-6">
                  <span className="absolute right-5 top-4 font-mono text-3xl font-bold text-slate-200 dark:text-cyan-500/15">
                    0{i + 1}
                  </span>
                  <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 via-teal-500 to-aqua-400 text-white shadow-glow">
                    <s.icon className="h-6 w-6" />
                  </span>
                  <h3 className="mb-2 font-display text-base font-semibold text-slate-900 dark:text-white">{s.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{s.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y border-slate-200/70 bg-white/50 py-20 backdrop-blur-sm dark:border-cyan-500/10 dark:bg-[#070e1d]/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} className="mb-12 text-center">
            <span className="telemetry-chip mb-3">System Capabilities</span>
            <h2 className="section-title">AI Workflow &amp; Features</h2>
            <p className="section-subtitle mx-auto mt-2 max-w-xl">
              A complete toolkit built around real deep learning ECG models.
            </p>
          </motion.div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Feature icon={BrainCircuit} color="primary" title="Real Trained Model" desc="A 1D CNN (ECGCNN) trained on PTB-XL with 5 diagnostic superclasses. No fake predictions, ever." />
            <Feature icon={LineChart} color="teal" title="Interactive ECG Charts" desc="Zoom, pan, and inspect 12-lead waveforms with a grid, time axis, and lead selector." />
            <Feature icon={Eye} color="purple" title="Explainable AI" desc="Integrated Gradients attribution showing which leads and signal regions drove the prediction." />
            <Feature icon={FileText} color="blue" title="PDF Reports" desc="Branded reports with prediction, probabilities, statistics, and explainability." />
            <Feature icon={BarChart3} color="amber" title="Analytics Dashboard" desc="Real statistics computed live from your analysis history — nothing hardcoded." />
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="pt-16 pb-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="card flex items-start gap-3 p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-500" />
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Medical disclaimer</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                CardioSense AI provides AI-generated ECG signal analysis for research and decision-support purposes.
                It is not a medical diagnosis and does not replace evaluation by a qualified healthcare professional.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Landing
