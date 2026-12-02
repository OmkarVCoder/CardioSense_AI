import React from 'react'

function generateWave() {
  const points = 400
  const data = []
  let phase = 0
  for (let i = 0; i < points; i++) {
    const t = i / points
    let val = 0.15 * Math.sin(2 * Math.PI * 0.3 * t * 10 + phase)
    // P wave
    val += 0.08 * Math.exp(-Math.pow((t % 1) * 10 - 0.2, 2) / 0.005)
    // QRS complex
    val -= 0.15 * Math.exp(-Math.pow((t % 1) * 10 - 0.5, 2) / 0.0008)
    val += 0.5 * Math.exp(-Math.pow((t % 1) * 10 - 0.52, 2) / 0.0004)
    val -= 0.1 * Math.exp(-Math.pow((t % 1) * 10 - 0.55, 2) / 0.0006)
    // T wave
    val += 0.12 * Math.exp(-Math.pow((t % 1) * 10 - 0.8, 2) / 0.01)
    phase += 0.02
    data.push(val)
  }
  return data
}

function ECGWaveform() {
  const data = React.useMemo(generateWave, [])
  const width = 800
  const height = 200
  const path = React.useMemo(() => {
    const stepX = width / (data.length - 1)
    const max = Math.max(...data.map(Math.abs)) * 1.2
    return data
      .map((v, i) => {
        const x = i * stepX
        const y = height / 2 - (v / max) * (height / 2 - 12)
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`
      })
      .join(' ')
  }, [data, width, height])

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" aria-hidden="true">
      <defs>
        <pattern id="heroEcgGrid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(34, 211, 238, 0.1)" strokeWidth="1" />
        </pattern>
        <linearGradient id="waveGlow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#fb7185" />
        </linearGradient>
        <filter id="ecgNeon" x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width={width} height={height} fill="url(#heroEcgGrid)" rx="12" />
      <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="rgba(148, 163, 184, 0.18)" strokeDasharray="4 6" />
      <path
        d={path}
        fill="none"
        stroke="url(#waveGlow)"
        strokeWidth="2.75"
        strokeLinejoin="round"
        strokeLinecap="round"
        filter="url(#ecgNeon)"
      />
    </svg>
  )
}

export default ECGWaveform
