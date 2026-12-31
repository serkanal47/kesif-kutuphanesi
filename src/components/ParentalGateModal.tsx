import { Lock } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { hapticError, hapticSuccess } from '../utils/haptics';

const createMathChallenge = () => {
  const a = Math.floor(Math.random() * 6) + 4; // 4..9
  const b = Math.floor(Math.random() * 6) + 3; // 3..8
  return { a, b, answer: a * b };
};

/**
 * Apple App Store Guideline 1.3 (Kids Category / Child Safety) Parental Gate.
 * Ensures only a parent/adult can access API settings, privacy links, or full data reset.
 */
export const ParentalGateModal: React.FC = () => {
  const { parentalAction, closeParentalGate, completeParentalGate } = useApp();
  const [challenge, setChallenge] = useState(createMathChallenge);
  const [input, setInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (parentalAction) {
      setChallenge(createMathChallenge());
      setInput('');
      setErrorText(null);
    }
  }, [parentalAction]);

  if (!parentalAction) return null;

  const handleSubmit = () => {
    if (parseInt(input.trim(), 10) === challenge.answer) {
      hapticSuccess();
      completeParentalGate();
    } else {
      hapticError();
      setErrorText('Yanlış yanıt. Lütfen tekrar deneyin.');
      setChallenge(createMathChallenge());
      setInput('');
    }
  };

  return (
    <Modal
      visible={Boolean(parentalAction)}
      transparent
      animationType="fade"
      onRequestClose={closeParentalGate}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Lock size={30} color={COLORS.indigo600} strokeWidth={2.3} />
          </View>
          <Text style={styles.title}>Ebeveyn Doğrulaması</Text>
          <Text style={styles.desc}>
            Devam etmek için aşağıdaki çarpma işleminin sonucunu yazın:
          </Text>

          <View style={styles.challengeBox}>
            <Text style={styles.challengeText}>
              {challenge.a} × {challenge.b} = ?
            </Text>
          </View>

          <TextInput
            value={input}
            onChangeText={(t) => {
              setInput(t.replace(/[^0-9]/g, ''));
              setErrorText(null);
            }}
            keyboardType="number-pad"
            placeholder="Sonuç"
            placeholderTextColor={COLORS.textSubtle}
            style={styles.input}
            maxLength={3}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            accessibilityLabel="Çarpma işleminin sonucu"
          />

          {errorText && <Text style={styles.errorText}>{errorText}</Text>}

          <View style={styles.btnRow}>
            <Pressable
              accessibilityRole="button"
              onPress={closeParentalGate}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Vazgeç</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={handleSubmit}
              style={({ pressed }) => [styles.confirmBtn, pressed && styles.pressed]}
            >
              <Text style={styles.confirmText}>Doğrula</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: COLORS.surface,
    borderRadius: 30,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.indigo50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  desc: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  challengeBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  challengeText: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.indigo700,
    letterSpacing: 1,
  },
  input: {
    width: '100%',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 16,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  errorText: {
    color: COLORS.red500,
    fontSize: 12,
    fontWeight: '800',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.indigo500,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
