import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { CategoryId } from '../types';

export type SfxName =
  | 'tap'
  | 'tab_switch'
  | 'card_flip'
  | 'card_next'
  | 'category_select'
  | 'save_sparkle'
  | 'correct'
  | 'wrong'
  | 'level_up';

export interface SoundPrefs {
  sfxEnabled: boolean;
  ambientEnabled: boolean;
}

const PREFS_KEY = '@kesif_sound_prefs_v1';
const AMBIENT_NORMAL_VOLUME = 0.22;
const AMBIENT_DUCKED_VOLUME = 0.04;
const SFX_DEFAULT_VOLUME = 0.62;

const SFX_SOURCES: Record<SfxName, AudioSource> = {
  tap: require('../../assets/sounds/sfx/tap.m4a'),
  tab_switch: require('../../assets/sounds/sfx/tab_switch.m4a'),
  card_flip: require('../../assets/sounds/sfx/card_flip.m4a'),
  card_next: require('../../assets/sounds/sfx/card_next.m4a'),
  category_select: require('../../assets/sounds/sfx/category_select.m4a'),
  save_sparkle: require('../../assets/sounds/sfx/save_sparkle.m4a'),
  correct: require('../../assets/sounds/sfx/correct.m4a'),
  wrong: require('../../assets/sounds/sfx/wrong.m4a'),
  level_up: require('../../assets/sounds/sfx/level_up.m4a'),
};

const AMBIENT_SOURCES: Record<CategoryId, AudioSource> = {
  hayvanlar: require('../../assets/sounds/ambient/hayvanlar.m4a'),
  doga: require('../../assets/sounds/ambient/doga.m4a'),
  uzay: require('../../assets/sounds/ambient/uzay.m4a'),
  archaeology: require('../../assets/sounds/ambient/archaeology.m4a'),
  legenderis: require('../../assets/sounds/ambient/legenderis.m4a'),
  bilim_teknoloji: require('../../assets/sounds/ambient/bilim_teknoloji.m4a'),
  vucudumuz: require('../../assets/sounds/ambient/vucudumuz.m4a'),
  duygular: require('../../assets/sounds/ambient/duygular.m4a'),
  sanat_kultur: require('../../assets/sounds/ambient/sanat_kultur.m4a'),
  spor: require('../../assets/sounds/ambient/spor.m4a'),
  tasitlar: require('../../assets/sounds/ambient/tasitlar.m4a'),
  yapilar: require('../../assets/sounds/ambient/yapilar.m4a'),
  meyveler: require('../../assets/sounds/ambient/meyveler.m4a'),
  sebzeler: require('../../assets/sounds/ambient/sebzeler.m4a'),
  tarim_bitkiler: require('../../assets/sounds/ambient/tarim_bitkiler.m4a'),
  gida_besin: require('../../assets/sounds/ambient/gida_besin.m4a'),
  esyalar: require('../../assets/sounds/ambient/esyalar.m4a'),
  meslekler: require('../../assets/sounds/ambient/meslekler.m4a'),
};

let audioModeConfigured = false;
let sfxEnabledState = true;
let ambientEnabledState = true;
let isAppActive = true;
let isSpeechDucking = false;
let activeAmbientCategory: CategoryId | null = null;

const sfxPlayers: Partial<Record<SfxName, AudioPlayer>> = {};
let ambientPlayer: AudioPlayer | null = null;

const ensureAudioMode = async (): Promise<void> => {
  if (audioModeConfigured) return;
  audioModeConfigured = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {
    // Web or simulator fallback
  }
};

export const loadSoundPrefs = async (): Promise<SoundPrefs> => {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
      sfxEnabledState = parsed.sfxEnabled ?? true;
      ambientEnabledState = parsed.ambientEnabled ?? true;
    }
  } catch {
    // Use defaults
  }
  return {
    sfxEnabled: sfxEnabledState,
    ambientEnabled: ambientEnabledState,
  };
};

export const saveSoundPrefs = async (prefs: SoundPrefs): Promise<void> => {
  sfxEnabledState = prefs.sfxEnabled;
  ambientEnabledState = prefs.ambientEnabled;
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }

  if (!ambientEnabledState) {
    pauseAmbient();
  } else if (activeAmbientCategory && isAppActive) {
    await startAmbientForCategory(activeAmbientCategory);
  }
};

export const playSfx = async (name: SfxName, volume = SFX_DEFAULT_VOLUME): Promise<void> => {
  if (!sfxEnabledState || !isAppActive) return;
  try {
    await ensureAudioMode();
    let player = sfxPlayers[name];
    if (!player) {
      player = createAudioPlayer(SFX_SOURCES[name]);
      player.loop = false;
      sfxPlayers[name] = player;
    }
    player.volume = volume;
    await player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Never crash UI on audio hiccup
  }
};

const applyAmbientVolume = () => {
  if (!ambientPlayer) return;
  try {
    ambientPlayer.volume = isSpeechDucking
      ? AMBIENT_DUCKED_VOLUME
      : AMBIENT_NORMAL_VOLUME;
  } catch {
    // Ignore
  }
};

const startAmbientForCategory = async (categoryId: CategoryId): Promise<void> => {
  if (!ambientEnabledState || !isAppActive) return;
  try {
    await ensureAudioMode();
    const src = AMBIENT_SOURCES[categoryId];
    if (!src) return;

    if (!ambientPlayer) {
      ambientPlayer = createAudioPlayer(src);
      ambientPlayer.loop = true;
      applyAmbientVolume();
      ambientPlayer.play();
      return;
    }

    ambientPlayer.replace(src);
    ambientPlayer.loop = true;
    applyAmbientVolume();
    ambientPlayer.play();
  } catch {
    // Safe fallback
  }
};

export const setAmbientCategory = async (
  categoryId: CategoryId | null,
): Promise<void> => {
  if (categoryId === activeAmbientCategory && ambientPlayer?.playing) {
    return;
  }
  activeAmbientCategory = categoryId;

  if (!categoryId || !ambientEnabledState || !isAppActive) {
    pauseAmbient();
    return;
  }

  await startAmbientForCategory(categoryId);
};

export const pauseAmbient = (): void => {
  try {
    if (ambientPlayer) {
      ambientPlayer.pause();
    }
  } catch {
    // Ignore
  }
};

export const setAmbientDucked = (ducked: boolean): void => {
  isSpeechDucking = ducked;
  applyAmbientVolume();
};

export const handleAppStateAudio = (active: boolean): void => {
  isAppActive = active;
  if (!active) {
    pauseAmbient();
  } else if (ambientEnabledState && activeAmbientCategory) {
    startAmbientForCategory(activeAmbientCategory).catch(() => {});
  }
};
