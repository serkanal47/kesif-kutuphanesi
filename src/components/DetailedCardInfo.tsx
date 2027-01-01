import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpen,
  Globe,
  MessageCircle,
  Microscope,
  Star,
  Volume2,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { askCharacterQuestion } from '../services/geminiService';
import { playSfx } from '../services/soundService';
import { DiscoveryCard, NewDiscoveryCard } from '../types';
import { hapticLight, hapticSelection } from '../utils/haptics';

interface DetailedCardInfoProps {
  card: DiscoveryCard | NewDiscoveryCard;
  onPlayAudio: (
    text: string,
    onSpeakingChange?: (speaking: boolean) => void,
  ) => Promise<void>;
}

const PRESET_QUESTIONS = [
  'Dünyamıza veya doğaya nasıl katkıda bulunursun?',
  'Hakkında kimsenin bilmediği gizli bir sır var mı?',
  'Küçük çocuklara kendinle ilgili ne tavsiye verirsin?',
];

const InfoRow: React.FC<{
  icon: React.ReactNode;
  iconBg: string;
  rowTitle: string;
  value: string;
  highlight?: boolean;
}> = ({ icon, iconBg, rowTitle, value, highlight }) => (
  <View
    style={[
      styles.infoRow,
      highlight ? styles.infoRowHighlight : styles.infoRowDefault,
    ]}
  >
    <View
      style={[
        styles.infoIcon,
        {
          backgroundColor: iconBg,
          width: 38,
          height: 38,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      {icon}
    </View>
    <View style={styles.infoTextWrap}>
      <Text
        style={[
          styles.infoTitle,
          highlight ? styles.infoTitleHighlight : styles.infoTitleDefault,
        ]}
      >
        {rowTitle}
      </Text>
      <Text
        style={[
          styles.infoValue,
          highlight ? styles.infoValueHighlight : styles.infoValueDefault,
        ]}
      >
        {value}
      </Text>
    </View>
  </View>
);

export const DetailedCardInfo: React.FC<DetailedCardInfoProps> = React.memo(
  ({ card, onPlayAudio }) => {
    const [chatAns, setChatAns] = useState<string | null>(null);
    const [chatQ, setChatQ] = useState<string | null>(null);
    const [isChatting, setIsChatting] = useState(false);
    const [localSpeaking, setLocalSpeaking] = useState(false);

    useEffect(() => {
      setChatAns(null);
      setChatQ(null);
      setLocalSpeaking(false);
    }, [card.name]);

    const handleAskQuestion = async (question: string) => {
      hapticSelection();
      playSfx('tap');
      setIsChatting(true);
      setChatQ(question);
      setChatAns(null);

      try {
        const answer = await askCharacterQuestion(card, question);
        setChatAns(answer);
        playSfx('category_select');
      } catch (err) {
        if (err instanceof Error && err.message === 'MISSING_API_KEY') {
          setChatAns(
            'Karakter sohbeti için Ayarlar bölümünden yapay zeka anahtarı eklemelisin! 🌟',
          );
        } else {
          setChatAns('Ufak bir iletişim rüzgarı esti, lütfen tekrar sor! 😊');
        }
      } finally {
        setIsChatting(false);
      }
    };

    const clsOrigin = card.classification_or_origin || 'Belirtilmemiş';
    const locFunc = card.location_or_function || 'Belirtilmemiş';
    const feature = card.distinctive_feature || 'Belirtilmemiş';
    const detail = card.fascinating_detail || 'Belirtilmemiş';

    return (
      <View style={styles.root} accessibilityLabel={`${card.name} hakkında detaylı bilgiler`}>
        {/* Trilingual Badges */}
        <View style={styles.badgeRow}>
          <View style={[styles.badge, styles.badgeTr]}>
            <Text style={[styles.badgeText, styles.badgeTrText]}>
              🇹🇷 {card.name}
            </Text>
          </View>
          <View style={[styles.badge, styles.badgeEn]}>
            <Text style={[styles.badgeText, styles.badgeEnText]}>
              🇬🇧 {card.name_en || 'English'}
            </Text>
          </View>
          <View style={[styles.badge, styles.badgeKu]}>
            <Text style={[styles.badgeText, styles.badgeKuText]}>
              ☀️ {card.name_ku || 'Kurdî'}
            </Text>
          </View>
        </View>

        {/* 4 Encyclopedic Info Rows */}
        <View style={styles.infoList}>
          <InfoRow
            icon={<BookOpen size={19} color={COLORS.sky600} strokeWidth={2.3} />}
            iconBg={COLORS.sky100}
            rowTitle="Sınıflandırma / Tür"
            value={clsOrigin}
          />
          <InfoRow
            icon={<Globe size={19} color={COLORS.teal600} strokeWidth={2.3} />}
            iconBg={COLORS.teal100}
            rowTitle="Konum / İşlev / Görev"
            value={locFunc}
          />
          <InfoRow
            icon={<Microscope size={19} color={COLORS.indigo600} strokeWidth={2.3} />}
            iconBg={COLORS.indigo100}
            rowTitle="Belirgin Özellik"
            value={feature}
          />
          <InfoRow
            icon={<Star size={19} color={COLORS.amber600} strokeWidth={2.3} />}
            iconBg={COLORS.amber200}
            rowTitle="Şaşırtıcı Detay"
            value={detail}
            highlight
          />
        </View>

        {/* Native TTS Audio Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${card.name} ile ilgili tüm bilgileri sesli olarak dinle`}
          onPress={() => {
            hapticLight();
            playSfx('tap');
            const fullText = `${card.name}. İngilizcesi: ${card.name_en}. Kürtçesi: ${card.name_ku || 'belirtilmedi'}. Açıklama: ${card.description}. Özellik: ${feature}. Sır: ${detail}`;
            onPlayAudio(fullText, setLocalSpeaking);
          }}
          style={({ pressed }) => [
            { borderRadius: 18, overflow: 'hidden', ...SHADOWS.sm },
            pressed && styles.pressed,
          ]}
        >
          <LinearGradient
            colors={
              localSpeaking
                ? [COLORS.indigo600, COLORS.purple600]
                : [COLORS.sky500, COLORS.indigo600]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.audioBtn, { backgroundColor: 'transparent', borderWidth: 0 }]}
          >
            {localSpeaking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Volume2 size={21} color="#FFFFFF" strokeWidth={2.4} />
            )}
            <Text style={[styles.audioBtnText, { color: '#FFFFFF' }]}>
              {localSpeaking ? 'SESLENDİRİLİYOR...' : 'TÜM BİLGİLERİ SESLİ DİNLE'}
            </Text>
          </LinearGradient>
        </Pressable>

        {/* Character Chat Section */}
        <View style={styles.chatSection}>
          <View style={styles.chatHeader}>
            <MessageCircle size={18} color={COLORS.indigo500} strokeWidth={2.3} />
            <Text style={styles.chatHeaderTitle}>KARAKTERLE KONUŞ & ÖĞREN</Text>
          </View>

          <View style={styles.questionsList}>
            {PRESET_QUESTIONS.map((q, idx) => (
              <Pressable
                key={idx}
                disabled={isChatting}
                accessibilityRole="button"
                accessibilityLabel={`${card.name} karakterine sor: ${q}`}
                onPress={() => handleAskQuestion(q)}
                style={({ pressed }) => [
                  styles.questionBtn,
                  isChatting && { opacity: 0.55 },
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.questionDot} />
                <Text style={styles.questionText}>{q}</Text>
              </Pressable>
            ))}
          </View>

          {(chatQ || chatAns || isChatting) && (
            <View style={styles.chatBubble}>
              <Text style={styles.chatAsked}>Sordun: &quot;{chatQ}&quot;</Text>
              {isChatting ? (
                <View style={styles.chatLoading}>
                  <ActivityIndicator size="small" color={COLORS.sky400} />
                  <Text style={styles.chatLoadingText}>
                    {card.name} Cevap Hazırlıyor...
                  </Text>
                </View>
              ) : (
                <View>
                  <Text style={styles.chatAnswerText}>
                    <Text style={styles.chatAnswerName}>{card.name}: </Text>
                    {chatAns}
                  </Text>
                  {chatAns && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Karakterin yanıtını sesli dinle"
                      onPress={() => {
                        hapticLight();
                        onPlayAudio(chatAns);
                      }}
                      style={({ pressed }) => [
                        styles.chatAudioBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Volume2 size={17} color="#FFFFFF" strokeWidth={2.3} />
                      <Text style={styles.chatAudioText}>
                        YANITI SESLİ OLARAK DİNLE
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  root: {
    width: '100%',
    marginTop: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  badgeTr: {
    backgroundColor: COLORS.red50,
    borderColor: COLORS.red100,
  },
  badgeEn: {
    backgroundColor: COLORS.blue50,
    borderColor: COLORS.blue100,
  },
  badgeKu: {
    backgroundColor: COLORS.amber50,
    borderColor: COLORS.amber200,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
  },
  badgeTrText: {
    color: COLORS.red700,
  },
  badgeEnText: {
    color: COLORS.blue700,
  },
  badgeKuText: {
    color: COLORS.amber800,
  },
  infoList: {
    gap: 10,
    marginBottom: 18,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 2,
  },
  infoRowDefault: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderLight,
  },
  infoRowHighlight: {
    backgroundColor: COLORS.amber50,
    borderColor: COLORS.amber200,
  },
  infoIcon: {
    marginTop: 2,
  },
  infoTextWrap: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  infoTitleDefault: {
    color: COLORS.textMuted,
  },
  infoTitleHighlight: {
    color: COLORS.amber600,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    marginTop: 4,
  },
  infoValueDefault: {
    color: COLORS.slate700,
  },
  infoValueHighlight: {
    color: COLORS.amber900,
  },
  audioBtn: {
    width: '100%',
    paddingVertical: 15,
    backgroundColor: COLORS.sky100,
    borderColor: COLORS.sky200,
    borderWidth: 2,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...SHADOWS.sm,
  },
  audioBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.sky700,
    letterSpacing: 0.4,
  },
  chatSection: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 2,
    borderTopColor: COLORS.borderLight,
    borderStyle: 'dashed',
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  chatHeaderTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textMuted,
    letterSpacing: 0.5,
  },
  questionsList: {
    gap: 10,
  },
  questionBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  questionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.indigo400,
  },
  questionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  chatBubble: {
    marginTop: 14,
    backgroundColor: COLORS.slate800,
    borderRadius: 22,
    padding: 18,
    borderWidth: 2,
    borderColor: COLORS.slate700,
    ...SHADOWS.md,
  },
  chatAsked: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSubtle,
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate700,
  },
  chatLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  chatLoadingText: {
    color: COLORS.sky400,
    fontSize: 14,
    fontWeight: '700',
  },
  chatAnswerText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  chatAnswerName: {
    color: COLORS.sky400,
    fontWeight: '900',
  },
  chatAudioBtn: {
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 11,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  chatAudioText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
