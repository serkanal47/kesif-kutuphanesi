import * as Speech from 'expo-speech';

let preferredTurkishVoiceId: string | undefined;
let activeCallbackCleanup: (() => void) | null = null;

const resolveTurkishVoice = async (): Promise<string | undefined> => {
  if (preferredTurkishVoiceId) return preferredTurkishVoiceId;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const turkishVoices = voices.filter(
      (v) =>
        v.language?.toLowerCase() === 'tr-tr' ||
        v.language?.toLowerCase().startsWith('tr'),
    );
    if (turkishVoices.length > 0) {
      const preferred =
        turkishVoices.find(
          (v) =>
            v.name?.includes('Yelda') ||
            v.name?.includes('Siri') ||
            v.name?.includes('Enhanced') ||
            v.name?.includes('Premium'),
        ) || turkishVoices[0];
      preferredTurkishVoiceId = preferred.identifier;
    }
  } catch {
    // Use system default tr-TR voice
  }
  return preferredTurkishVoiceId;
};

export const stopSpeech = async (): Promise<void> => {
  try {
    await Speech.stop();
  } catch {
    // Ignore stop errors
  }
  if (activeCallbackCleanup) {
    activeCallbackCleanup();
    activeCallbackCleanup = null;
  }
};

export const speakTurkish = async (
  text: string,
  onSpeakingChange?: (speaking: boolean) => void,
): Promise<void> => {
  if (!text || !text.trim()) return;

  const isCurrentlySpeaking = await Speech.isSpeakingAsync().catch(() => false);
  if (isCurrentlySpeaking) {
    await stopSpeech();
    onSpeakingChange?.(false);
    return;
  }

  const cleanText = text.replace(/[*_#~`]/g, '').trim();
  const voice = await resolveTurkishVoice();

  onSpeakingChange?.(true);
  activeCallbackCleanup = () => onSpeakingChange?.(false);

  Speech.speak(cleanText, {
    language: 'tr-TR',
    rate: 0.95,
    pitch: 1.05,
    voice,
    onDone: () => {
      onSpeakingChange?.(false);
      activeCallbackCleanup = null;
    },
    onStopped: () => {
      onSpeakingChange?.(false);
      activeCallbackCleanup = null;
    },
    onError: () => {
      onSpeakingChange?.(false);
      activeCallbackCleanup = null;
    },
  });
};
