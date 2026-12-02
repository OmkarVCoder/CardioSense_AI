import React from 'react'
import { CONDUCTION_STAGES } from '../../utils/heartAnatomyData'

function gaussian(x, center, width) {
  const z = (x - center) / width
  return Math.exp(-0.5 * z * z)
}

/**
 * Educational single-cycle ECG morphology aligned cleanly with CONDUCTION_STAGES phases [0, 1):
 * - 0.00–0.20: P Wave (atrial depolarization)
 * - 0.20–0.36: PR Interval (AV node delay)
 * - 0.36–0.55: QRS Complex (ventricular depolarization)
 * - 0.55–0.72: ST Segment (ventricular contraction plateau)
 * - 0.72–1.00: T Wave (ventricular repolarization)
 */
function sampleSyncedWave(p) {
  const pWave = 0.16 * gaussian(p, 0.11, 0.036)
  const qWave = -0.14 * gaussian(p, 0.40, 0.014)
  const rWave = 1.05 * gaussian(p, 0.445, 0.017)
  const sWave = -0.28 * gaussian(p, 0.495, 0.016)
  const tWave = 0.32 * gaussian(p, 0.83, 0.055)
  return pWave + qWave + rWave + sWave + tWave
}

function SyncedECGTrace({ simClockRef, activeStageIndex, onSelectStage }) {
  const canvasRef = React.useRef(null)
  const containerRef = React.useRef(null)
  const activeStageRef = React.useRef(activeStageIndex)

  React.useEffect(() => {
    activeStageRef.current = activeStageIndex
  }, [activeStageIndex])

  React.useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let width = 700
    let height = 190

    const updateSize = () => {
      const rect = container.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      width = Math.max(280, Math.floor(rect.width))
      height = 190
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }

    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(container)

    let rafId = null

    const draw = () => {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        const dpr = window.devicePixelRatio || 1
        ctx.save()
        ctx.scale(dpr, dpr)

        const phase = simClockRef.current.phase
        const stageIdx = activeStageRef.current
        const activeStage = CONDUCTION_STAGES[stageIdx] || CONDUCTION_STAGES[0]

        // Medical dark backdrop
        ctx.fillStyle = '#07131d'
        ctx.fillRect(0, 0, width, height)

        // ECG grid
        ctx.strokeStyle = 'rgba(20, 184, 166, 0.09)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let x = 0; x <= width; x += 12) {
          ctx.moveTo(x + 0.5, 0)
          ctx.lineTo(x + 0.5, height)
        }
        for (let y = 0; y <= height; y += 12) {
          ctx.moveTo(0, y + 0.5)
          ctx.lineTo(width, y + 0.5)
        }
        ctx.stroke()

        const padX = 22
        const plotW = width - padX * 2
        const baselineY = Math.round(height * 0.66)
        const ampScale = height * 0.48

        // Shaded active stage region
        const sx0 = padX + activeStage.phaseStart * plotW
        const sx1 = padX + activeStage.phaseEnd * plotW
        ctx.fillStyle = `${activeStage.color}22`
        ctx.fillRect(sx0, 8, sx1 - sx0, height - 16)

        // Stage label inside shaded band
        ctx.fillStyle = activeStage.color
        ctx.font = 'bold 11px Inter, system-ui, sans-serif'
        ctx.fillText(activeStage.ecgComponent, Math.min(width - 90, sx0 + 6), 22)

        // Baseline
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)'
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(padX, baselineY + 0.5)
        ctx.lineTo(padX + plotW, baselineY + 0.5)
        ctx.stroke()
        ctx.setLineDash([])

        // Base full-cycle ECG trace
        const samples = 260
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)'
        ctx.lineWidth = 2
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        for (let i = 0; i <= samples; i++) {
          const p = i / samples
          const x = padX + p * plotW
          const y = baselineY - sampleSyncedWave(p) * ampScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()

        // Highlighted active ECG segment trace
        ctx.strokeStyle = activeStage.color
        ctx.lineWidth = 3.5
        ctx.beginPath()
        const segSteps = 90
        for (let i = 0; i <= segSteps; i++) {
          const p = activeStage.phaseStart + (i / segSteps) * (activeStage.phaseEnd - activeStage.phaseStart)
          const x = padX + p * plotW
          const y = baselineY - sampleSyncedWave(p) * ampScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()

        // Synchronized cursor & glowing dot at current cardiac cycle phase
        const curX = padX + phase * plotW
        const curY = baselineY - sampleSyncedWave(phase) * ampScale

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(curX, 8)
        ctx.lineTo(curX, height - 8)
        ctx.stroke()

        ctx.fillStyle = `${activeStage.color}66`
        ctx.beginPath()
        ctx.arc(curX, curY, 8, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(curX, curY, 4, 0, Math.PI * 2)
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
  }, [simClockRef])

  const handleCanvasClick = (e) => {
    if (!onSelectStage || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const padX = 22
    const plotW = Math.max(1, rect.width - padX * 2)
    const p = Math.min(0.999, Math.max(0, (e.clientX - rect.left - padX) / plotW))
    const idx = CONDUCTION_STAGES.findIndex((s) => p >= s.phaseStart && p < s.phaseEnd)
    if (idx >= 0) onSelectStage(idx)
  }

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07131d]"
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        aria-label="Synchronized educational ECG waveform"
        className="block w-full cursor-pointer"
      />
    </div>
  )
}

export default SyncedECGTrace
