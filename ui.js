import React, { useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, float, glass } from './theme';

export const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
export const select = () => Haptics.selectionAsync().catch(() => {});

const variants = {
  primary: { bg: colors.yellow, fg: colors.black },
  dark: { bg: colors.black, fg: colors.white },
  light: { bg: colors.surface, fg: colors.black },
  danger: { bg: '#FFF0EF', fg: colors.danger },
};

// Springy press feedback
function usePress() {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return { scale, onPressIn: () => to(0.97), onPressOut: () => to(1) };
}

export function Button({ title, onPress, variant = 'primary', disabled, style, icon }) {
  const v = variants[variant] || variants.primary;
  const p = usePress();
  return (
    <Animated.View style={[{ transform: [{ scale: p.scale }] }, style && { marginTop: style.marginTop, marginBottom: style.marginBottom }]}>
      <Pressable
        onPress={() => {
          tap();
          onPress && onPress();
        }}
        onPressIn={p.onPressIn}
        onPressOut={p.onPressOut}
        disabled={disabled}
        style={[styles.btn, { backgroundColor: v.bg, opacity: disabled ? 0.38 : 1 }, style, { marginTop: 0, marginBottom: 0 }]}
      >
        {icon ? <Ionicons name={icon} size={19} color={v.fg} style={{ marginRight: 8 }} /> : null}
        <Text style={[styles.btnText, { color: v.fg }]}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

// Frosted-glass panel that floats over the map
export function Sheet({ children, style }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }, style]}>
      <View style={styles.sheetGlass} pointerEvents="none">
        <BlurView intensity={90} tint="light" style={StyleSheet.absoluteFill} />
        <View style={styles.sheetTint} />
      </View>
      <View style={styles.handle} />
      {children}
    </View>
  );
}

// Dark background with soft glowing yellow and amber light, blurred
export function GlassBackground({ style, children }) {
  return (
    <View style={[styles.bg, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[styles.blob, { width: 340, height: 340, top: -110, left: -120, backgroundColor: glass.glowYellow, opacity: 0.6 }]} />
        <View style={[styles.blob, { width: 300, height: 300, top: 140, right: -150, backgroundColor: glass.glowAmber, opacity: 0.5 }]} />
        <View style={[styles.blob, { width: 260, height: 260, bottom: -90, left: 10, backgroundColor: glass.glowCream, opacity: 0.22 }]} />
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill} />
      </View>
      {children}
    </View>
  );
}

// Frosted card for dark glass screens
export function GlassCard({ children, style }) {
  return (
    <View style={[styles.glassCard, style]}>
      <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
      {children}
    </View>
  );
}

// Frosted-glass round button that floats over the map
export function CircleButton({ icon, onPress, style }) {
  const p = usePress();
  return (
    <Animated.View style={[styles.circleWrap, { transform: [{ scale: p.scale }] }, style]}>
      <Pressable
        onPress={() => {
          tap();
          onPress && onPress();
        }}
        onPressIn={p.onPressIn}
        onPressOut={p.onPressOut}
      >
        <BlurView intensity={70} tint="light" style={styles.circle}>
          <Ionicons name={icon} size={22} color={colors.black} />
        </BlurView>
      </Pressable>
    </Animated.View>
  );
}

export function Chip({ icon, label, onPress, active }) {
  return (
    <Pressable
      onPress={() => {
        select();
        onPress && onPress();
      }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.7 }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={active ? colors.yellow : colors.black} /> : null}
      <Text style={[styles.chipText, active && { color: colors.white }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 22,
  },
  btnText: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 20,
    paddingTop: 8,
    ...shadow,
  },
  sheetGlass: {
    ...StyleSheet.absoluteFillObject,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: glass.lightBorder,
  },
  sheetTint: { ...StyleSheet.absoluteFillObject, backgroundColor: glass.lightFill },
  bg: { backgroundColor: colors.black, overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999 },
  glassCard: {
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: glass.darkBorder,
    backgroundColor: glass.darkFill,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(60,60,67,0.3)',
    marginBottom: 16,
  },
  circleWrap: { borderRadius: 24, ...float },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    maxWidth: 200,
  },
  chipActive: { backgroundColor: colors.black },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.black },
});
