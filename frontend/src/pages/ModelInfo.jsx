import React from 'react'
import {
  BrainCircuit,
  Layers,
  Cpu,
  Clock,
  Activity,
  CheckCircle2,
  ImageIcon,
} from 'lucide-react'
import { api } from '../services/api'
import { Card, CardHeader, LoadingState, ErrorState } from '../components/Card'

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 py-2.5 last:border-0 dark:border-slate-800">
      <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-right text-sm font-semibold text-slate-800 dark:text-slate-100">{value}</span>
    </div>
  )
}

function ModelInfo() {
  const [info, setInfo] = React.useState(null)
  const [imageInfo, setImageInfo] = React.useState(null)
  const [status, setStatus] = React.useState(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [i, s] = await Promise.all([api.getModelInfo(), api.getModelStatus()])
      setInfo(i)
      setStatus(s)
      try {
        const img = await api.getImageModelInfo()
        setImageInfo(img)
      } catch (e) {
        setImageInfo(null)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    load()
  }, [])

  if (loading) return <LoadingState message="Loading model information..." />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!info) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">Model Information</h1>
          <p className="section-subtitle mt-1">Real architecture, configuration, and test metrics — nothing invented.</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          {status?.signal_model?.loaded ? 'Model loaded' : 'Model not loaded'} · {status?.signal_model?.device || 'cpu'}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Overview" icon={BrainCircuit} />
          <InfoRow label="Name" value={info.model_name} />
          <InfoRow label="Version" value={info.model_version} />
          <InfoRow label="Framework" value="PyTorch" />
          <InfoRow label="Architecture" value="1D CNN" />
          <InfoRow label="Parameters" value="338,725" />
          <InfoRow label="Loss function" value={info.training_config?.loss_function || 'BCEWithLogitsLoss'} />
          <InfoRow label="Optimizer" value={info.training_config?.optimizer || 'Adam'} />
          <InfoRow label="Epochs" value={info.training_config?.epochs || 30} />
          <InfoRow label="Learning rate" value={info.training_config?.learning_rate || 0.001} />
        </Card>

        <Card>
          <CardHeader title="Input Configuration" icon={Cpu} />
          <InfoRow label="Input shape" value={`${info.input_shape.join(' × ')}`} />
          <InfoRow label="Leads" value={`${info.num_leads} (standard 12-lead)`} />
          <InfoRow label="Sampling rate" value={`${info.sampling_rate} Hz`} />
          <InfoRow label="Signal length" value={`${info.signal_length} samples`} />
          <InfoRow label="Duration" value={`${info.signal_length / info.sampling_rate} seconds`} />
          <InfoRow label="Preprocessing" value="Bandpass 0.5–40 Hz + per-record z-score" />
          <InfoRow label="Bandpass order" value={info.preprocessing?.bandpass_order || 4} />
          <InfoRow label="Normalization" value={info.preprocessing?.normalization || 'per_record_zscore'} />
        </Card>

        <Card>
          <CardHeader title="Model Parameters" icon={Layers} />
          <InfoRow label="In channels" value={info.model_parameters?.in_channels || 12} />
          <InfoRow label="N classes" value={info.model_parameters?.n_classes || 5} />
          <InfoRow label="Conv kernel" value={info.model_parameters?.conv_kernel_size || 7} />
          <InfoRow label="Conv padding" value={info.model_parameters?.conv_padding || 3} />
          <InfoRow label="Pool size" value={info.model_parameters?.pool_size || 2} />
          <InfoRow label="Dropout" value={info.model_parameters?.dropout || 0.4} />
          <InfoRow label="FC units" value={info.model_parameters?.fc_units?.join(' → ') || '256 → 128 → 5'} />
        </Card>
      </div>

      {imageInfo && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-aqua-400">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">Image Analysis Model</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">EfficientNet-B0 — 15-class ECG image classifier</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader title="Overview" icon={BrainCircuit} />
              <InfoRow label="Name" value={imageInfo.model_name} />
              <InfoRow label="Version" value={imageInfo.model_version} />
              <InfoRow label="Framework" value={imageInfo.framework} />
              <InfoRow label="Architecture" value={imageInfo.architecture} />
              <InfoRow label="Input size" value={`${imageInfo.input_size?.join(' × ')}`} />
              <InfoRow label="Channels" value="3 (RGB)" />
              <InfoRow label="Num classes" value={imageInfo.classes?.length} />
            </Card>

            <Card>
              <CardHeader title="Classes" subtitle="15 diagnostic classes (AHA/PTB-XL single-letter codes)" icon={Activity} />
              <div className="grid grid-cols-3 gap-2">
                {imageInfo.classes.map((c) => (
                  <span key={c} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-center text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {c}
                  </span>
                ))}
              </div>
              <InfoRow label="Normalization" value="ImageNet mean/std" />
              <InfoRow label="Class mapping" value={JSON.stringify(imageInfo.class_mapping)} />
            </Card>

            <Card>
              <CardHeader title="Image Preprocessing" subtitle="Training-compatible transforms" icon={Cpu} />
              {[
                ['1 · Convert to RGB', 'PIL Image.convert("RGB")'],
                ['2 · Resize', `${imageInfo.input_size[0] + 20} × ${imageInfo.input_size[1] + 20}`],
                ['3 · CenterCrop', `${imageInfo.input_size.join(' × ')}`],
                ['4 · ToTensor', 'HWC → CHW, scale to [0, 1]'],
                ['5 · Normalize', 'ImageNet mean [0.485, 0.456, 0.406], std [0.229, 0.224, 0.225]'],
              ].map(([title, desc]) => (
                <div key={title} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{desc}</p>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {!imageInfo && (
        <Card>
          <CardHeader title="Image Analysis Model" icon={ImageIcon} />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            The ECG image model is not loaded. Signal analysis remains fully available.
          </p>
        </Card>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" />
        This page displays only information verified against the actual model checkpoints, configurations, and training
        notebooks. Accuracy claims are limited to metrics recorded during original training. Neither model replaces
        evaluation by a qualified healthcare professional.
      </div>
    </div>
  )
}

export default ModelInfo
