import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { Bot, CheckCircle2, Send, Sparkles, XCircle } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ConfirmModal } from '../../src/components/ConfirmModal';
import { DetailedCardInfo } from '../../src/components/DetailedCardInfo';
import { ReversibleCard } from '../../src/components/ReversibleCard';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { generateCustomCardData } from '../../src/services/geminiService';
import { NewDiscoveryCard } from '../../src/types';
import { hapticError, hapticLight, hapticSelection } from '../../src/utils/haptics';
import { normalizeName } from '../../src/utils/text';

const QUICK_SUGGESTIONS = ['Tiranozor', 'Astronot', 'Gökkuşağı', 'Piramit', 'Kelebek'];

export default function AssistantScreen() {
  const {
    knownCards,
    saveCardToKnown,
    isSaving,
    showToast,
    playAudio,
    playSfx,
    setActiveAmbientCategory,
  } = useApp();

  useFocusEffect(
    useCallback(() => {
      setActiveAmbientCategory(null);
    }, [setActiveAmbientCategory]),
  );

  const [customInput, setCustomInput] = useState('');
  const [customCardData, setCustomCardData] = useState<NewDiscoveryCard | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [duplicateName, setDuplicateName] = useState<string | null>(null);

  useEffect(() => {
    setIsCardFlipped(false);
  }, [customCardData]);

  const runCustomGeneration = async (targetName: string) => {
    setIsLoading(true);
    setCustomCardData(null);
    try {
      const card = await generateCustomCardData(targetName);
      setCustomCardData(card);
      playSfx('card_next');
    } catch (err) {
      hapticError();
      playSfx('wrong');
      if (err instanceof Error && err.message === 'MISSING_API_KEY') {
        showToast('Özel kart oluşturmak için Ayarlardan API anahtarı eklemelisiniz!');
      } else {
        showToast(
          'Özel araştırma kartı oluşturulamadı, lütfen başka bir kelime deneyin!',
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (override = false, explicitWord?: string) => {
    const searchName = (explicitWord ?? customInput).trim();
    if (!searchName) return;

    if (!override) {
      const lowerName = normalizeName(searchName);
      const inArchive = knownCards.find(
        (c) => normalizeName(c.name) === lowerName,
      );
      if (inArchive) {
        setDuplicateName(searchName);
        return;
      }
      showToast('Merak ettiğin kelimeyi laboratuvarda hazırlıyoruz...');
    }

    setDuplicateName(null);
    hapticLight();
    playSfx('tap');
    runCustomGeneration(searchName);
  };

  const handleSaveCustom = async () => {
    if (!customCardData || isSaving) return;
    const saved = await saveCardToKnown(customCardData);
    if (saved) {
      setCustomCardData(null);
      setCustomInput('');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[`${COLORS.indigo500}16`, 'transparent']}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 220,
          }}
          pointerEvents="none"
        />
        <View style={styles.maxWidthWrap}>
          {!customCardData && !isLoading ? (
            <View style={styles.formCard}>
              <LinearGradient
                colors={[COLORS.indigo500, COLORS.purple600]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.botBadge, { borderWidth: 0, ...SHADOWS.md }]}
              >
                <Bot size={44} color="#FFFFFF" strokeWidth={2.1} />
              </LinearGradient>

              <View style={styles.textBlock}>
                <Text style={styles.title}>ÖZEL KEŞİF ASİSTANI</Text>
                <Text style={styles.subtitle}>
                  Merak ettiğin herhangi bir canlıyı, mesleği, duyguyu veya kavramı
                  yaz, hemen üç dilli ansiklopedi kartını hazırlayalım!
                </Text>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 8,
                  marginBottom: 4,
                }}
              >
                {QUICK_SUGGESTIONS.map((word) => (
                  <Pressable
                    key={word}
                    accessibilityRole="button"
                    onPress={() => {
                      hapticSelection();
                      playSfx('tap');
                      setCustomInput(word);
                    }}
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        backgroundColor: COLORS.indigo50,
                        borderWidth: 1,
                        borderColor: COLORS.indigo100,
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 99,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Sparkles size={12} color={COLORS.indigo500} />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: COLORS.indigo700,
                      }}
                    >
                      {word}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.inputGroup}>
                <TextInput
                  accessibilityLabel="Özel kart kelimesi girin"
                  value={customInput}
                  onChangeText={setCustomInput}
                  onSubmitEditing={() => handleSubmit(false)}
                  returnKeyType="search"
                  placeholder="Örn: Dinozor, İtfaiyeci, Mutlu, Hücre..."
                  placeholderTextColor={COLORS.textSubtle}
                  style={styles.input}
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Özel kartı oluştur"
                  onPress={() => handleSubmit(false)}
                  disabled={!customInput.trim()}
                  style={({ pressed }) => [
                    styles.submitBtn,
                    !customInput.trim() && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Send size={22} color="#FFFFFF" strokeWidth={2.3} />
                  <Text style={styles.submitBtnText}>ÖZEL KART OLUŞTUR</Text>
                </Pressable>
              </View>
            </View>
          ) : isLoading ? (
            <View style={styles.loadingCard}>
              <View style={styles.loadingCircle}>
                <ActivityIndicator size="large" color={COLORS.indigo500} />
              </View>
              <Text style={styles.loadingText}>
                ÖZEL KART{'\n'}HAZIRLANIYOR...
              </Text>
            </View>
          ) : customCardData ? (
            <ReversibleCard
              card={customCardData}
              isFlipped={isCardFlipped}
              setIsFlipped={setIsCardFlipped}
            >
              <Text style={styles.cardName}>{customCardData.name}</Text>
              <View style={styles.descBox}>
                <Text style={styles.descText}>
                  &quot;{customCardData.description}&quot;
                </Text>
              </View>

              <DetailedCardInfo card={customCardData} onPlayAudio={playAudio} />

              <View style={styles.actionGrid}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bu özel kartı iptal et"
                  disabled={isSaving}
                  onPress={() => setCustomCardData(null)}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    isSaving && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <XCircle size={26} color={COLORS.textMuted} strokeWidth={2.2} />
                  <Text style={styles.cancelBtnText}>İPTAL</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Özel kartı arşive kaydet"
                  disabled={isSaving}
                  onPress={handleSaveCustom}
                  style={({ pressed }) => [
                    styles.archiveBtn,
                    isSaving && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <CheckCircle2 size={26} color="#FFFFFF" strokeWidth={2.2} />
                  )}
                  <Text style={styles.archiveBtnText}>
                    {isSaving ? 'KAYDEDİLİYOR' : 'ARŞİVE EKLE'}
                  </Text>
                </Pressable>
              </View>
            </ReversibleCard>
          ) : null}
        </View>
      </ScrollView>

      <ConfirmModal
        visible={Boolean(duplicateName)}
        title="Kayıt Zaten Var!"
        description={`"${duplicateName}" adlı bilgi kartı zaten hafızanda var. Yeniden oluşturmak ister misin?`}
        confirmLabel="Evet, Oluştur"
        cancelLabel="Vazgeç"
        tone="warning"
        onConfirm={() => handleSubmit(true)}
        onCancel={() => setDuplicateName(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 34,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 26,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 24,
    ...SHADOWS.md,
  },
  botBadge: {
    width: 92,
    height: 92,
    borderRadius: 28,
    backgroundColor: COLORS.indigo50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 21,
  },
  inputGroup: {
    width: '100%',
    gap: 14,
  },
  input: {
    width: '100%',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 15,
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate700,
    textAlign: 'center',
  },
  submitBtn: {
    width: '100%',
    backgroundColor: COLORS.indigo500,
    borderRadius: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...SHADOWS.md,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  loadingCard: {
    minHeight: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    ...SHADOWS.sm,
  },
  loadingCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.indigo50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textSecondary,
    textAlign: 'center',
    letterSpacing: 1.1,
    lineHeight: 22,
  },
  cardName: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  descBox: {
    backgroundColor: COLORS.surfaceMuted,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 16,
  },
  descText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textMuted,
    lineHeight: 22,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 2,
    borderTopColor: COLORS.borderLight,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cancelBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  archiveBtn: {
    flex: 1,
    backgroundColor: COLORS.indigo500,
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...SHADOWS.md,
  },
  archiveBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  disabled: {
    opacity: 0.48,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
