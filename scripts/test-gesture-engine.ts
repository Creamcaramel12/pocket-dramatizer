import { GestureEngine, type CueId, type Detection, type Sensitivity } from '../src/gestureEngine';

/**
 * Simple test bench for the motion engine.
 * Run with: npm test
 */

type Pulse = {
  axis: 'x' | 'y' | 'z';
  amp: number;
  start: number;
  dur: number;
};

type Scenario = {
  pulses?: Pulse[];
  freefall?: { start: number; dur: number };
  duration?: number;
};

const STEP_MS = 15;
const PEAK_TIME = 500;

/** Build raw accelerometer samples: 1 g rest on Z plus half-sine pulses. */
function simulate(scenario: Scenario): Detection[] {
  const engine = new GestureEngine();
  const duration = scenario.duration ?? 3200;
  const detections: Detection[] = [];

  for (let t = 0; t <= duration; t += STEP_MS) {
    const raw = { x: 0, y: 0, z: 1 };

    // Free fall: the phone is almost weightless.
    if (scenario.freefall && t >= scenario.freefall.start && t < scenario.freefall.start + scenario.freefall.dur) {
      raw.x = 0.05;
      raw.y = 0.05;
      raw.z = 0.08;
    } else {
      for (const pulse of scenario.pulses ?? []) {
        if (t >= pulse.start && t <= pulse.start + pulse.dur) {
          const progress = (t - pulse.start) / pulse.dur;
          raw[pulse.axis] += pulse.amp * Math.sin(Math.PI * progress);
        }
      }
    }

    detections.push(...engine.addSample({ x: raw.x, y: raw.y, z: raw.z, t }));
  }

  return detections;
}

function pulse(axis: Pulse['axis'], amp: number, start = PEAK_TIME, dur = 70): Pulse {
  return { axis, amp, start, dur };
}

let failures = 0;

function check(name: string, actual: CueId[], expected: CueId[]): void {
  const pass = actual.length === expected.length && actual.every((cue, index) => cue === expected[index]);
  if (pass) {
    console.log(`PASS  ${name}: ${actual.join(', ') || '(none)'}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}: expected [${expected.join(', ')}], got [${actual.join(', ')}]`);
    process.exitCode = 1;
  }
}

function run(name: string, scenario: Scenario, expected: CueId[], sensitivity: Sensitivity = 'medium'): void {
  const engine = new GestureEngine();
  const duration = scenario.duration ?? 3200;
  const detected: CueId[] = [];

  engine.setSensitivity(sensitivity);
  for (let t = 0; t <= duration; t += STEP_MS) {
    const raw = { x: 0, y: 0, z: 1 };
    if (scenario.freefall && t >= scenario.freefall.start && t < scenario.freefall.start + scenario.freefall.dur) {
      raw.x = 0.05;
      raw.y = 0.05;
      raw.z = 0.08;
    } else {
      for (const p of scenario.pulses ?? []) {
        if (t >= p.start && t <= p.start + p.dur) {
          const progress = (t - p.start) / p.dur;
          raw[p.axis] += p.amp * Math.sin(Math.PI * progress);
        }
      }
    }
    for (const detection of engine.addSample({ x: raw.x, y: raw.y, z: raw.z, t })) {
      detected.push(detection.cue);
    }
  }

  check(name, detected, expected);
}

// Keep the helper above in use for ad-hoc experiments without a device.
void simulate;

run('Phone at rest stays quiet', {}, []);
run('One fast sideways flick -> sword', { pulses: [pulse('x', 2.1)] }, ['sword']);
run('Two opposite sideways flicks -> scratch', { pulses: [pulse('x', 2.2, 500), pulse('x', -2.2, 680)] }, ['scratch']);
run('Three hard shakes -> orchestra', { pulses: [pulse('x', 2.4, 500), pulse('x', -2.4, 700), pulse('x', 2.4, 900)] }, ['orchestra']);
run('Six hard shakes -> explosion', {
  pulses: [500, 650, 800, 950, 1100, 1250].map((start, index) => pulse('x', index % 2 === 0 ? 2.4 : -2.4, start, 60)),
}, ['wild']);
run('Drop and catch -> bass', { freefall: { start: 400, dur: 120 }, pulses: [pulse('z', 2.6, 530, 70)] }, ['bass']);
run('One hard jab -> punch', { pulses: [pulse('z', 2.1)] }, ['punch']);
run('One gentle swing -> whoosh', { pulses: [pulse('x', 0.85, 500, 110)] }, ['whoosh']);
run('Two gentle taps -> glass', { pulses: [pulse('z', 0.85, 500, 60), pulse('z', 0.85, 680, 60)] }, ['glass']);
run('One vertical snap -> door slam', { pulses: [pulse('y', 1.9)] }, ['slam']);
run('One much harder vertical snap -> thunder', { pulses: [pulse('y', 2.8)] }, ['thunder']);
run('Gentle swing at high sensitivity still -> whoosh', { pulses: [pulse('x', 0.85, 500, 110)] }, ['whoosh'], 'high');
run('Medium flick on low sensitivity -> whoosh only', { pulses: [pulse('x', 1.35, 500, 70)] }, ['whoosh'], 'low');
run('Medium flick on medium sensitivity -> whoosh only', { pulses: [pulse('x', 1.35, 500, 70)] }, ['whoosh'], 'medium');
run('Medium flick on high sensitivity -> sword', { pulses: [pulse('x', 1.35, 500, 70)] }, ['sword'], 'high');
run('Rest after a burst does not double trigger', { pulses: [pulse('x', 2.1)], duration: 5000 }, ['sword']);

if (failures > 0) {
  console.log(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log('\nAll gesture tests passed.');
