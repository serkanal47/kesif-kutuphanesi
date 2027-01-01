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
  renderIcon: (color: string, active: boolean) => React.ReactNode;
}

const TAB_CONFIGS: TabConfig[] = [
  {
    name: 'index',
    label: 'Keşfet',
    activeBg: COLORS.sky50,
    activeColor: COLORS.sky600,
    renderIcon: (color, active) => (
      <Search size={21} color={color} strokeWidth={active ? 2.6 : 2.1} />
    ),
  },
  {
    name: 'assistant',
    label: 'Asistan',
    activeBg: COLORS.indigo50,
    activeColor: COLORS.indigo600,
    renderIcon: (color, active) => (
      <Bot size={21} color={color} strokeWidth={active ? 2.6 : 2.1} />
    ),
  },
  {
    name: 'workshop',
    label: 'Atölye',
    activeBg: COLORS.fuchsia50,
    activeColor: COLORS.fuchsia600,
    renderIcon: (color, active) => (
      <Brain size={21} color={color} strokeWidth={active ? 2.6 : 2.1} />
    ),
  },
  {
    name: 'memory',
    label: 'Hafıza',
    activeBg: COLORS.blue50,
    activeColor: COLORS.blue600,
    renderIcon: (color, active) => (
      <Database size={21} color={color} strokeWidth={active ? 2.6 : 2.1} />
    ),
  },
  {
    name: 'manage',
    label: 'Yönetim',
    activeBg: COLORS.teal50,
    activeColor: COLORS.teal600,
    renderIcon: (color, active) => (
      <List size={21} color={color} strokeWidth={active ? 2.6 : 2.1} />
    ),
  },
];

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { knownCards, isSaving, stopAudio, playSfx } = useApp();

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
              const showMemoryCount =
                route.name === 'memory' && knownCards.length > 0;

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
                      playSfx('tab_switch');
                      navigateToTab(route.key);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.tabBtn,
                    isFocused && {
                      backgroundColor: cfg.activeBg,
                    },
                    pressed && styles.tabPressed,
                    isSaving && { opacity: 0.5 },
                  ]}
                >
                  {isFocused && (
                    <View
                      style={[
                        styles.activeTopIndicator,
                        { backgroundColor: cfg.activeColor },
                      ]}
                    />
                  )}
                  {cfg.renderIcon(color, isFocused)}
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
                  {showMemoryCount && (
                    <View
                      style={[
                        styles.memoryBadge,
                        isFocused && { backgroundColor: cfg.activeColor },
                      ]}
                    >
                      <Text style={styles.memoryBadgeText}>
                        {knownCards.length > 99 ? '99+' : knownCards.length}
                      </Text>
                    </View>
                  )}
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
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 7,
    ...SHADOWS.lg,
  },
  tabBarInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    gap: 5,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 9,
    paddingBottom: 8,
    borderRadius: 18,
    position: 'relative',
    overflow: 'visible',
  },
  tabPressed: {
    transform: [{ scale: 0.94 }],
  },
  activeTopIndicator: {
    position: 'absolute',
    top: 0,
    width: 22,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  tabLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.45,
    marginTop: 4,
  },
  tabLabelActive: {
    fontWeight: '900',
  },
  memoryBadge: {
    position: 'absolute',
    top: 4,
    right: 6,
    minWidth: 18,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: COLORS.blue500,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoryBadgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '900',
  },
});
