import {
  CheckCircle2,
  Database,
  KeyRound,
  Music,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SHADOWS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import {
  getGeminiApiKey,
  getGeminiProxyUrl,
  saveGeminiApiKey,
  saveGeminiProxyUrl,
} from '../services/configService';
import { hapticSelection, hapticSuccess } from '../utils/haptics';

export const SettingsPrivacyModal: React.FC = () => {
  const insets = useSafeAreaInsets();
  const {
    showSettings,
    setShowSettings,
    isCloudMode,
    isAiReady,
    refreshAiStatus,
    showToast,
    sfxEnabled,
    ambientEnabled,
    toggleSfx,
    toggleAmbient,
  } = useApp();

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [proxyInput, setProxyInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!showSettings) return;
    Promise.all([getGeminiApiKey(), getGeminiProxyUrl()]).then(([key, proxy]) => {
      setApiKeyInput(key);
      setProxyInput(proxy);
    });
  }, [showSettings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveGeminiApiKey(apiKeyInput);
      await saveGeminiProxyUrl(proxyInput);
      await refreshAiStatus();
      hapticSuccess();
      showToast('✅ Yapay zeka ayarları iOS Keychain içine kaydedildi!');
      setShowSettings(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={showSettings}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowSettings(false)}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.root}
      >
        <View
          style={[
            styles.header,
            { paddingTop: Platform.OS === 'ios' ? 18 : Math.max(insets.top, 16) },
          ]}
        >
          <View style={styles.headerLeft}>
            <ShieldCheck size={22} color={COLORS.indigo600} strokeWidth={2.4} />
            <Text style={styles.headerTitle}>Ebeveyn Ayarları & Gizlilik</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ayarları Kapat"
            onPress={() => setShowSettings(false)}
            style={styles.closeBtn}
          >
            <X size={20} color={COLORS.textMuted} strokeWidth={2.5} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 28) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Status Summary */}
          <View style={styles.statusCard}>
            <View style={styles.statusRow}>
              <View style={styles.statusItem}>
                <Sparkles
                  size={18}
                  color={isAiReady ? COLORS.green600 : COLORS.amber600}
                />
                <Text style={styles.statusLabel}>
                  Yapay Zeka: {isAiReady ? 'Bağlı' : 'Çevrimdışı Mod'}
                </Text>
              </View>
              <View style={styles.statusItem}>
                <Database
                  size={18}
                  color={isCloudMode ? COLORS.sky600 : COLORS.indigo600}
                />
                <Text style={styles.statusLabel}>
                  Depolama: {isCloudMode ? 'Firebase Bulut' : 'Cihaz İçi (Kalıcı)'}
                </Text>
              </View>
            </View>
          </View>

          {/* Sound & Ambience Settings */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <Music size={18} color={COLORS.purple600} />
              <Text style={styles.sectionTitle}>Ses ve Ambiyans Ayarları</Text>
            </View>
            <Text style={styles.sectionHint}>
              Kart çevirme efektleri ve her kategoriye özel 18 çevrimdışı ambiyans
              müziğini dilediğiniz gibi yönetebilirsiniz.
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: COLORS.surfaceMuted,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 11,
                borderWidth: 1,
                borderColor: COLORS.borderLight,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Volume2 size={19} color={COLORS.indigo600} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary }}>
                    Efekt Sesleri (Kart, Sekme, Oyun)
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: COLORS.textSubtle }}>
                    Çevirme, sayfa geçişi ve başarı sesleri
                  </Text>
                </View>
              </View>
              <Switch
                value={sfxEnabled}
                onValueChange={() => {
                  hapticSelection();
                  toggleSfx();
                }}
                trackColor={{ false: COLORS.border, true: COLORS.indigo500 }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: COLORS.surfaceMuted,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 11,
                borderWidth: 1,
                borderColor: COLORS.borderLight,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Music size={19} color={COLORS.purple600} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary }}>
                    Kategori Ambiyans Müziği
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: COLORS.textSubtle }}>
                    18 kategoriye özel sakin arka plan sesleri
                  </Text>
                </View>
              </View>
              <Switch
                value={ambientEnabled}
                onValueChange={() => {
                  hapticSelection();
                  toggleAmbient();
                }}
                trackColor={{ false: COLORS.border, true: COLORS.purple600 }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          {/* AI Configuration */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <KeyRound size={18} color={COLORS.indigo600} />
              <Text style={styles.sectionTitle}>Yapay Zeka Bağlantısı</Text>
            </View>
            <Text style={styles.sectionHint}>
              Kart içerikleri, görseller, bilmeceler ve karakter sohbeti için Gemini API
              anahtarınızı veya güvenli sunucu proxy adresinizi girin. Anahtar cihazınızda
              iOS Keychain ile şifreli saklanır.
            </Text>

            <Text style={styles.inputLabel}>Gemini API Anahtarı (Test / Kişisel)</Text>
            <TextInput
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              placeholder="AIza..."
              placeholderTextColor={COLORS.textSubtle}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Güvenli Proxy URL (App Store Yayını İçin Önerilen)
            </Text>
            <TextInput
              value={proxyInput}
              onChangeText={setProxyInput}
              placeholder="https://api.siteniz.com/gemini"
              placeholderTextColor={COLORS.textSubtle}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
            />

            <Pressable
              disabled={saving}
              accessibilityRole="button"
              onPress={handleSave}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
            >
              <CheckCircle2 size={19} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.saveBtnText}>
                {saving ? 'Kaydediliyor...' : 'Ayarları Güvenle Kaydet'}
              </Text>
            </Pressable>
          </View>

          {/* Child Safety & Privacy Policy */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <ShieldCheck size={18} color={COLORS.teal600} />
              <Text style={styles.sectionTitle}>Gizlilik ve Çocuk Güvenliği</Text>
            </View>
            <Text style={styles.policyText}>
              • <Text style={styles.bold}>Reklamsız ve Takipsiz:</Text> Keşif Kütüphanesi
              üçüncü taraf reklam SDK&apos;sı veya kullanıcı takibi (IDFA / ATT) içermez.
            </Text>
            <Text style={styles.policyText}>
              • <Text style={styles.bold}>Yerel Öncelikli Veri:</Text> Öğrenilen tüm
              kelimeler ve kartlar öncelikli olarak cihazınızda yerel olarak saklanır.
              Yedekle/Yükle özelliği ile verileriniz tamamen sizin kontrolünüzdedir.
            </Text>
            <Text style={styles.policyText}>
              • <Text style={styles.bold}>Çocuk Dostu Yapay Zeka Filtresi:</Text> Gemini
              yapay zeka istekleri en sıkı çocuk güvenliği filtreleri (BLOCK_LOW_AND_ABOVE)
              ile çalışır; kişisel veri (isim, konum, fotoğraf) gönderilmez.
            </Text>
            <Text style={styles.policyText}>
              • <Text style={styles.bold}>Ebeveyn Kilidi:</Text> Hassas ayarlar ve hafıza
              sıfırlama işlemleri ebeveyn doğrulaması ile korunur.
            </Text>
          </View>

          <Text style={styles.versionText}>Keşif Kütüphanesi • Sürüm 1.0.0 (iOS)</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  statusRow: {
    gap: 10,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...SHADOWS.sm,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  sectionHint: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.slate700,
    marginTop: 6,
  },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  saveBtn: {
    marginTop: 8,
    backgroundColor: COLORS.indigo500,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.sm,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  policyText: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  bold: {
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSubtle,
    marginTop: 6,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
