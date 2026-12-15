import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';
import { Sheet, Button } from './ui';

export default function SearchingSheet({ typeName, onCancel }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }));
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Sheet>
      <View style={styles.center}>
        <View style={styles.pulseWrap}>
          <Animated.View
            style={[
              styles.ring,
              {
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.7] }) }],
              },
            ]}
          />
          <View style={styles.core}>
            <Ionicons name="car-sport" size={28} color={colors.yellow} />
          </View>
        </View>
        <Text style={styles.title}>Finding your driver</Text>
        <Text style={styles.sub}>Matching you with a nearby {typeName}…</Text>
      </View>
      <Button title="Cancel request" variant="light" onPress={onCancel} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: 12, marginBottom: 12 },
  pulseWrap: { width: 110, height: 110, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  ring: { position: 'absolute', width: 110, height: 110, borderRadius: 55, backgroundColor: colors.yellow },
  core: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.black },
  sub: { fontSize: 15, color: colors.gray, marginTop: 6 },
});
