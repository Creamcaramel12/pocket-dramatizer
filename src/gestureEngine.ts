/**
 * Pocket Dramatizer motion engine.
 *
 * The accelerometer reports acceleration in g, including gravity. We keep a
 * slow low-pass estimate of gravity and look at the remaining "dynamic"
 * acceleration. Short bursts of dynamic acceleration are grouped into a
 * gesture:
 *
 *   1 strong pulse, sideways   -> sword (slash)
 *   2 opposite sideways pulses -> scratch (whip back)
 *   3 to 5 strong pulses       -> orchestra (big shake)
 *   6 or more strong pulses    -> wild (explosion)
 *   1 strong pulse, forward    -> punch (jab)
 *   1 strong pulse, up/down    -> slam (door) or thunder (power slam)
 *   free fall, then a catch    -> bass (drop and catch)
 *   1 gentle pulse             -> whoosh (swipe)
 *   2 gentle pulses            -> glass (tap-tap)
 *
 * The engine is pure TypeScript, so the gesture logic can be tested without
 * a device. See scripts/test-gesture-engine.ts.
 */

export type CueId =
  | 'sword'
  | 'scratch'
  | 'orchestra'
  | 'bass'
  | 'punch'
  | 'whoosh'
  | 'glass'
  | 'slam'
  | 'thunder'
  | 'wild';

export type Sensitivity = 'low' | 'medium' | 'high';

export type MotionSample = {
  x: number;
  y: number;
  z: number;
  /** Time in milliseconds. */
  t: number;
};

export type Detection = {
  cue: CueId;
  /** Peak dynamic acceleration in g. Useful for tuning and tests. */
  strength: number;
};

type Vector = { x: number; y: number; z: number };

type StrongPeak = {
  t: number;
  vec: Vector;
  mag: number;
};

type SoftPeak = {
  t: number;
  mag: number;
};

const BASE_STRONG_THRESHOLD = 1.35;
const SOFT_THRESHOLD = 0.52;
const SENSITIVITY_FACTOR: Record<Sensitivity, number> = {
  low: 1.35,
  medium: 1,
  high: 0.78,
};

/** A new strong pulse within this window continues the same burst. */
const STRONG_BURST_GAP_MS = 300;
/** After the last gentle pulse, wait this long before naming the cue. */
const SOFT_QUIET_MS = 240;
/** Re-arm a gentle pulse only after it falls this far below the threshold. */
const HYSTERESIS = 0.65;
/** Two gentle pulses closer than the refractory time count as one. */
const SOFT_REFRACTORY_MS = 110;
/** Strong pulses closer than this are part of the same physical knock. */
const STRONG_REFRACTORY_MS = 90;

/** Free fall is detected below this raw acceleration (1 g is rest). */
const FREEFALL_THRESHOLD = 0.5;
const FREEFALL_MIN_MS = 90;
const LANDING_WINDOW_MS = 850;
/** The phone has to leave free fall above this raw acceleration. */
const FREEFALL_EXIT_THRESHOLD = 0.75;

/** A vertical pulse this many times above the strong threshold is a power slam. */
const POWER_SLAM_FACTOR = 1.55;

/** Samples ignored after arming or after a long gap, to settle gravity. */
const WARMUP_SAMPLES = 8;

function length(v: Vector): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

function dot(a: Vector, b: Vector): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export class GestureEngine {
  private sensitivity: Sensitivity = 'medium';

  private gravity: Vector | null = null;
  private lastT: number | null = null;
  private warmup = 0;

  private strongPeaks: StrongPeak[] = [];
  private strongArmed = true;
  private strongGateUntil = -Infinity;

  private softPeaks: SoftPeak[] = [];
  private softArmed = true;
  private softGateUntil = -Infinity;

  private freefallStart: number | null = null;
  private inFreefall = false;
  private landingAt: number | null = null;

  private cooldownUntil = -Infinity;

  setSensitivity(sensitivity: Sensitivity): void {
    this.sensitivity = sensitivity;
  }

  getSensitivity(): Sensitivity {
    return this.sensitivity;
  }

  /** Clear all motion history. Call this when the sensor is armed. */
  reset(): void {
    this.gravity = null;
    this.lastT = null;
    this.warmup = 0;
    this.strongPeaks = [];
    this.strongArmed = true;
    this.strongGateUntil = -Infinity;
    this.softPeaks = [];
    this.softArmed = true;
    this.softGateUntil = -Infinity;
    this.freefallStart = null;
    this.inFreefall = false;
    this.landingAt = null;
    this.cooldownUntil = -Infinity;
  }

  strongThreshold(): number {
    return BASE_STRONG_THRESHOLD * SENSITIVITY_FACTOR[this.sensitivity];
  }

  /**
   * Add one accelerometer sample. Returns zero, one, or more cues that just
   * completed. Usually the array is empty.
   */
  addSample(sample: MotionSample): Detection[] {
    const t = sample.t;
    if (!Number.isFinite(t) || !Number.isFinite(sample.x) || !Number.isFinite(sample.y) || !Number.isFinite(sample.z)) {
      return [];
    }

    // A long pause means the phone was put down or the app was in the
    // background. Start clean so old motion cannot combine with new motion.
    if (this.lastT === null || t - this.lastT > 350 || t < this.lastT) {
      this.reset();
    }
    this.lastT = t;

    const raw: Vector = { x: sample.x, y: sample.y, z: sample.z };
    const rawMag = length(raw);

    if (this.gravity === null) {
      this.gravity = { ...raw };
      return [];
    }

    // Dynamic acceleration = what the phone is doing, minus gravity.
    const dyn: Vector = {
      x: raw.x - this.gravity.x,
      y: raw.y - this.gravity.y,
      z: raw.z - this.gravity.z,
    };
    const dynMag = length(dyn);

    // Track gravity slowly. The time constant is roughly 0.3 seconds.
    const alpha = 0.06;
    this.gravity.x += (raw.x - this.gravity.x) * alpha;
    this.gravity.y += (raw.y - this.gravity.y) * alpha;
    this.gravity.z += (raw.z - this.gravity.z) * alpha;

    if (!Number.isFinite(dynMag)) {
      return [];
    }

    if (this.warmup < WARMUP_SAMPLES) {
      // Let gravity settle before listening. Use a faster average here so a
      // phone that is already moving at arm time does not look like a spike.
      this.gravity.x += (raw.x - this.gravity.x) * 0.2;
      this.gravity.y += (raw.y - this.gravity.y) * 0.2;
      this.gravity.z += (raw.z - this.gravity.z) * 0.2;
      this.warmup += 1;
      return [];
    }

    const strong = this.strongThreshold();
    const soft = SOFT_THRESHOLD;

    // Hysteresis: after a peak, the signal has to drop well below the
    // threshold before a new peak can be counted. This stops one long motion
    // from being counted several times.
    if (dynMag < strong * HYSTERESIS) {
      this.strongArmed = true;
    }
    if (dynMag < soft * HYSTERESIS) {
      this.softArmed = true;
    }
    const strongRising = dynMag >= strong && this.strongArmed;
    const softRising = dynMag >= soft && this.softArmed;

    if (t < this.cooldownUntil) {
      // One cue at a time. Still consume rising edges so a held shake does not
      // retrigger the instant cooldown ends.
      if (strongRising) this.strongArmed = false;
      if (softRising) this.softArmed = false;
      this.clearTransient();
      return [];
    }

    if (this.landingAt !== null && t - this.landingAt > LANDING_WINDOW_MS + 100) {
      this.landingAt = null;
    }

    const out: Detection[] = [];

    // 1. Finish a strong burst when no new strong pulse arrived for a moment.
    if (this.strongPeaks.length > 0 && t - this.strongPeaks[this.strongPeaks.length - 1].t >= STRONG_BURST_GAP_MS) {
      const detection = this.classifyStrongBurst();
      if (detection) {
        this.beginCooldown(t, detection.cue);
        return [detection];
      }
    }

    // 2. Track free fall and the landing that follows it.
    if (rawMag < FREEFALL_THRESHOLD) {
      if (this.freefallStart === null) {
        this.freefallStart = t;
      } else if (t - this.freefallStart >= FREEFALL_MIN_MS) {
        this.inFreefall = true;
      }
    } else {
      if (this.inFreefall) {
        this.landingAt = t;
        this.inFreefall = false;
        this.freefallStart = null;
      } else if (rawMag > FREEFALL_EXIT_THRESHOLD) {
        this.freefallStart = null;
      }
    }

    // 3. Count a new strong pulse.
    if (strongRising && t >= this.strongGateUntil) {
      this.strongArmed = false;
      this.softArmed = false;
      this.softPeaks = [];
      this.softGateUntil = t + 280;
      this.strongGateUntil = t + STRONG_REFRACTORY_MS;

      const vec: Vector = {
        x: dyn.x / dynMag,
        y: dyn.y / dynMag,
        z: dyn.z / dynMag,
      };
      this.strongPeaks.push({ t, vec, mag: dynMag });
      if (this.strongPeaks.length > 12) {
        this.strongPeaks.shift();
      }
      return out;
    }

    // 4. Count a new gentle pulse. This runs before the quiet check below, so
    // a second tap that starts just as the quiet timer expires is still
    // counted as a tap-tap instead of ending the group as a single swipe.
    if (softRising && this.strongPeaks.length === 0 && t >= this.softGateUntil) {
      this.softArmed = false;
      this.softPeaks.push({ t, mag: dynMag });
      if (this.softPeaks.length > 5) {
        this.softPeaks.shift();
      }
      this.softGateUntil = t + SOFT_REFRACTORY_MS;
    }

    // 5. Finish a gentle group after the movement has gone quiet.
    if (
      this.strongPeaks.length === 0 &&
      this.softPeaks.length > 0 &&
      t - this.softPeaks[this.softPeaks.length - 1].t >= SOFT_QUIET_MS &&
      t >= this.softGateUntil
    ) {
      const count = this.softPeaks.length;
      const strength = this.softPeaks.reduce((max, peak) => Math.max(max, peak.mag), 0);
      const cue: CueId = count >= 2 ? 'glass' : 'whoosh';
      this.beginCooldown(t, cue);
      return [{ cue, strength }];
    }

    return out;
  }

  private classifyStrongBurst(): Detection | null {
    const peaks = this.strongPeaks;
    this.strongPeaks = [];
    if (peaks.length === 0) {
      return null;
    }

    const strength = peaks.reduce((max, peak) => Math.max(max, peak.mag), 0);
    const first = peaks[0];

    // A catch after free fall is always the bass drop.
    if (this.landingAt !== null && first.t >= this.landingAt - 40 && first.t - this.landingAt <= LANDING_WINDOW_MS) {
      this.landingAt = null;
      return { cue: 'bass', strength };
    }
    this.landingAt = null;

    if (peaks.length >= 6) {
      return { cue: 'wild', strength };
    }
    if (peaks.length >= 3) {
      return { cue: 'orchestra', strength };
    }

    if (peaks.length === 2) {
      const a = peaks[0];
      const b = peaks[1];
      const aSideways = Math.abs(a.vec.x) >= 0.55;
      const bSideways = Math.abs(b.vec.x) >= 0.55;
      // A whip back is two strong sideways pulses in opposite directions.
      if (aSideways && bSideways && dot(a.vec, b.vec) < -0.1) {
        return { cue: 'scratch', strength };
      }
    }

    // One pulse, or two pulses that do not form a whip back: use the
    // strongest pulse and its dominant direction.
    const strongest = peaks.reduce((best, peak) => (peak.mag > best.mag ? peak : best), peaks[0]);
    return { cue: this.classifySinglePulse(strongest), strength };
  }

  private classifySinglePulse(peak: StrongPeak): CueId {
    const ax = Math.abs(peak.vec.x);
    const ay = Math.abs(peak.vec.y);
    const az = Math.abs(peak.vec.z);

    // X axis: left and right across the phone -> a sideways slash.
    if (ax >= ay && ax >= az) {
      return 'sword';
    }

    // Y axis: up and down along the phone -> a vertical snap.
    if (ay >= az) {
      return peak.mag >= this.strongThreshold() * POWER_SLAM_FACTOR ? 'thunder' : 'slam';
    }

    // Z axis: in and out of the screen -> a straight punch.
    return 'punch';
  }

  private beginCooldown(t: number, cue: CueId): void {
    const durations: Record<CueId, number> = {
      whoosh: 420,
      glass: 520,
      sword: 650,
      scratch: 650,
      punch: 650,
      slam: 650,
      thunder: 700,
      bass: 700,
      orchestra: 800,
      wild: 900,
    };
    this.cooldownUntil = t + durations[cue];
    this.clearTransient();
  }

  private clearTransient(): void {
    this.strongPeaks = [];
    this.softPeaks = [];
    this.freefallStart = null;
    this.inFreefall = false;
    this.landingAt = null;
  }
}
