import React from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity,
  Download,
  Trash2,
  ChevronLeft,
  BrainCircuit,
  AlertTriangle,
  ImageIcon,
} from 'lucide-react'
import { api } from '../services/api'
import { Card, CardHeader, LoadingState, ErrorState } from '../components/Card'
import ECGChart from '../components/ecg/ECGChart'
import ECG12LeadGrid from '../components/ecg/ECG12LeadGrid'
import ECGPatternAssessment from '../components/image-analysis/ECGPatternAssessment'
import {
  formatDate,
  formatDuration,
  getClassColor,
  signalQualityBadge,
} from '../utils/helpers'

const LEAD_NAMES = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6']

function Results() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [analysis, setAnalysis] = React.useState(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(null)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    const load = async () => {
      try {
        // Try image endpoint first - it enriches image analyses with interpretation fields
        let a = null
        try {
          a = await api.getImageAnalysis(id)
        } catch (_) {
          // If image endpoint fails (404), try signal endpoint
          a = await api.getAnalysis(id)
        }
        setAnalysis(a)
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  const handleDelete = async () => {
    if (!window.confirm('Delete this analysis?')) return
    setDeleting(true)
    try {
      await api.deleteAnalysis(id)
      navigate('/history')
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingState message="Loading analysis..." />
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />
  if (!analysis) return null

  const isImage = analysis.analysis_type === 'image'
  const reportUrl = isImage ? api.getImageReportUrl(analysis.id) : api.getReportUrl(analysis.id)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/history" className="btn-ghost !px-3 !py-2">
            <ChevronLeft className="h-4 w-4" />
            History
          </Link>
          <h1 className="section-title">Analysis #{analysis.id}</h1>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={reportUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            PDF Report
          </a>
          <button className="btn-secondary !text-red-600" onClick={handleDelete} disabled={deleting}>
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {isImage ? (
        <ImageResults analysis={analysis} />
      ) : (
        <SignalResults analysis={analysis} />
      )}
    </div>
  )
}

function ImageResults({ analysis }) {
  return (
    <div className="space-y-6">
      {/* 1. ECG Image */}
      {analysis.image_path && (
        <Card>
          <CardHeader
            title="ECG Image"
            subtitle="The uploaded image analyzed by the AI"
            icon={ImageIcon}
          />
          <img
            src={api.getImageUrl(analysis.id)}
            alt="ECG uploaded"
            className="max-h-96 w-full rounded-xl border border-slate-200 object-contain dark:border-slate-600"
            onError={(e) => { e.target.onerror = null; e.target.src = '' }}
          />
        </Card>
      )}

      {/* Predicted pattern, groups, subclass probabilities, summary, and next steps */}
      <ECGPatternAssessment analysis={analysis} showDisclaimer={false} />
    </div>
  )
}

function SignalResults({ analysis }) {
  const color = getClassColor(analysis.prediction)
  const quality = signalQualityBadge(analysis.signal_quality)
  const isNormal = analysis.prediction_code === 'NORM'
  const signal = analysis.signal_data || []
  const highlight =
    analysis.explainability && !analysis.explainability.error
      ? analysis.explainability.time_importance
      : null
  const [showExplain, setShowExplain] = React.useState(false)

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className={`card overflow-hidden border-l-4 p-6 ${color.border}`}>
          <div className="flex flex-wrap items-center gap-4">
            <span
              className={`flex h-16 w-16 items-center justify-center rounded-2xl ${color.bg} ${color.text} ${color.darkBg}`}
            >
              <Activity className="h-8 w-8" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Prediction
              </p>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {analysis.prediction}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">{analysis.file_name}</p>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="ecg-panel">
          <CardHeader
            title="ECG Waveform"
            subtitle="12-lead recording with zoom, pan, and lead inspection"
            icon={Activity}
            action={
              highlight ? (
                <button
                  className="btn-secondary !py-1.5 !text-xs"
                  onClick={() => setShowExplain((s) => !s)}
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                  {showExplain ? 'Hide' : 'Show'} importance
                </button>
              ) : null
            }
          />
          <ECGChart signal={signal} leadNames={LEAD_NAMES.slice(0, signal.length)} highlight={showExplain ? highlight : null} height={460} />
        </Card>

        {/* 12-Lead Grid Display */}
        {signal && signal.length > 0 && (
          <Card className="ecg-panel">
            <CardHeader
              title="12-Lead Clinical Display"
              subtitle="Standard clinical format ECG grid"
              icon={Activity}
            />
            <ECG12LeadGrid signalData={signal} samplingRate={analysis.sampling_rate || 100} />
          </Card>
        )}

        <Card>
          <CardHeader title="Signal Statistics" subtitle="Technical ECG data" icon={Activity} />
          <div className="space-y-3">
            {[
              ['Sampling rate', `${analysis.sampling_rate} Hz`],
              ['Duration', formatDuration(analysis.duration)],
              ['Leads', String(analysis.num_leads)],
              ['Signal quality', quality.label],
              ['Processing time', `${(analysis.processing_time || 0).toFixed(3)} s`],
              ['Analyzed', formatDate(analysis.created_at)],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
              >
                <span className="text-sm text-slate-500 dark:text-slate-400">{k}</span>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{v}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {analysis.warning && (
        <Card>
          <CardHeader title="Note" icon={AlertTriangle} />
          <p className="text-sm text-amber-700 dark:text-amber-400">{analysis.warning}</p>
        </Card>
      )}
    </>
  )
}

export default Results
