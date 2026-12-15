import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from './theme';

const variants = {
  primary: { bg: colors.yellow, fg: colors.black },
  dark: { bg: colors.black, fg: colors.yellow },
  light: { bg: colors.surface, fg: colors.black },
  danger: { bg: colors.surface, fg: colors.danger },
};

export function Button({ title, onPress, variant = 'primary', disabled, style, icon }) {
  const v = variants[variant] || variants.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: v.bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={v.fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.btnText, { color: v.fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Sheet({ children }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.handle} />
      {children}
    </View>
  );
}

export function CircleButton({ icon, onPress, style }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.circle, { opacity: pressed ? 0.8 : 1 }, style]}>
      <Ionicons name={icon} size={22} color={colors.black} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 20,
  },
  btnText: { fontSize: 17, fontWeight: '700' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 20,
    paddingTop: 10,
    ...shadow,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginBottom: 14,
  },
  circle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
});
