import { Tabs } from 'expo-router';
import { Bot, Brain, Database, List, Search } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { hapticSelection } from '../../src/utils/haptics';

interface TabConfig {
  name: string;
  label: string;
  activeBg: string;
  activeColor: string;
  renderIcon: (color: string) => React.ReactNode;
}

const TAB_CONFIGS: TabConfig[] = [
  {
    name: 'index',
    label: 'Keşfet',
    activeBg: COLORS.sky50,
    activeColor: COLORS.sky600,
    renderIcon: (color) => <Search size={22} color={color} strokeWidth={2.3} />,
  },
  {
    name: 'assistant',
    label: 'Asistan',
    activeBg: COLORS.indigo50,
    activeColor: COLORS.indigo600,
    renderIcon: (color) => <Bot size={22} color={color} strokeWidth={2.3} />,
  },
  {
    name: 'workshop',
    label: 'Atölye',
    activeBg: COLORS.fuchsia50,
    activeColor: COLORS.fuchsia600,
    renderIcon: (color) => <Brain size={22} color={color} strokeWidth={2.3} />,
  },
  {
    name: 'memory',
    label: 'Hafıza',
    activeBg: COLORS.blue50,
    activeColor: COLORS.blue600,
    renderIcon: (color) => <Database size={22} color={color} strokeWidth={2.3} />,
  },
  {
    name: 'manage',
    label: 'Yönetim',
    activeBg: COLORS.teal50,
    activeColor: COLORS.teal600,
    renderIcon: (color) => <List size={22} color={color} strokeWidth={2.3} />,
  },
];

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { knownCards, isSaving, stopAudio } = useApp();

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => (
        <View
          style={[
            styles.tabBarOuter,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
        >
          <View style={styles.tabBarInner}>
            {state.routes.map((route, index) => {
              const cfg =
                TAB_CONFIGS.find((t) => t.name === route.name) || TAB_CONFIGS[0];
              const isFocused = state.index === index;
              const color = isFocused ? cfg.activeColor : COLORS.textSubtle;
              const showMemoryDot =
                route.name === 'memory' && knownCards.length > 0 && !isFocused;

              return (
                <Pressable
                  key={route.key}
                  disabled={isSaving}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isFocused, disabled: isSaving }}
                  accessibilityLabel={cfg.label}
                  onPress={() => {
                    hapticSelection();
                    stopAudio();
                    if (!isFocused) {
                      navigateToTab(route.key);
                    }
                  }}
                  style={[
                    styles.tabBtn,
                    isFocused && {
                      backgroundColor: cfg.activeBg,
                      ...SHADOWS.sm,
                    },
                    isSaving && { opacity: 0.5 },
                  ]}
                >
                  {cfg.renderIcon(color)}
                  <Text
                    style={[
                      styles.tabLabel,
                      { color },
                      isFocused && styles.tabLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {cfg.label}
                  </Text>
                  {showMemoryDot && <View style={styles.memoryDot} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="assistant" />
      <Tabs.Screen name="workshop" />
      <Tabs.Screen name="memory" />
      <Tabs.Screen name="manage" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarOuter: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    ...SHADOWS.lg,
  },
  tabBarInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 18,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 5,
  },
  tabLabelActive: {
    fontWeight: '900',
  },
  memoryDot: {
    position: 'absolute',
    top: 7,
    right: 12,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.blue500,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
