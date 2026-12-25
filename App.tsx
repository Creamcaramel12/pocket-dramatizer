import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Accelerometer } from 'expo-sensors';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Oswald_500Medium,
  Oswald_600SemiBold,
  Oswald_700Bold,
} from '@expo-google-fonts/oswald';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';

import { EFFECTS, EFFECT_BY_ID, type Effect } from './src/effects';
import { GestureEngine, type CueId, type Sensitivity } from './src/gestureEngine';

void SplashScreen.preventAutoHideAsync().catch(() => {});

const COLORS = {
  bg: '#08070B',
  panel: '#110F16',
  card: '#121017',
  cardActive: '#18141C',
  line: '#26212E',
  lineSoft: '#1C1823',
  text: '#F7F2E8',
  textSoft: '#D8D0E0',
  muted: '#9A92A4',
  dim: '#625B6E',
  gold: '#F6C85F',
  goldDeep: '#E7A93B',
  ember: '#FF6B45',
  red: '#FF3B30',
  ink: '#17120A',
};

const DISPLAY_BOLD = 'Oswald_700Bold';
const DISPLAY_SEMI = 'Oswald_600SemiBold';
const DISPLAY_MED = 'Oswald_500Medium';
const BODY = 'Inter_400Regular';
const BODY_MED = 'Inter_500Medium';
const BODY_SEMI = 'Inter_600SemiBold';

const LEVEL_BAR_COUNT = 22;
const LEVEL_BARS = Array.from({ length: LEVEL_BAR_COUNT }, (_, index) => index);

const SENSITIVITY_OPTIONS: { value: Sensitivity; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

const SENSITIVITY_VALUE: Record<Sensitivity, string> = {
  low: 'Big moves only',
  medium: 'Balanced',
  high: 'Light moves',
};

const SENSITIVITY_HINT: Record<Sensitivity, string> = {
  low: 'Only strong moves trigger a cue.',
  medium: 'Balanced. Start here.',
  high: 'Light moves trigger a cue.',
};

const WEB_SENSOR_NOTICE =
  'Motion sensing did not start in this browser. Use the cue sheet below to test each sound, or open the app on an Android phone.';
const NO_SENSOR_NOTICE =
  'This device did not report an accelerometer. You can still tap any cue below.';
const SENSOR_ERROR_NOTICE =
  'The motion sensor could not start. You can still tap any cue below.';

type CueCardProps = {
  effect: Effect;
  active: boolean;
  onPlay: (cue: CueId) => void;
};

const CueCard = memo(function CueCard({ effect, active, onPlay }: CueCardProps) {
  return (
    <Pressable
      testID={`cue-${effect.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Play ${effect.title}. ${effect.instruction}`}
      accessibilityState={{ selected: active }}
      onPress={() => onPlay(effect.id)}
      style={({ pressed }) => [
        styles.cueCard,
        active && { borderColor: effect.color, backgroundColor: COLORS.cardActive },
        pressed && styles.cueCardPressed,
      ]}
    >
      <View style={styles.cueTopRow}>
        <View style={[styles.cueBadge, { borderColor: `${effect.color}66` }]}>
          <Text style={[styles.cueNumber, { color: effect.color }]}>{effect.number}</Text>
        </View>
        <View style={[styles.cueDot, { backgroundColor: effect.color }]} />
      </View>

      <Text style={[styles.cueGesture, { color: effect.color }]}>{effect.gesture}</Text>
      <Text style={styles.cueTitle}>{effect.title}</Text>
      <Text style={styles.cueHint}>{effect.instruction}</Text>

      <View style={styles.cuePlayRow}>
        <View
          style={[
            styles.cueMiniDot,
            { backgroundColor: active ? effect.color : COLORS.dim },
          ]}
        />
        <Text style={[styles.cuePlay, active && { color: effect.color }]}>
          {active ? 'PLAYING NOW' : 'TAP TO PLAY'}
        </Text>
      </View>
    </Pressable>
  );
});

function AppContent() {
  const [fontsLoaded, fontError] = useFonts({
    Oswald_500Medium,
    Oswald_600SemiBold,
    Oswald_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  const [armed, setArmed] = useState(false);
  const [sensitivity, setSensitivity] = useState<Sensitivity>('medium');
  const [activeCue, setActiveCue] = useState<CueId | null>(null);
  const [sensorNotice, setSensorNotice] = useState<string | null>(null);
  const [liveG, setLiveG] = useState(1);

  const engineRef = useRef<GestureEngine | null>(null);
  if (engineRef.current === null) {
    engineRef.current = new GestureEngine();
  }

  const playersRef = useRef<Partial<Record<CueId, AudioPlayer>>>({});
  const pulse = useRef(new Animated.Value(1)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const needsArmCheck = useRef(false);

  // Load the sounds once and set up the audio session.
  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    }).catch(() => {});

    const players: Partial<Record<CueId, AudioPlayer>> = {};
    for (const effect of EFFECTS) {
      try {
        players[effect.id] = createAudioPlayer(effect.source);
      } catch (error) {
        console.warn(`Could not load sound "${effect.id}"`, error);
      }
    }
    playersRef.current = players;

    return () => {
      for (const player of Object.values(players)) {
        try {
          player?.remove();
        } catch {
          // The player may already be released when the app closes.
        }
      }
      playersRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // A slow, continuous rotation makes the reactor feel alive.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 15000,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  useEffect(() => {
    engineRef.current?.setSensitivity(sensitivity);
  }, [sensitivity]);

  const playCue = useCallback(
    (cue: CueId) => {
      setActiveCue(cue);

      // Restart the reactor pulse.
      pulse.stopAnimation();
      pulse.setValue(0);
      Animated.timing(pulse, {
        toValue: 1,
        duration: 760,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();

      // Restart the sound from the beginning. The player pool keeps every
      // effect loaded, so the sound starts immediately.
      const player = playersRef.current[cue];
      if (player) {
        void (async () => {
          try {
            player.pause();
            await player.seekTo(0);
            player.play();
          } catch {
            try {
              player.play();
            } catch {
              // Audio is not available; the visual cue still works.
            }
          }
        })();
      }

      const style =
        cue === 'wild' || cue === 'thunder' || cue === 'orchestra'
          ? Haptics.ImpactFeedbackStyle.Heavy
          : Haptics.ImpactFeedbackStyle.Medium;
      void Haptics.impactAsync(style).catch(() => {});
    },
    [pulse],
  );

  const toggleArmed = useCallback(async () => {
    if (armed) {
      setArmed(false);
      setSensorNotice(null);
      setLiveG(1);
      return;
    }

    setSensorNotice(null);

    // The web build is a soundboard preview. Browser motion sensors need a
    // separate permission flow and are not available on most desktop
    // browsers, so keep the web button clear and useful instead.
    if (Platform.OS === 'web') {
      setSensorNotice(WEB_SENSOR_NOTICE);
      return;
    }

    needsArmCheck.current = true;

    try {
      const available = await Accelerometer.isAvailableAsync();
      if (!available) {
        setSensorNotice(NO_SENSOR_NOTICE);
        return;
      }

      engineRef.current?.reset();
      setLiveG(1);
      setArmed(true);
      void Haptics.selectionAsync().catch(() => {});
    } catch {
      setSensorNotice(SENSOR_ERROR_NOTICE);
    }
  }, [armed]);

  // Listen to the accelerometer only while the sensor is armed.
  useEffect(() => {
    if (!armed || needsArmCheck.current === false) {
      return;
    }

    const engine = engineRef.current;
    if (!engine) {
      return;
    }

    Accelerometer.setUpdateInterval(24);
    let lastMeterUpdate = 0;

    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const now = Date.now();
      const detections = engine.addSample({ x, y, z, t: now });

      if (now - lastMeterUpdate > 100) {
        lastMeterUpdate = now;
        setLiveG(Math.sqrt(x * x + y * y + z * z));
      }

      for (const detection of detections) {
        playCue(detection.cue);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [armed, playCue]);

  // Stop listening when the app leaves the screen, to save battery.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        setArmed(false);
        setLiveG(1);
      }
    });
    return () => subscription.remove();
  }, []);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.loading} />;
  }

  const activeEffect = activeCue ? EFFECT_BY_ID[activeCue] : null;
  const accent = activeEffect ? activeEffect.color : COLORS.gold;

  const stageKicker = activeEffect
    ? armed
      ? 'NOW PLAYING'
      : 'LAST CUE'
    : armed
      ? 'LISTENING FOR MOTION'
      : 'STANDBY';

  const motionLevel = armed ? Math.max(0, Math.min(1, Math.abs(liveG - 1) / 2.2)) : 0;
  const litBars = motionLevel < 0.04 ? 0 : Math.max(1, Math.round(motionLevel * LEVEL_BAR_COUNT));

  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.38],
  });
  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 0.12, 1],
    outputRange: [0, 0.65, 0],
  });
  const coreScale = pulse.interpolate({
    inputRange: [0, 0.18, 1],
    outputRange: [1, 1.06, 1],
  });
  const spinRotation = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="light" />

      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={styles.bgGlowTop} />
        <View style={styles.bgGlowBottom} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.shell}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.eyebrow}>CINEMATIC MOTION SOUNDBOARD</Text>
              <Text style={styles.title} numberOfLines={1}>
                POCKET
              </Text>
              <Text style={[styles.title, styles.titleAccent]} numberOfLines={1}>
                DRAMATIZER
              </Text>
              <Text style={styles.tagline}>Turn everyday moves into movie moments.</Text>
            </View>
            <Image
              source={require('./assets/brand/mark.png')}
              style={styles.brandMark}
              accessibilityIgnoresInvertColors
            />
          </View>

          {/* Stage */}
          <View style={styles.stage}>
            <View style={styles.stageTop}>
              <View style={styles.stageKickerRow}>
                <View
                  style={[
                    styles.liveDot,
                    { backgroundColor: armed ? COLORS.gold : COLORS.dim },
                  ]}
                />
                <Text style={styles.stageKicker}>{stageKicker}</Text>
              </View>
              <Text style={styles.gMeter}>{liveG.toFixed(2)} g</Text>
            </View>

            <View style={styles.reactor}>
              <View style={styles.outerGuide} />
              <Animated.View
                style={[
                  styles.spinRing,
                  {
                    borderTopColor: accent,
                    borderRightColor: accent,
                    opacity: armed || activeEffect ? 0.85 : 0.3,
                    transform: [{ rotate: spinRotation }],
                  },
                ]}
              />
              <View style={[styles.innerRing, { borderColor: `${accent}55` }]} />
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pulseRing,
                  {
                    borderColor: accent,
                    opacity: pulseOpacity,
                    transform: [{ scale: pulseScale }],
                  },
                ]}
              />

              <Animated.View
                style={[
                  styles.core,
                  {
                    borderColor: `${accent}AA`,
                    shadowColor: accent,
                    transform: [{ scale: coreScale }],
                  },
                ]}
              >
                {activeEffect ? (
                  <>
                    <Text style={[styles.coreCue, { color: accent }]}>
                      CUE {activeEffect.number}
                    </Text>
                    <Text
                      style={styles.coreTitle}
                      numberOfLines={2}
                      adjustsFontSizeToFit
                      minimumFontScale={0.72}
                    >
                      {activeEffect.title.toUpperCase()}
                    </Text>
                    <View style={[styles.coreRule, { backgroundColor: accent }]} />
                    <Text style={[styles.coreGesture, { color: accent }]}>
                      {activeEffect.gesture}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text
                      style={[
                        styles.coreCue,
                        { color: armed ? COLORS.gold : COLORS.muted },
                      ]}
                    >
                      {armed ? 'SENSOR LIVE' : 'STANDBY'}
                    </Text>
                    <Text style={styles.coreTitleIdle}>
                      {armed ? 'MAKE\nA SCENE' : 'YOUR PHONE.\nTHE SCORE.'}
                    </Text>
                    <Text style={styles.coreHint}>
                      {armed ? 'Flick, shake, punch or drop it.' : 'Arm the sensor to begin.'}
                    </Text>
                  </>
                )}
              </Animated.View>
            </View>

            <View style={styles.levelRow}>
              <View style={styles.levelBars}>
                {LEVEL_BARS.map((index) => (
                  <View
                    key={index}
                    style={[
                      styles.levelBar,
                      {
                        height: 4 + (index % 4) * 2,
                        backgroundColor: index < litBars ? accent : COLORS.line,
                      },
                    ]}
                  />
                ))}
              </View>
              <Text style={styles.levelLabel}>{armed ? 'MOTION' : 'SENSOR OFF'}</Text>
            </View>
          </View>

          {/* Controls */}
          <View style={styles.controls}>
            <Pressable
              testID="arm-button"
              accessibilityRole="button"
              accessibilityLabel={armed ? 'Pause motion sensor' : 'Arm motion sensor'}
              accessibilityState={{ selected: armed }}
              onPress={() => {
                void toggleArmed();
              }}
              style={({ pressed }) => [
                styles.armButton,
                armed ? styles.armButtonOn : styles.armButtonOff,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[styles.armIcon, armed ? styles.armIconOn : styles.armIconOff]}
              >
                {armed ? <View style={styles.stopSquare} /> : <View style={styles.playTriangle} />}
              </View>
              <View style={styles.armTextWrap}>
                <Text style={[styles.armTitle, armed && styles.armTitleOn]}>
                  {armed ? 'SENSOR ON' : 'ARM SENSOR'}
                </Text>
                <Text style={[styles.armSub, armed && styles.armSubOn]}>
                  {armed
                    ? 'Tap to pause motion detection'
                    : 'Start listening to your moves'}
                </Text>
              </View>
              <View
                style={[
                  styles.armLed,
                  { backgroundColor: armed ? COLORS.gold : 'rgba(23,18,10,0.22)' },
                ]}
              />
            </Pressable>

            {sensorNotice ? (
              <View style={styles.notice} testID="sensor-notice">
                <Text style={styles.noticeMark}>!</Text>
                <Text style={styles.noticeText}>{sensorNotice}</Text>
              </View>
            ) : null}

            <View style={styles.controlRow}>
              <Text style={styles.controlLabel}>SENSITIVITY</Text>
              <Text style={styles.controlValue}>{SENSITIVITY_VALUE[sensitivity]}</Text>
            </View>

            <View style={styles.segment}>
              {SENSITIVITY_OPTIONS.map((option) => {
                const selected = sensitivity === option.value;
                return (
                  <Pressable
                    key={option.value}
                    testID={`sensitivity-${option.value}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label} sensitivity`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setSensitivity(option.value);
                      void Haptics.selectionAsync().catch(() => {});
                    }}
                    style={[styles.segmentItem, selected && styles.segmentItemActive]}
                  >
                    <Text
                      style={[styles.segmentText, selected && styles.segmentTextActive]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.sensHint}>{SENSITIVITY_HINT[sensitivity]}</Text>
          </View>

          {/* Cue sheet */}
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionEyebrow}>THE CUE SHEET</Text>
              <Text style={styles.sectionTitle}>Tap any cue to test it.</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>10 SOUNDS</Text>
            </View>
          </View>

          <View style={styles.cueGrid}>
            {EFFECTS.map((effect) => (
              <CueCard
                key={effect.id}
                effect={effect}
                active={activeCue === effect.id}
                onPlay={playCue}
              />
            ))}
          </View>

          <View style={styles.howTo}>
            <Text style={styles.howToTitle}>HOW TO PLAY</Text>
            <Text style={styles.howToText}>
              Tap ARM SENSOR, hold the phone firmly, then move it like the cue card says.
              Start on Medium sensitivity. Every sound also plays when you tap its card.
            </Text>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerRule} />
            <Text style={styles.footerText}>10 cinematic sounds. All play offline.</Text>
            <Text style={styles.footerSmall}>
              No account. No ads. No tracking. · Version 1.0.0
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  loading: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  bgGlowTop: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(255, 59, 48, 0.09)',
    top: -170,
    right: -130,
  },
  bgGlowBottom: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(246, 200, 95, 0.045)',
    bottom: -160,
    left: -140,
  },
  shell: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerText: {
    flex: 1,
    marginRight: 14,
  },
  eyebrow: {
    fontFamily: BODY_SEMI,
    fontSize: 10,
    letterSpacing: 1.7,
    color: COLORS.gold,
    marginBottom: 4,
  },
  title: {
    fontFamily: DISPLAY_BOLD,
    fontSize: 37,
    lineHeight: 38,
    letterSpacing: 0.6,
    color: COLORS.text,
  },
  titleAccent: {
    color: COLORS.ember,
  },
  tagline: {
    fontFamily: BODY,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.muted,
    marginTop: 3,
  },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#3A2B2C',
    backgroundColor: COLORS.panel,
  },

  // Stage
  stage: {
    backgroundColor: COLORS.panel,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  stageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stageKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  stageKicker: {
    fontFamily: BODY_SEMI,
    fontSize: 10,
    letterSpacing: 1.6,
    color: '#C7BFD1',
  },
  gMeter: {
    fontFamily: DISPLAY_MED,
    fontSize: 12,
    letterSpacing: 0.7,
    color: COLORS.dim,
  },
  reactor: {
    height: 284,
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGuide: {
    position: 'absolute',
    width: 262,
    height: 262,
    borderRadius: 131,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.065)',
  },
  spinRing: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  innerRing: {
    position: 'absolute',
    width: 198,
    height: 198,
    borderRadius: 99,
    borderWidth: 1,
  },
  pulseRing: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 2,
  },
  core: {
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: '#0C0A10',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  coreCue: {
    fontFamily: BODY_SEMI,
    fontSize: 10,
    letterSpacing: 1.7,
    marginBottom: 5,
  },
  coreTitle: {
    fontFamily: DISPLAY_BOLD,
    fontSize: 25,
    lineHeight: 26,
    letterSpacing: 0.3,
    color: COLORS.text,
    textAlign: 'center',
  },
  coreRule: {
    width: 26,
    height: 2,
    borderRadius: 1,
    marginVertical: 8,
  },
  coreGesture: {
    fontFamily: DISPLAY_SEMI,
    fontSize: 10.5,
    letterSpacing: 1.3,
    textAlign: 'center',
  },
  coreTitleIdle: {
    fontFamily: DISPLAY_BOLD,
    fontSize: 23,
    lineHeight: 25,
    letterSpacing: 0.3,
    color: COLORS.text,
    textAlign: 'center',
  },
  coreHint: {
    fontFamily: BODY,
    fontSize: 9.5,
    lineHeight: 13,
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: 7,
    paddingHorizontal: 4,
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  levelBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 14,
    gap: 3,
    marginRight: 10,
  },
  levelBar: {
    width: 4,
    borderRadius: 2,
  },
  levelLabel: {
    fontFamily: BODY_SEMI,
    fontSize: 9,
    letterSpacing: 1.3,
    color: COLORS.dim,
  },

  // Controls
  controls: {
    marginTop: 14,
    gap: 9,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.995 }],
  },
  armButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 72,
  },
  armButtonOff: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.gold,
  },
  armButtonOn: {
    backgroundColor: '#15121B',
    borderColor: COLORS.gold,
  },
  armIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  armIconOff: {
    backgroundColor: 'rgba(23,18,10,0.13)',
  },
  armIconOn: {
    backgroundColor: 'rgba(246,200,95,0.14)',
  },
  playTriangle: {
    width: 0,
    height: 0,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderLeftWidth: 11,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: COLORS.ink,
    marginLeft: 3,
  },
  stopSquare: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: COLORS.gold,
  },
  armTextWrap: {
    flex: 1,
    marginLeft: 11,
    marginRight: 8,
  },
  armTitle: {
    fontFamily: DISPLAY_BOLD,
    fontSize: 22,
    lineHeight: 25,
    letterSpacing: 1,
    color: COLORS.ink,
  },
  armTitleOn: {
    color: COLORS.gold,
  },
  armSub: {
    fontFamily: BODY_MED,
    fontSize: 11.5,
    lineHeight: 16,
    color: 'rgba(23,18,10,0.72)',
  },
  armSubOn: {
    color: COLORS.muted,
  },
  armLed: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#19151F',
    borderWidth: 1,
    borderColor: '#352C40',
    borderRadius: 14,
    padding: 12,
  },
  noticeMark: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.gold,
    color: COLORS.ink,
    fontFamily: DISPLAY_BOLD,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    overflow: 'hidden',
    marginRight: 9,
    marginTop: 1,
  },
  noticeText: {
    flex: 1,
    fontFamily: BODY,
    fontSize: 12,
    lineHeight: 17.5,
    color: COLORS.textSoft,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  controlLabel: {
    fontFamily: BODY_SEMI,
    fontSize: 10,
    letterSpacing: 1.6,
    color: COLORS.muted,
  },
  controlValue: {
    fontFamily: BODY_MED,
    fontSize: 11.5,
    color: COLORS.gold,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
  },
  segmentItemActive: {
    backgroundColor: COLORS.gold,
  },
  segmentText: {
    fontFamily: DISPLAY_SEMI,
    fontSize: 14,
    letterSpacing: 0.8,
    color: '#A8A0B2',
  },
  segmentTextActive: {
    color: COLORS.ink,
  },
  sensHint: {
    fontFamily: BODY,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#8A8294',
    marginTop: -2,
  },

  // Cue sheet
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 12,
  },
  sectionEyebrow: {
    fontFamily: BODY_SEMI,
    fontSize: 10,
    letterSpacing: 1.7,
    color: COLORS.gold,
    marginBottom: 2,
  },
  sectionTitle: {
    fontFamily: DISPLAY_SEMI,
    fontSize: 23,
    lineHeight: 28,
    color: COLORS.text,
  },
  countPill: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 3,
  },
  countPillText: {
    fontFamily: BODY_SEMI,
    fontSize: 9,
    letterSpacing: 1.2,
    color: COLORS.muted,
  },
  cueGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  cueCard: {
    width: '48.4%',
    minHeight: 176,
    marginBottom: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
  },
  cueCardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },
  cueTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cueBadge: {
    borderWidth: 1,
    borderRadius: 8,
    minWidth: 32,
    paddingHorizontal: 6,
    paddingVertical: 1,
    alignItems: 'center',
  },
  cueNumber: {
    fontFamily: DISPLAY_SEMI,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  cueDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  cueGesture: {
    fontFamily: DISPLAY_SEMI,
    fontSize: 11,
    letterSpacing: 1.25,
    marginBottom: 3,
  },
  cueTitle: {
    fontFamily: DISPLAY_SEMI,
    fontSize: 18,
    lineHeight: 22,
    color: COLORS.text,
    marginBottom: 5,
  },
  cueHint: {
    flexGrow: 1,
    fontFamily: BODY,
    fontSize: 11,
    lineHeight: 15.5,
    color: COLORS.muted,
    marginBottom: 8,
  },
  cuePlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cueMiniDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginRight: 5,
  },
  cuePlay: {
    fontFamily: BODY_SEMI,
    fontSize: 9,
    letterSpacing: 1.15,
    color: '#6F687A',
  },

  howTo: {
    marginTop: 8,
    backgroundColor: COLORS.panel,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.lineSoft,
    padding: 14,
  },
  howToTitle: {
    fontFamily: BODY_SEMI,
    fontSize: 10,
    letterSpacing: 1.6,
    color: COLORS.gold,
    marginBottom: 5,
  },
  howToText: {
    fontFamily: BODY,
    fontSize: 12,
    lineHeight: 18.5,
    color: COLORS.muted,
  },
  footer: {
    alignItems: 'center',
    marginTop: 22,
  },
  footerRule: {
    width: 36,
    height: 2,
    borderRadius: 1,
    backgroundColor: COLORS.gold,
    marginBottom: 12,
  },
  footerText: {
    fontFamily: BODY_MED,
    fontSize: 11.5,
    color: COLORS.muted,
    textAlign: 'center',
  },
  footerSmall: {
    fontFamily: BODY,
    fontSize: 10,
    lineHeight: 15,
    color: COLORS.dim,
    textAlign: 'center',
    marginTop: 4,
  },
});
