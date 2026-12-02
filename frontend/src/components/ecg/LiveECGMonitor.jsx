import React from 'react'
import { sampleECGSignal } from '../../utils/ecgSimulator'

const BASE_PX_PER_SEC = 165
const SAMPLE_STEP_PX = 2

function LiveECGMonitor({ pattern, bpm, speed, isRunning, resetSignal, onBeatPulse }) {
  const canvasRef = React.useRef(null)
  const containerRef = React.useRef(null)

  // Keep live parameters in refs so the animation loop never restarts or causes React re-renders
  const paramsRef = React.useRef({ pattern, bpm, speed, isRunning })
  React.useEffect(() => {
    paramsRef.current = { pattern, bpm, speed, isRunning }
  }, [pattern, bpm, speed, isRunning])

  const stateRef = React.useRef({
    simTime: 0,
    scrollPx: 0,
    lastFrameTs: null,
    lastBeatBucket: -1,
    points: [],
    width: 800,
    height: 320,
  })

  // Pre-seed waveform buffer when reset is triggered or on initial mount
  const seedBuffer = React.useCallback(() => {
    const st = stateRef.current
    const { pattern: pat, bpm: hr, speed: spd } = paramsRef.current
    const pxPerSec = BASE_PX_PER_SEC * spd
    const count = Math.max(2, Math.ceil(st.width / SAMPLE_STEP_PX) + 2)
    const totalWindowSec = (count * SAMPLE_STEP_PX) / pxPerSec

    const seeded = []
    for (let i = 0; i < count; i++) {
      const t = st.simTime - totalWindowSec + (i * SAMPLE_STEP_PX) / pxPerSec
      seeded.push(sampleECGSignal(Math.max(0, t), pat, hr))
    }
    st.points = seeded
  }, [])

  React.useEffect(() => {
    stateRef.current.simTime = 3.5
    stateRef.current.scrollPx = 0
    stateRef.current.lastFrameTs = null
    stateRef.current.lastBeatBucket = -1
    seedBuffer()
  }, [resetSignal, pattern, seedBuffer])

  React.useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const updateSize = () => {
      const rect = container.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const w = Math.max(300, Math.floor(rect.width))
      const h = window.innerWidth < 640 ? 250 : 330

      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`

      stateRef.current.width = w
      stateRef.current.height = h
      if (stateRef.current.points.length === 0) {
        seedBuffer()
      }
    }

    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(container)

    let rafId = null

    const draw = (ts) => {
      const st = stateRef.current
      const { pattern: pat, bpm: hr, speed: spd, isRunning: running } = paramsRef.current

      if (st.lastFrameTs === null) {
        st.lastFrameTs = ts
      }
      const rawDt = Math.min(0.05, Math.max(0, (ts - st.lastFrameTs) / 1000))
      st.lastFrameTs = ts

      const pxPerSec = BASE_PX_PER_SEC * spd
      const targetLen = Math.max(2, Math.ceil(st.width / SAMPLE_STEP_PX) + 2)

      if (running && rawDt > 0) {
        // Real-time beat cadence (independent of scroll speed)
        st.simTime += rawDt
        st.scrollPx += rawDt * pxPerSec

        const stepsToPush = Math.floor(st.scrollPx / SAMPLE_STEP_PX)
        if (stepsToPush > 0) {
          st.scrollPx -= stepsToPush * SAMPLE_STEP_PX
          for (let s = 0; s < stepsToPush; s++) {
            const sampleTime = st.simTime - ((stepsToPush - 1 - s) * SAMPLE_STEP_PX) / pxPerSec
            st.points.push(sampleECGSignal(sampleTime, pat, hr))
          }
          if (st.points.length > targetLen) {
            st.points.splice(0, st.points.length - targetLen)
          }
        }

        // Trigger visual beat indicator callback once per R-peak cycle
        const rr = 60 / Math.max(40, hr)
        const bucket = Math.floor(st.simTime / rr)
        if (bucket !== st.lastBeatBucket) {
          st.lastBeatBucket = bucket
          if (onBeatPulse) onBeatPulse()
        }
      }

      // Ensure buffer matches resized canvas width smoothly
      while (st.points.length < targetLen) {
        st.points.unshift(0)
      }
      if (st.points.length > targetLen) {
        st.points.splice(0, st.points.length - targetLen)
      }

      const ctx = canvas.getContext('2d')
      if (ctx) {
        const dpr = window.devicePixelRatio || 1
        ctx.save()
        ctx.scale(dpr, dpr)

        const w = st.width
        const h = st.height

        // Dark medical monitor backdrop
        ctx.fillStyle = '#07131d'
        ctx.fillRect(0, 0, w, h)

        // Subtle minor ECG grid (8px)
        const minor = 10
        const major = 50
        ctx.strokeStyle = 'rgba(20, 184, 166, 0.09)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let x = 0; x <= w; x += minor) {
          ctx.moveTo(x + 0.5, 0)
          ctx.lineTo(x + 0.5, h)
        }
        for (let y = 0; y <= h; y += minor) {
          ctx.moveTo(0, y + 0.5)
          ctx.lineTo(w, y + 0.5)
        }
        ctx.stroke()

        // Major ECG grid (50px)
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.2)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let x = 0; x <= w; x += major) {
          ctx.moveTo(x + 0.5, 0)
          ctx.lineTo(x + 0.5, h)
        }
        for (let y = 0; y <= h; y += major) {
          ctx.moveTo(0, y + 0.5)
          ctx.lineTo(w, y + 0.5)
        }
        ctx.stroke()

        // Isoelectric 0 mV baseline
        const baselineY = Math.round(h * 0.58)
        const ampScale = h * 0.34
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(0, baselineY + 0.5)
        ctx.lineTo(w, baselineY + 0.5)
        ctx.stroke()
        ctx.setLineDash([])

        // Scale calibration label
        ctx.fillStyle = 'rgba(148, 163, 184, 0.75)'
        ctx.font = '11px Inter, system-ui, sans-serif'
        ctx.fillText('Lead II (Simulated)', 12, 20)
        ctx.fillText('0.0 mV baseline', 12, baselineY - 6)

        // Draw ECG trace right-to-left (newest sample at right edge)
        const pts = st.points
        const rightMargin = 14
        const traceWidth = w - rightMargin
        const startX = traceWidth - (pts.length - 1) * SAMPLE_STEP_PX

        // Soft glow pass
        ctx.save()
        ctx.strokeStyle = pat === 'abnormal' ? 'rgba(245, 158, 11, 0.32)' : 'rgba(34, 211, 238, 0.28)'
        ctx.lineWidth = 5
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        for (let i = 0; i < pts.length; i++) {
          const x = startX + i * SAMPLE_STEP_PX
          const y = baselineY - pts[i] * ampScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
        ctx.restore()

        // Crisp primary trace
        ctx.strokeStyle = pat === 'abnormal' ? '#fbbf24' : '#2dd4bf'
        ctx.lineWidth = 2.25
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        let lastX = traceWidth
        let lastY = baselineY
        for (let i = 0; i < pts.length; i++) {
          const x = startX + i * SAMPLE_STEP_PX
          const y = baselineY - pts[i] * ampScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
          lastX = x
          lastY = y
        }
        ctx.stroke()

        // Leading phosphor pen dot
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(lastX, lastY, 4, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = pat === 'abnormal' ? 'rgba(251, 191, 36, 0.45)' : 'rgba(45, 212, 191, 0.45)'
        ctx.beginPath()
        ctx.arc(lastX, lastY, 8, 0, Math.PI * 2)
        ctx.fill()

        ctx.restore()
      }

      rafId = window.requestAnimationFrame(draw)
    }

    rafId = window.requestAnimationFrame(draw)

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [seedBuffer, onBeatPulse])

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07131d] shadow-inner"
    >
      <canvas
        ref={canvasRef}
        aria-label="Animated simulated ECG waveform monitor"
        className="block w-full"
      />
    </div>
  )
}

export default LiveECGMonitor
