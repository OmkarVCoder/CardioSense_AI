/**
 * Programmatic ECG waveform synthesizer for the Live ECG Simulator.
 * Generates educational, synthetic P-QRS-ST-T morphologies entirely client-side.
 */

export const ECG_PATTERNS = {
  normal: {
    id: 'normal',
    name: 'Normal Sinus Rhythm',
    shortLabel: 'Normal Sinus',
    badge: 'Regular Rhythm',
    isSimulatedAbnormal: false,
    defaultBpm: 72,
    summary:
      'Regular electrical impulses originating from the sinoatrial (SA) node, producing consistent P-QRS-T cycles at a resting rate of 60–100 BPM.',
    visibleCharacteristics: [
      'Consistent, upright P wave preceding every QRS complex.',
      'Uniform PR interval (~0.12–0.20 s) and narrow QRS complex (~0.08–0.10 s).',
      'Even spacing (regular R-R intervals) with a flat isoelectric ST segment and upright T wave.',
    ],
  },
  bradycardia: {
    id: 'bradycardia',
    name: 'Sinus Bradycardia',
    shortLabel: 'Bradycardia',
    badge: 'Slower Rhythm',
    isSimulatedAbnormal: false,
    defaultBpm: 48,
    summary:
      'A slower sinus rhythm (typically below 60 BPM) where each beat follows normal P-QRS-T conduction but with noticeably wider gaps between consecutive beats.',
    visibleCharacteristics: [
      'Longer flat baseline (TP segment) and extended R-R intervals between beats.',
      'Normal P wave shape before each narrow QRS complex.',
      'Regular beat-to-beat timing at a slower overall cadence.',
    ],
  },
  tachycardia: {
    id: 'tachycardia',
    name: 'Sinus Tachycardia',
    shortLabel: 'Tachycardia',
    badge: 'Faster Rhythm',
    isSimulatedAbnormal: false,
    defaultBpm: 132,
    summary:
      'An accelerated sinus rhythm (typically above 100 BPM) where beats occur much closer together, shortening the resting diastole interval between cycles.',
    visibleCharacteristics: [
      'Shortened R-R intervals with beats appearing tightly spaced on the monitor.',
      'Reduced or nearly absent flat TP baseline between the T wave and next P wave.',
      'Preserved upright P wave and narrow QRS morphology in each cycle.',
    ],
  },
  abnormal: {
    id: 'abnormal',
    name: 'Sample Abnormal Pattern',
    shortLabel: 'Sample Abnormal',
    badge: 'Simulated PVC Example',
    isSimulatedAbnormal: true,
    defaultBpm: 78,
    summary:
      'Simulated educational example featuring periodic premature ventricular contractions (PVCs) — early, wide QRS complexes without a preceding P wave, followed by a brief compensatory pause.',
    visibleCharacteristics: [
      'Periodic early beat (every 4th cycle) arriving sooner than the regular rhythm.',
      'Absent P wave and a noticeably wider, higher-amplitude QRS deflection on the simulated ectopic beat.',
      'Discordant (inverted) T wave on the ectopic beat followed by a short compensatory pause.',
    ],
  },
}

export const PATTERN_ORDER = ['normal', 'bradycardia', 'tachycardia', 'abnormal']

export const SPEED_OPTIONS = [0.5, 1, 1.5, 2]

function gaussian(x, center, width) {
  const z = (x - center) / width
  return Math.exp(-0.5 * z * z)
}

/**
 * Evaluate a single normal sinus P-QRS-T cycle at local phase p in [0, 1).
 * Scales wave widths modestly when RR interval shortens at higher BPMs so waves do not overlap.
 */
function evaluateNormalBeat(elapsedInBeat, rrSeconds) {
  // Clamp effective active systolic window so fast BPM (>140) compresses diastole cleanly
  const scale = Math.min(1, Math.max(0.58, rrSeconds / 0.72))
  const t = elapsedInBeat / scale

  // P wave (~0.10 s)
  const pWave = 0.13 * gaussian(t, 0.11, 0.024)
  // QRS complex (~0.24–0.31 s)
  const qWave = -0.14 * gaussian(t, 0.245, 0.008)
  const rWave = 1.18 * gaussian(t, 0.268, 0.0095)
  const sWave = -0.28 * gaussian(t, 0.292, 0.01)
  // T wave (~0.45 s, slightly asymmetric)
  const tWave =
    0.29 * gaussian(t, 0.46, 0.042) + 0.06 * gaussian(t, 0.43, 0.025)

  return pWave + qWave + rWave + sWave + tWave
}

/**
 * Evaluate a simulated premature ventricular contraction (PVC) cycle for educational illustration.
 */
function evaluateSimulatedPvcBeat(elapsedInBeat, rrSeconds) {
  const scale = Math.min(1, Math.max(0.62, rrSeconds / 0.75))
  const t = elapsedInBeat / scale

  // No P wave; wide bizarre QRS followed by discordant inverted T wave
  const preDip = -0.22 * gaussian(t, 0.14, 0.018)
  const wideR = 1.02 * gaussian(t, 0.195, 0.026)
  const deepS = -0.78 * gaussian(t, 0.255, 0.026)
  const discordantT = -0.38 * gaussian(t, 0.41, 0.055)

  return preDip + wideR + deepS + discordantT
}

/**
 * Compute synthetic ECG amplitude (in mV) at continuous simulation time `timeSec`.
 * Beat boundaries are deterministic so scrolling remains seamless across BPM changes.
 */
export function sampleECGSignal(timeSec, patternId, bpm) {
  const safeBpm = Math.min(180, Math.max(40, bpm || 72))
  const rr = 60 / safeBpm

  if (patternId !== 'abnormal') {
    const pos = ((timeSec % rr) + rr) % rr
    // Slight baseline micro-variation for natural monitor realism
    const wander = 0.012 * Math.sin(timeSec * 1.4)
    return evaluateNormalBeat(pos, rr) + wander
  }

  // 4-beat educational cycle: 2 normal beats, 1 early PVC (0.64 * RR), 1 compensatory beat (1.36 * RR)
  // Total duration of 4 beats = 4 * RR, preserving the exact average BPM.
  const cycleDuration = 4 * rr
  const cyclePos = ((timeSec % cycleDuration) + cycleDuration) % cycleDuration

  const b0 = 0
  const b1 = rr
  const b2 = 2 * rr
  const b3 = 2.64 * rr

  const wander = 0.015 * Math.sin(timeSec * 1.6)

  if (cyclePos < b1) {
    return evaluateNormalBeat(cyclePos - b0, rr) + wander
  }
  if (cyclePos < b2) {
    return evaluateNormalBeat(cyclePos - b1, rr) + wander
  }
  if (cyclePos < b3) {
    return evaluateSimulatedPvcBeat(cyclePos - b2, rr * 0.85) + wander
  }
  return evaluateNormalBeat(cyclePos - b3, rr) + wander
}
