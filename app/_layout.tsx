import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppHeader } from '../src/components/AppHeader';
import { ConfirmModal } from '../src/components/ConfirmModal';
import { ImportPreviewModal } from '../src/components/ImportPreviewModal';
import { ParentalGateModal } from '../src/components/ParentalGateModal';
import { ProfileModal } from '../src/components/ProfileModal';
import { SettingsPrivacyModal } from '../src/components/SettingsPrivacyModal';
import { ToastBanner } from '../src/components/ToastBanner';
import { COLORS } from '../src/constants/theme';
import { AppProvider, useApp } from '../src/context/AppContext';

const RootShell: React.FC = () => {
  const { showConfirmReset, setShowConfirmReset, resetAllMemory } = useApp();

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <AppHeader />
      <View style={styles.content}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </View>

      <ToastBanner />
      <ProfileModal />
      <ImportPreviewModal />
      <ParentalGateModal />
      <SettingsPrivacyModal />
      <ConfirmModal
        visible={showConfirmReset}
        title="Hafızayı Boşalt"
        description="Öğrendiğin tüm kelimeler ve ürettiğin özel kartlar silinecek. Emin misin?"
        confirmLabel="Evet, Sil"
        cancelLabel="İptal"
        tone="danger"
        onConfirm={resetAllMemory}
        onCancel={() => setShowConfirmReset(false)}
      />
    </View>
  );
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
  },
});
