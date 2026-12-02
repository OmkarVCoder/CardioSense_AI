import React from 'react'
import { Link } from 'react-router-dom'
import {
  HeartPulse,
  RotateCcw,
  RefreshCw,
  Play,
  Pause,
  Sparkles,
  ChevronLeft,
  LayoutDashboard,
  Activity,
  Compass,
} from 'lucide-react'
import { Card, CardHeader } from '../components/Card'
import GlassHeartScene from '../components/heart3d/GlassHeartScene'
import SyncedECGTrace from '../components/heart3d/SyncedECGTrace'
import {
  ANATOMY_CATEGORIES,
  HEART_STRUCTURES,
  CONDUCTION_STAGES,
} from '../utils/heartAnatomyData'

const CHAMBER_IDS = ['right_atrium', 'right_ventricle', 'left_atrium', 'left_ventricle']

function HeartExplorer() {
  const [selectedId, setSelectedId] = React.useState('left_ventricle')
  const [multiHighlightIds, setMultiHighlightIds] = React.useState(null)
  const [activeCategory, setActiveCategory] = React.useState('vessel')
  const [autoRotate, setAutoRotate] = React.useState(false)
  const [cameraCommand, setCameraCommand] = React.useState(null)

  // Conduction & ECG synchronization state (clock ref avoids per-frame React renders)
  const simClockRef = React.useRef({ phase: 0.05, isPlaying: true, speed: 1 })
  const [isPlaying, setIsPlaying] = React.useState(true)
  const [activeStageIndex, setActiveStageIndex] = React.useState(0)

  const focusCamera = React.useCallback((pos, target) => {
    setCameraCommand({ pos, target, ts: Date.now() })
  }, [])

  const handleSelectStructure = React.useCallback(
    (id) => {
      setMultiHighlightIds(null)
      setSelectedId(id)
      if (id && HEART_STRUCTURES[id]) {
        const meta = HEART_STRUCTURES[id]
        focusCamera(meta.cameraPos, meta.cameraTarget)
        if (meta.category !== 'chamber') {
          setActiveCategory(meta.category)
        }
      }
    },
    [focusCamera]
  )

  const handleResetCamera = () => {
    setMultiHighlightIds(null)
    focusCamera([0.15, 0.25, 4.1], [0.0, -0.1, 0.0])
  }

  // Conduction animation controls
  const handlePlayConduction = () => {
    simClockRef.current.isPlaying = true
    setIsPlaying(true)
  }

  const handlePauseConduction = () => {
    simClockRef.current.isPlaying = false
    setIsPlaying(false)
  }

  const handleRestartConduction = () => {
    simClockRef.current.phase = 0.01
    simClockRef.current.isPlaying = true
    setIsPlaying(true)
    setActiveStageIndex(0)
  }

  const jumpToStage = React.useCallback((idx, highlightRelated = true) => {
    const safeIdx = ((idx % CONDUCTION_STAGES.length) + CONDUCTION_STAGES.length) % CONDUCTION_STAGES.length
    const stage = CONDUCTION_STAGES[safeIdx]
    // Pause at midpoint of stage so user can inspect the exact conduction & ECG alignment
    simClockRef.current.isPlaying = false
    simClockRef.current.phase = (stage.phaseStart + stage.phaseEnd) / 2
    setIsPlaying(false)
    setActiveStageIndex(safeIdx)
    if (highlightRelated) {
      const primaryConduction = stage.conductionIds[0]
      if (primaryConduction) {
        setSelectedId(primaryConduction)
      }
      setMultiHighlightIds([...stage.conductionIds, ...stage.anatomyIds])
    }
  }, [])

  const selectedMeta = selectedId ? HEART_STRUCTURES[selectedId] : null
  const activeStage = CONDUCTION_STAGES[activeStageIndex] || CONDUCTION_STAGES[0]

  const categoryStructures = React.useMemo(
    () => Object.values(HEART_STRUCTURES).filter((s) => s.category === activeCategory),
    [activeCategory]
  )

  return (
    <div className="space-y-8">
      {/* Header */}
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
          <h1 className="section-title">Interactive 3D Heart Explorer</h1>
          <p className="section-subtitle mt-1">
            Explore the anatomy of the human heart and discover how electrical signals coordinate every heartbeat.
          </p>
        </div>
      </div>

      {/* Main Section: Large 3D Glass Heart + Selected Structure Info Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400">
                  <HeartPulse className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Translucent Glass 3D Heart Model
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoRotate((r) => !r)}
                  className={`btn !px-3 !py-1.5 !text-xs ${
                    autoRotate
                      ? 'bg-primary-600 text-white hover:bg-primary-700'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
                  Auto-Rotate: {autoRotate ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset View
                </button>
                {selectedId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null)
                      setMultiHighlightIds(null)
                    }}
                    className="btn-ghost !px-2.5 !py-1.5 !text-xs"
                  >
                    Show All
                  </button>
                )}
              </div>
            </div>

            <GlassHeartScene
              selectedId={selectedId}
              multiHighlightIds={multiHighlightIds}
              onSelectStructure={handleSelectStructure}
              autoRotate={autoRotate}
              cameraCommand={cameraCommand}
              simClockRef={simClockRef}
              onStageChange={setActiveStageIndex}
            />
          </Card>
        </div>

        {/* Selected Structure Information Panel */}
        <div className="lg:col-span-4">
          <Card className="flex h-full flex-col justify-between p-5">
            {selectedMeta ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: selectedMeta.color }}
                      />
                      {selectedMeta.badge}
                    </span>
                    <h2 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
                      {selectedMeta.name}
                    </h2>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Location
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {selectedMeta.location}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Main Function
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {selectedMeta.function}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Role in Blood Circulation
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {selectedMeta.circulationRole}
                    </p>
                  </div>

                  <div
                    className="rounded-xl border p-3"
                    style={{
                      borderColor: `${selectedMeta.color}44`,
                      backgroundColor: `${selectedMeta.color}12`,
                    }}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                      Simple Explanation
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {selectedMeta.simpleExplanation}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-aqua-400">
                  <Compass className="h-6 w-6" />
                </span>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Inspect Any Cardiac Structure
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Click directly on any chamber, vessel, valve, septum, or conduction node in the
                  3D heart—or choose from the Anatomy Explorer below.
                </p>
              </div>
            )}

            <div className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
              Color-coded consistently across the 3D model, legend, and details.
            </div>
          </Card>
        </div>
      </div>

      {/* Anatomy Explorer: 4 Chambers + Categorized Structures */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader
            title="Cardiac Chambers"
            subtitle="Select any of the 4 chambers to focus &amp; highlight"
            icon={HeartPulse}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {CHAMBER_IDS.map((id) => {
              const ch = HEART_STRUCTURES[id]
              const active = selectedId === id || (multiHighlightIds && multiHighlightIds.includes(id))
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectStructure(id)}
                  className={`rounded-xl border-2 p-3.5 text-left transition-all ${
                    active
                      ? 'bg-slate-50 shadow-sm dark:bg-slate-800'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                  }`}
                  style={active ? { borderColor: ch.color } : undefined}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: ch.color }}
                    />
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {ch.name}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{ch.badge}</p>
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38bdf8]" />
              Right Heart (Deoxygenated)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#f43f5e]" />
              Left Heart (Oxygenated)
            </span>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title="Explore Heart Structures"
            subtitle="Great vessels, valves, septum, and electrical conduction nodes"
            icon={Sparkles}
          />

          <div className="mb-4 flex flex-wrap gap-2">
            {ANATOMY_CATEGORIES.filter((c) => c.id !== 'chamber').map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === cat.id
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-aqua-400 dark:bg-primary-500/15 dark:text-aqua-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {categoryStructures.map((item) => {
              const active = selectedId === item.id || (multiHighlightIds && multiHighlightIds.includes(item.id))
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectStructure(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'bg-slate-50 shadow-sm dark:bg-slate-800'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                  }`}
                  style={active ? { borderColor: item.color, borderWidth: '2px' } : undefined}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.badge}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </Card>
      </div>

      {/* ECG Synchronization Section */}
      <Card>
        <CardHeader
          title="From Electrical Activity to ECG"
          subtitle="Click any ECG wave or table row to highlight the matching electrical activity on the 3D heart"
          icon={Activity}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePlayConduction}
                disabled={isPlaying}
                className="btn-primary !px-3 !py-1.5 !text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                Play
              </button>
              <button
                type="button"
                onClick={handlePauseConduction}
                disabled={!isPlaying}
                className="btn-secondary !px-3 !py-1.5 !text-xs"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
              <button
                type="button"
                onClick={handleRestartConduction}
                className="btn-secondary !px-3 !py-1.5 !text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
            </div>
          }
        />

        <div className="space-y-5">
          <SyncedECGTrace
            simClockRef={simClockRef}
            activeStageIndex={activeStageIndex}
            onSelectStage={(idx) => jumpToStage(idx)}
          />

          <div
            className="rounded-xl border p-4 text-sm"
            style={{
              borderColor: `${activeStage.color}55`,
              backgroundColor: `${activeStage.color}12`,
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-bold text-slate-950"
                style={{ backgroundColor: activeStage.color }}
              >
                {activeStage.ecgComponent}
              </span>
              <span className="font-display font-bold text-slate-900 dark:text-white">
                {activeStage.electricalActivity}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {activeStage.description}
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="px-4 py-2.5">ECG Component</th>
                  <th className="px-4 py-2.5">Electrical Activity</th>
                  <th className="px-4 py-2.5">3D Conduction Focus</th>
                </tr>
              </thead>
              <tbody>
                {CONDUCTION_STAGES.map((stage, idx) => {
                  const isCurrent = idx === activeStageIndex
                  return (
                    <tr
                      key={stage.id}
                      onClick={() => jumpToStage(idx)}
                      className={`cursor-pointer border-b border-slate-100 transition-colors last:border-0 dark:border-slate-800 ${
                        isCurrent
                          ? 'bg-primary-50/70 dark:bg-primary-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: stage.color }}
                          />
                          {stage.ecgComponent}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                        {stage.electricalActivity}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        {stage.conductionIds.map((cid) => HEART_STRUCTURES[cid]?.name).join(' · ')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  )
}

export default HeartExplorer
