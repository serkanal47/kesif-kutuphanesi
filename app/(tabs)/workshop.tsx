import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Bot,
  Brain,
  CheckCircle2,
  Eye,
  Globe,
  Microscope,
  RefreshCw,
  Star,
  Trophy,
  XCircle,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DetailedCardInfo } from '../../src/components/DetailedCardInfo';
import { ReversibleCard } from '../../src/components/ReversibleCard';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { getBundledCardImage } from '../../src/data/catalog/localImages';
import { generateRiddleText } from '../../src/services/geminiService';
import { CategoryId, MagicMode, QuizQuestion, QuizType, RiddleData } from '../../src/types';
import { hapticError, hapticSelection, hapticSuccess } from '../../src/utils/haptics';
import { maskNameInText } from '../../src/utils/text';

export default function WorkshopScreen() {
  const { knownCards, showToast, playAudio } = useApp();

  const [magicType, setMagicType] = useState<MagicMode>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [testQuestions, setTestQuestions] = useState<QuizQuestion[]>([]);
  const [testCurrentQuestion, setTestCurrentQuestion] = useState(0);
  const [testScore, setTestScore] = useState(0);
  const [testFinished, setTestFinished] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const [riddleData, setRiddleData] = useState<RiddleData | null>(null);
  const [showRiddleAnswer, setShowRiddleAnswer] = useState(false);

  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    };
  }, []);

  const startTest = (type: QuizType) => {
    if (knownCards.length < 5) {
      showToast('Testleri açmak için en az 5 kelime öğrenmelisin!');
      return;
    }

    hapticSelection();
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);

    setIsLoading(true);
    setMagicType(type);
    setRiddleData(null);
    setTestScore(0);
    setTestCurrentQuestion(0);
    setTestFinished(false);
    setSelectedAnswer(null);

    const shuffledKnown = [...knownCards].sort(() => 0.5 - Math.random());
    const numberOfQuestions = Math.min(5, shuffledKnown.length);
    const selectedCards = shuffledKnown.slice(0, numberOfQuestions);

    let questions: QuizQuestion[] = [];

    if (type === 'test_translation') {
      questions = selectedCards.map((card) => {
        const wrongAnswers = [...knownCards]
          .filter((c) => c.id !== card.id)
          .sort(() => 0.5 - Math.random())
          .slice(0, 9)
          .map((c) => `${c.name_en} / ${c.name_ku}`);

        const answerStr = `${card.name_en} / ${card.name_ku}`;
        const options = [...new Set([...wrongAnswers, answerStr])].sort(
          () => 0.5 - Math.random(),
        );

        return {
          card,
          question: `"${card.name}" kelimesinin İngilizce ve Kürtçe karşılığı nedir?`,
          options,
          answer: answerStr,
          isImageOption: false,
        };
      });
    } else if (type === 'test_visual') {
      questions = selectedCards.map((card) => {
        const wrongAnswers = [...knownCards]
          .filter((c) => c.id !== card.id)
          .sort(() => 0.5 - Math.random())
          .slice(0, 3)
          .map((c) => c.imageUrl);

        const options = [...new Set([...wrongAnswers, card.imageUrl])].sort(
          () => 0.5 - Math.random(),
        );

        return {
          card,
          question: `Hangisi "${card.name}" (${card.name_en} / ${card.name_ku})?`,
          options,
          answer: card.imageUrl,
          isImageOption: true,
        };
      });
    } else if (type === 'test_feature') {
      questions = selectedCards.map((card) => {
        const wrongAnswers = [...knownCards]
          .filter((c) => c.id !== card.id)
          .sort(() => 0.5 - Math.random())
          .slice(0, 3)
          .map((c) => c.name);

        const options = [...new Set([...wrongAnswers, card.name])].sort(
          () => 0.5 - Math.random(),
        );
        const maskedFeature = maskNameInText(card.distinctive_feature, card);

        return {
          card,
          question: `"${maskedFeature}"\nBu hangi kelimenin belirgin özelliğidir?`,
          options,
          answer: card.name,
          isImageOption: false,
        };
      });
    } else if (type === 'test_detail') {
      questions = selectedCards.map((card) => {
        const wrongAnswers = [...knownCards]
          .filter((c) => c.id !== card.id)
          .sort(() => 0.5 - Math.random())
          .slice(0, 3)
          .map((c) => c.name);

        const options = [...new Set([...wrongAnswers, card.name])].sort(
          () => 0.5 - Math.random(),
        );
        const maskedDetail = maskNameInText(card.fascinating_detail, card);

        return {
          card,
          question: `Sır: "${maskedDetail}"\nBu şaşırtıcı detay kime/neye ait?`,
          options,
          answer: card.name,
          isImageOption: false,
        };
      });
    }

    setTestQuestions(questions);
    setIsLoading(false);
  };

  const handleTestAnswer = (option: string) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(option);

    const currentQ = testQuestions[testCurrentQuestion];
    const correct = option === currentQ.answer;
    const nextScore = testScore + (correct ? 1 : 0);

    if (correct) {
      setTestScore(nextScore);
      hapticSuccess();
      playAudio('Tebrikler, doğru cevap!');
    } else {
      hapticError();
      playAudio('Maalesef yanlış.');
    }

    nextTimerRef.current = setTimeout(() => {
      if (testCurrentQuestion < testQuestions.length - 1) {
        setTestCurrentQuestion((prev) => prev + 1);
        setSelectedAnswer(null);
      } else {
        setTestFinished(true);
        playAudio(
          `Test bitti! ${testQuestions.length} sorudan ${nextScore} tanesini doğru bildin.`,
        );
      }
    }, 1800);
  };

  const startRiddle = async () => {
    if (knownCards.length < 1) {
      showToast('Bilmece için en az 1 kelime öğrenmelisin!');
      return;
    }

    hapticSelection();
    setIsLoading(true);
    setMagicType('riddle');
    setRiddleData(null);
    setShowRiddleAnswer(false);

    const targetCard = knownCards[Math.floor(Math.random() * knownCards.length)];
    try {
      const riddleText = await generateRiddleText(targetCard);
      setRiddleData({ text: riddleText, answerCard: targetCard });
    } catch (err) {
      hapticError();
      if (err instanceof Error && err.message === 'MISSING_API_KEY') {
        showToast('Yapay zeka bilmecesi için Ayarlardan API anahtarı eklemelisiniz!');
      } else {
        showToast('Bilmece hazırlanamadı.');
      }
      setMagicType(null);
    } finally {
      setIsLoading(false);
    }
  };

  const activeQuestion = testQuestions[testCurrentQuestion];
  const quizTitle =
    magicType === 'test_translation'
      ? 'Çok Dilli Eşleştirme'
      : magicType === 'test_visual'
        ? 'Görsel Bulmaca'
        : magicType === 'test_feature'
          ? 'Özellik Avı'
          : 'Sır Çözücü';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.maxWidthWrap}>
        {!magicType || (magicType === 'riddle' && !riddleData && isLoading) ? (
          <LinearGradient
            colors={[COLORS.indigo900, COLORS.purple900]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hubCard}
          >
            <View style={styles.hubIconBox}>
              <Brain size={46} color={COLORS.fuchsia300} strokeWidth={2} />
            </View>

            <View style={styles.hubTextBlock}>
              <Text style={styles.hubTitle}>BİLGİ SINAVI</Text>
              <Text style={styles.hubSubtitle}>
                Öğrendiğin kelimeleri test et ve hafızanı güçlendir!
              </Text>
              <Text style={styles.hubHint}>
                (TESTLER İÇİN EN AZ 5 KELİME ÖĞRENMELİSİN)
              </Text>
            </View>

            <View style={styles.menuList}>
              <MenuButton
                disabled={knownCards.length < 5 || isLoading}
                iconBg={COLORS.sky400}
                icon={<Globe size={22} color={COLORS.slate900} strokeWidth={2.3} />}
                title="Çok Dilli Eşleştirme"
                titleColor={COLORS.sky100}
                subtitle="Türkçe kelimenin EN/KU karşılığını bul."
                onPress={() => startTest('test_translation')}
              />

              <MenuButton
                disabled={knownCards.length < 5 || isLoading}
                iconBg={COLORS.pink400}
                icon={<Eye size={22} color={COLORS.slate900} strokeWidth={2.3} />}
                title="Görsel Bulmaca"
                titleColor={COLORS.pink100}
                subtitle="İsmi verilen kelimenin doğru resmini seç."
                onPress={() => startTest('test_visual')}
              />

              <MenuButton
                disabled={knownCards.length < 5 || isLoading}
                iconBg={COLORS.emerald400}
                icon={<Microscope size={22} color={COLORS.slate900} strokeWidth={2.3} />}
                title="Özellik Avı"
                titleColor={COLORS.emerald100}
                subtitle="Belirgin özelliğe göre doğru kelimeyi bul."
                onPress={() => startTest('test_feature')}
              />

              <MenuButton
                disabled={knownCards.length < 5 || isLoading}
                iconBg={COLORS.amber400}
                icon={<Star size={22} color={COLORS.slate900} strokeWidth={2.3} />}
                title="Sır Çözücü"
                titleColor={COLORS.amber200}
                subtitle="Şaşırtıcı detayı okuyup kim olduğunu tahmin et."
                onPress={() => startTest('test_detail')}
              />

              <MenuButton
                disabled={knownCards.length < 1 || isLoading}
                iconBg={COLORS.purple400}
                icon={<Bot size={22} color={COLORS.slate900} strokeWidth={2.3} />}
                title="Yapay Zeka Bilmecesi"
                titleColor={COLORS.purple100}
                subtitle="Hafızanı test eden Türkçe bilmece çöz."
                onPress={startRiddle}
              />
            </View>

            {isLoading && (
              <View style={styles.hubLoadingRow}>
                <ActivityIndicator size="small" color={COLORS.fuchsia300} />
                <Text style={styles.hubLoadingText}>TEST HAZIRLANIYOR...</Text>
              </View>
            )}
          </LinearGradient>
        ) : magicType.startsWith('test_') && activeQuestion ? (
          <View style={styles.quizCard}>
            <View style={styles.quizHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Test menüsüne geri dön"
                onPress={() => {
                  if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
                  setMagicType(null);
                }}
                style={styles.backBtn}
              >
                <ArrowLeft size={22} color={COLORS.textMuted} strokeWidth={2.4} />
              </Pressable>
              <View style={styles.quizTitleWrap}>
                <Text style={styles.quizTitle}>{quizTitle}</Text>
                {!testFinished && (
                  <Text style={styles.quizCounter}>
                    Soru {testCurrentQuestion + 1} / {testQuestions.length}
                  </Text>
                )}
              </View>
              <View style={{ width: 40 }} />
            </View>

            {testFinished ? (
              <View style={styles.finishBox}>
                <View style={styles.finishIcon}>
                  <Trophy size={46} color={COLORS.indigo500} strokeWidth={2} />
                </View>
                <Text style={styles.finishTitle}>Test Tamamlandı!</Text>
                <Text style={styles.finishScore}>
                  <Text style={{ color: COLORS.sky500 }}>{testQuestions.length}</Text>{' '}
                  sorudan{' '}
                  <Text style={{ color: COLORS.green600 }}>{testScore}</Text> tanesini
                  doğru bildin.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => startTest(magicType as QuizType)}
                  style={({ pressed }) => [styles.replayBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.replayBtnText}>TEKRAR OYNA</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.questionArea}>
                <View style={styles.questionBox}>
                  <Text style={styles.questionText}>{activeQuestion.question}</Text>
                </View>

                {activeQuestion.isImageOption ? (
                  <View style={styles.imageGrid}>
                    {activeQuestion.options.map((opt, idx) => {
                      const isSelected = selectedAnswer === opt;
                      const isCorrectOpt = opt === activeQuestion.answer;
                      const showStatus = selectedAnswer !== null;

                      const bundledOpt = opt.startsWith('bundled://')
                        ? (() => {
                            const stripped = opt.replace('bundled://', '');
                            const slashIdx = stripped.indexOf('/');
                            if (slashIdx === -1) return null;
                            const catId = stripped.slice(0, slashIdx) as CategoryId;
                            const trName = decodeURIComponent(stripped.slice(slashIdx + 1));
                            return getBundledCardImage(catId, trName);
                          })()
                        : null;

                      return (
                        <Pressable
                          key={idx}
                          disabled={showStatus}
                          accessibilityRole="button"
                          accessibilityLabel={`Görsel seçenek ${idx + 1}`}
                          onPress={() => handleTestAnswer(opt)}
                          style={({ pressed }) => [
                            styles.imgOptionBtn,
                            showStatus && isCorrectOpt && styles.imgOptionCorrect,
                            showStatus &&
                              isSelected &&
                              !isCorrectOpt &&
                              styles.imgOptionWrong,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Image
                            source={bundledOpt ?? { uri: opt }}
                            style={styles.imgOptionPhoto}
                            resizeMode="cover"
                          />
                          {showStatus && isCorrectOpt && (
                            <View style={styles.imgOverlayCorrect}>
                              <CheckCircle2 size={44} color="#FFFFFF" strokeWidth={2.5} />
                            </View>
                          )}
                          {showStatus && isSelected && !isCorrectOpt && (
                            <View style={styles.imgOverlayWrong}>
                              <XCircle size={44} color="#FFFFFF" strokeWidth={2.5} />
                            </View>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.optionsList}>
                    {activeQuestion.options.map((opt, idx) => {
                      const isSelected = selectedAnswer === opt;
                      const isCorrectOpt = opt === activeQuestion.answer;
                      const showStatus = selectedAnswer !== null;

                      return (
                        <Pressable
                          key={idx}
                          disabled={showStatus}
                          accessibilityRole="button"
                          onPress={() => handleTestAnswer(opt)}
                          style={({ pressed }) => [
                            styles.textOptionBtn,
                            showStatus && isCorrectOpt && styles.textOptionCorrect,
                            showStatus &&
                              isSelected &&
                              !isCorrectOpt &&
                              styles.textOptionWrong,
                            showStatus &&
                              !isSelected &&
                              !isCorrectOpt && { opacity: 0.48 },
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.textOptionLabel,
                              showStatus && isCorrectOpt && { color: COLORS.green700 },
                              showStatus &&
                                isSelected &&
                                !isCorrectOpt && { color: COLORS.red700 },
                            ]}
                          >
                            {opt}
                          </Text>
                          {showStatus && isCorrectOpt && (
                            <CheckCircle2 size={22} color={COLORS.green600} />
                          )}
                          {showStatus && isSelected && !isCorrectOpt && (
                            <XCircle size={22} color={COLORS.red600} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          </View>
        ) : magicType === 'riddle' && riddleData ? (
          <View style={styles.riddleCard}>
            <View style={styles.riddleHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Test menüsüne dön"
                onPress={() => setMagicType(null)}
                style={styles.backBtn}
              >
                <ArrowLeft size={22} color={COLORS.textMuted} strokeWidth={2.4} />
              </Pressable>
              <Text style={styles.riddleTitle}>YAPAY ZEKA BİLMECESİ</Text>
              <View style={{ width: 40 }} />
            </View>

            <View style={styles.riddleBox}>
              <Text style={styles.riddleText}>&quot;{riddleData.text}&quot;</Text>
            </View>

            {!showRiddleAnswer ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  hapticSelection();
                  setShowRiddleAnswer(true);
                }}
                style={({ pressed }) => [
                  styles.revealBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.revealBtnText}>CEVABI GÖSTER</Text>
              </Pressable>
            ) : (
              <View style={styles.riddleAnswerWrap}>
                <Text style={styles.riddleAnswerLabel}>CEVAP:</Text>
                <ReversibleCard
                  card={riddleData.answerCard}
                  isFlipped
                  setIsFlipped={() => {}}
                  disableFlipBack
                >
                  <Text style={styles.riddleAnswerName}>
                    {riddleData.answerCard.name}
                  </Text>
                  <DetailedCardInfo
                    card={riddleData.answerCard}
                    onPlayAudio={playAudio}
                  />
                </ReversibleCard>

                <Pressable
                  disabled={isLoading}
                  accessibilityRole="button"
                  onPress={startRiddle}
                  style={({ pressed }) => [
                    styles.newRiddleBtn,
                    isLoading && { opacity: 0.5 },
                    pressed && styles.pressed,
                  ]}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <RefreshCw size={20} color="#FFFFFF" strokeWidth={2.3} />
                  )}
                  <Text style={styles.newRiddleBtnText}>YENİ BİLMECE SOR</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const MenuButton: React.FC<{
  disabled: boolean;
  iconBg: string;
  icon: React.ReactNode;
  title: string;
  titleColor: string;
  subtitle: string;
  onPress: () => void;
}> = ({ disabled, iconBg, icon, title, titleColor, subtitle, onPress }) => (
  <Pressable
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={title}
    onPress={onPress}
    style={({ pressed }) => [
      styles.menuBtn,
      disabled && { opacity: 0.4 },
      pressed && styles.pressed,
    ]}
  >
    <View style={[styles.menuIconBox, { backgroundColor: iconBg }]}>{icon}</View>
    <View style={styles.menuTextCol}>
      <Text style={[styles.menuTitle, { color: titleColor }]}>{title}</Text>
      <Text style={styles.menuSubtitle}>{subtitle}</Text>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  hubCard: {
    borderRadius: 34,
    padding: 24,
    borderWidth: 3,
    borderColor: COLORS.indigo800,
    alignItems: 'center',
    gap: 20,
    ...SHADOWS.lg,
  },
  hubIconBox: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTextBlock: {
    alignItems: 'center',
    gap: 6,
  },
  hubTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.fuchsia100,
    letterSpacing: -0.4,
  },
  hubSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.indigo200,
    textAlign: 'center',
  },
  hubHint: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.indigo400,
    letterSpacing: 1,
    marginTop: 2,
  },
  menuList: {
    width: '100%',
    gap: 12,
  },
  menuBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    padding: 15,
    gap: 14,
  },
  menuIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  menuSubtitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.indigo300,
    marginTop: 3,
  },
  hubLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
  },
  hubLoadingText: {
    color: COLORS.fuchsia300,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  quizCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 18,
    ...SHADOWS.md,
  },
  quizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.borderLight,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizTitleWrap: {
    alignItems: 'center',
    flex: 1,
  },
  quizTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.indigo600,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  quizCounter: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSubtle,
    marginTop: 3,
  },
  questionArea: {
    gap: 16,
  },
  questionBox: {
    backgroundColor: COLORS.indigo50,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.indigo100,
  },
  questionText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.slate700,
    textAlign: 'center',
    lineHeight: 24,
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  imgOptionBtn: {
    width: '47.5%',
    aspectRatio: 1,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: COLORS.borderLight,
    position: 'relative',
  },
  imgOptionCorrect: {
    borderColor: COLORS.green500,
  },
  imgOptionWrong: {
    borderColor: COLORS.red500,
  },
  imgOptionPhoto: {
    width: '100%',
    height: '100%',
  },
  imgOverlayCorrect: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(34, 197, 94, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imgOverlayWrong: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(239, 68, 68, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    gap: 10,
  },
  textOptionBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  textOptionCorrect: {
    backgroundColor: COLORS.green100,
    borderColor: COLORS.green500,
  },
  textOptionWrong: {
    backgroundColor: COLORS.red100,
    borderColor: COLORS.red500,
  },
  textOptionLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  finishBox: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 14,
  },
  finishIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.indigo100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  finishScore: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  replayBtn: {
    marginTop: 8,
    width: '100%',
    backgroundColor: COLORS.indigo500,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    ...SHADOWS.md,
  },
  replayBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  riddleCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 18,
    ...SHADOWS.md,
  },
  riddleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  riddleTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.purple600,
    letterSpacing: 0.9,
  },
  riddleBox: {
    backgroundColor: COLORS.purple50,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.purple100,
  },
  riddleText: {
    fontSize: 16,
    fontWeight: '700',
    fontStyle: 'italic',
    color: COLORS.slate700,
    textAlign: 'center',
    lineHeight: 24,
  },
  revealBtn: {
    backgroundColor: COLORS.purple600,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    ...SHADOWS.md,
  },
  revealBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  riddleAnswerWrap: {
    gap: 14,
  },
  riddleAnswerLabel: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textSubtle,
    letterSpacing: 1.2,
  },
  riddleAnswerName: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  newRiddleBtn: {
    backgroundColor: COLORS.slate800,
    borderRadius: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...SHADOWS.md,
  },
  newRiddleBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
