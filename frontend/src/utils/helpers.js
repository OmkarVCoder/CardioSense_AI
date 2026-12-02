export const CLASS_COLORS = {
  // Signal model (ECGCNN)
  Normal: { text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50', border: 'border-emerald-200 dark:border-emerald-500/40', hex: '#16a34a', darkBg: 'dark:bg-emerald-500/10' },
  'Myocardial Infarction': { text: 'text-red-700 dark:text-red-400', bg: 'bg-red-50', border: 'border-red-200 dark:border-red-500/40', hex: '#dc2626', darkBg: 'dark:bg-red-500/10' },
  'ST/T Changes': { text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50', border: 'border-amber-200 dark:border-amber-500/40', hex: '#d97706', darkBg: 'dark:bg-amber-500/10' },
  'Conduction Disturbance': { text: 'text-blue-700 dark:text-blue-400', bg: 'bg-blue-50', border: 'border-blue-200 dark:border-blue-500/40', hex: '#2563eb', darkBg: 'dark:bg-blue-500/10' },
  Hypertrophy: { text: 'text-purple-700 dark:text-purple-400', bg: 'bg-purple-50', border: 'border-purple-200 dark:border-purple-500/40', hex: '#9333ea', darkBg: 'dark:bg-purple-500/10' },
  // Image model (EfficientNet-B0)
  'Normal Beat': { text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50', border: 'border-emerald-200 dark:border-emerald-500/40', hex: '#10b981', darkBg: 'dark:bg-emerald-500/10' },
  'Left Bundle Branch Block Beat': { text: 'text-cyan-700 dark:text-cyan-400', bg: 'bg-cyan-50', border: 'border-cyan-200 dark:border-cyan-500/40', hex: '#0891b2', darkBg: 'dark:bg-cyan-500/10' },
  'Right Bundle Branch Block Beat': { text: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-50', border: 'border-sky-200 dark:border-sky-500/40', hex: '#0284c7', darkBg: 'dark:bg-sky-500/10' },
  'Atrial Escape Beat': { text: 'text-teal-700 dark:text-teal-400', bg: 'bg-teal-50', border: 'border-teal-200 dark:border-teal-500/40', hex: '#0d9488', darkBg: 'dark:bg-teal-500/10' },
  'Junctional Escape Beat': { text: 'text-teal-700 dark:text-teal-400', bg: 'bg-teal-50', border: 'border-teal-200 dark:border-teal-500/40', hex: '#14b8a6', darkBg: 'dark:bg-teal-500/10' },
  'Atrial Premature Beat': { text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50', border: 'border-amber-200 dark:border-amber-500/40', hex: '#f59e0b', darkBg: 'dark:bg-amber-500/10' },
  'Junctional Premature Beat': { text: 'text-orange-700 dark:text-orange-400', bg: 'bg-orange-50', border: 'border-orange-200 dark:border-orange-500/40', hex: '#ea580c', darkBg: 'dark:bg-orange-500/10' },
  'Supraventricular Premature Beat': { text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50', border: 'border-amber-200 dark:border-amber-500/40', hex: '#d97706', darkBg: 'dark:bg-amber-500/10' },
  'Aberrated Atrial Premature Beat': { text: 'text-orange-700 dark:text-orange-400', bg: 'bg-orange-50', border: 'border-orange-200 dark:border-orange-500/40', hex: '#f97316', darkBg: 'dark:bg-orange-500/10' },
  'Ventricular Premature Beat (PVC)': { text: 'text-red-700 dark:text-red-400', bg: 'bg-red-50', border: 'border-red-200 dark:border-red-500/40', hex: '#ef4444', darkBg: 'dark:bg-red-500/10' },
  'Ventricular Escape Beat': { text: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-50', border: 'border-rose-200 dark:border-rose-500/40', hex: '#e11d48', darkBg: 'dark:bg-rose-500/10' },
  'Fusion Beat': { text: 'text-purple-700 dark:text-purple-400', bg: 'bg-purple-50', border: 'border-purple-200 dark:border-purple-500/40', hex: '#9333ea', darkBg: 'dark:bg-purple-500/10' },
  'Unclassifiable Beat': { text: 'text-slate-700 dark:text-slate-300', bg: 'bg-slate-100', border: 'border-slate-200 dark:border-slate-600', hex: '#64748b', darkBg: 'dark:bg-slate-500/10' },
  'Paced Beat': { text: 'text-indigo-700 dark:text-indigo-400', bg: 'bg-indigo-50', border: 'border-indigo-200 dark:border-indigo-500/40', hex: '#4f46e5', darkBg: 'dark:bg-indigo-500/10' },
  'Fusion/Paced Beat': { text: 'text-violet-700 dark:text-violet-400', bg: 'bg-violet-50', border: 'border-violet-200 dark:border-violet-500/40', hex: '#7c3aed', darkBg: 'dark:bg-violet-500/10' },
}

export const PREDICTION_CODE_MAP = {
  NORM: 'Normal',
  MI: 'Myocardial Infarction',
  STTC: 'ST/T Changes',
  CD: 'Conduction Disturbance',
  HYP: 'Hypertrophy',
}

export const SUBCLASS_LABEL_MAP = {
  N: 'Normal Beat',
  L: 'Left Bundle Branch Block Beat',
  R: 'Right Bundle Branch Block Beat',
  e: 'Atrial Escape Beat',
  j: 'Junctional Escape Beat',
  A: 'Atrial Premature Beat',
  J: 'Junctional Premature Beat',
  S: 'Supraventricular Premature Beat',
  aa: 'Aberrated Atrial Premature Beat',
  V: 'Ventricular Premature Beat (PVC)',
  E: 'Ventricular Escape Beat',
  F: 'Fusion Beat',
  Q: 'Unclassifiable Beat',
  p: 'Paced Beat',
  f: 'Fusion/Paced Beat',
}

export const SUBCLASS_ORDER = ['N', 'L', 'R', 'e', 'j', 'A', 'J', 'S', 'aa', 'V', 'E', 'F', 'Q', 'p', 'f']

export const GROUP_DEFINITIONS = {
  Normal: ['N', 'L', 'R', 'e', 'j'],
  Supraventricular: ['A', 'J', 'S', 'aa'],
  Ventricular: ['V', 'E'],
  Fusion: ['F'],
  'Other/Unclassifiable': ['Q', 'p', 'f'],
}

export const GROUP_ORDER = ['Normal', 'Supraventricular', 'Ventricular', 'Fusion', 'Other/Unclassifiable']

export function humanReadableLabel(code) {
  if (!code) return ''
  return SUBCLASS_LABEL_MAP[code] || code
}

export function getClassColor(prediction, predictionCode) {
  const mappedFromCode =
    (predictionCode && (PREDICTION_CODE_MAP[predictionCode] || SUBCLASS_LABEL_MAP[predictionCode])) ||
    null
  const key = CLASS_COLORS[prediction] ? prediction : mappedFromCode
  return (key && CLASS_COLORS[key]) || {
    text: 'text-slate-600 dark:text-slate-300',
    bg: 'bg-slate-100',
    border: 'border-slate-200 dark:border-slate-700',
    hex: '#64748b',
    darkBg: 'dark:bg-slate-500/10',
  }
}

export function formatConfidence(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A'
  return `${(value * 100).toFixed(1)}%`
}

export function formatDate(iso) {
  if (!iso) return 'N/A'
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDuration(seconds) {
  if (seconds === undefined || seconds === null) return 'N/A'
  return `${seconds.toFixed(1)} s`
}

export function signalQualityBadge(quality) {
  const map = {
    excellent: { label: 'Excellent', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' },
    good: { label: 'Good', cls: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400' },
    fair: { label: 'Fair', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400' },
    poor: { label: 'Poor', cls: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400' },
  }
  return map[quality] || { label: quality, cls: 'bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-400' }
}
