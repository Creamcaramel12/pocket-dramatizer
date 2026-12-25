import type { AudioSource } from 'expo-audio';

import type { CueId } from './gestureEngine';

export type Effect = {
  id: CueId;
  number: string;
  /** The gesture name shown on the cue card. */
  gesture: string;
  /** The sound effect name. */
  title: string;
  /** One short line that tells the player how to move the phone. */
  instruction: string;
  /** Accent color for the reactor when this cue fires. */
  color: string;
  source: AudioSource;
};

/**
 * Every cue is bundled in the app, so all sounds work offline.
 * Order here is the order of the cue sheet.
 */
export const EFFECTS: Effect[] = [
  {
    id: 'sword',
    number: '01',
    gesture: 'SLASH',
    title: 'Sword Unsheathe',
    instruction: 'Hold it upright. Flick it sideways, fast.',
    color: '#F6C85F',
    source: require('../assets/sounds/sword_unsheathe.mp3'),
  },
  {
    id: 'scratch',
    number: '02',
    gesture: 'WHIP BACK',
    title: 'Record Scratch',
    instruction: 'Flick one way, then whip it right back.',
    color: '#FF5A4F',
    source: require('../assets/sounds/record_scratch.mp3'),
  },
  {
    id: 'orchestra',
    number: '03',
    gesture: 'BIG SHAKE',
    title: 'Orchestral Hit',
    instruction: 'Shake it hard 3 to 5 times in a row.',
    color: '#FFB547',
    source: require('../assets/sounds/orchestral_hit.mp3'),
  },
  {
    id: 'bass',
    number: '04',
    gesture: 'DROP & CATCH',
    title: 'Bass Boom',
    instruction: 'Let it drop a little and catch it in your palm.',
    color: '#9B8CFF',
    source: require('../assets/sounds/bass_boom.mp3'),
  },
  {
    id: 'punch',
    number: '05',
    gesture: 'JAB',
    title: 'Punch Impact',
    instruction: 'Hold it flat. Punch straight forward.',
    color: '#FF7A45',
    source: require('../assets/sounds/punch_impact.mp3'),
  },
  {
    id: 'whoosh',
    number: '06',
    gesture: 'SWIPE',
    title: 'Whoosh',
    instruction: 'Swing it once, gently.',
    color: '#58C8FF',
    source: require('../assets/sounds/whoosh_fast.mp3'),
  },
  {
    id: 'glass',
    number: '07',
    gesture: 'TAP-TAP',
    title: 'Glass Shatter',
    instruction: 'Tap the phone twice on your palm.',
    color: '#9FE8FF',
    source: require('../assets/sounds/glass_shatter.mp3'),
  },
  {
    id: 'slam',
    number: '08',
    gesture: 'SLAM',
    title: 'Door Slam',
    instruction: 'Hold it upright. Snap it down once.',
    color: '#D9A066',
    source: require('../assets/sounds/door_slam.mp3'),
  },
  {
    id: 'thunder',
    number: '09',
    gesture: 'POWER SLAM',
    title: 'Thunderclap',
    instruction: 'Hold it upright. Slam it down much harder.',
    color: '#A7B4FF',
    source: require('../assets/sounds/thunderclap.mp3'),
  },
  {
    id: 'wild',
    number: '10',
    gesture: 'GO WILD',
    title: 'Explosion',
    instruction: 'Shake it hard six times or more.',
    color: '#FF4D2E',
    source: require('../assets/sounds/explosion.mp3'),
  },
];

export const EFFECT_BY_ID = EFFECTS.reduce(
  (map, effect) => {
    map[effect.id] = effect;
    return map;
  },
  {} as Record<CueId, Effect>,
);
