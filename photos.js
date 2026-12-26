import React from 'react';
import { Alert, Image, View, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors } from './theme';
import { avatarUrl } from './api';

// Asks "Take photo / Choose from library" and returns { uri, base64 } or null.
export function pickPhoto({ square = false, selfie = false } = {}) {
  return new Promise((resolve) => {
    const launch = async (fromCamera) => {
      try {
        const perm = fromCamera
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            fromCamera ? 'Camera access needed' : 'Photo access needed',
            'Turn it on for Ridely in Settings to add this photo.'
          );
          return resolve(null);
        }
        const opts = {
          mediaTypes: ['images'],
          quality: 0.6,
          base64: true,
          allowsEditing: square,
          aspect: square ? [1, 1] : undefined,
          cameraType: selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
        };
        const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
        if (res.canceled || !res.assets || !res.assets[0] || !res.assets[0].base64) return resolve(null);
        resolve({ uri: res.assets[0].uri, base64: res.assets[0].base64 });
      } catch (e) {
        Alert.alert('Could not add photo', e.message);
        resolve(null);
      }
    };
    Alert.alert('Add a photo', '', [
      { text: 'Take photo', onPress: () => setTimeout(() => launch(true), 450) },
      { text: 'Choose from library', onPress: () => setTimeout(() => launch(false), 450) },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}

// Round profile picture, or the first letter of the name when there's no photo.
export function Avatar({ path, uri, name, size = 54, dark = true, style }) {
  const src = uri || avatarUrl(path);
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (src) return <Image source={{ uri: src }} style={[box, style]} />;
  return (
    <View
      style={[
        box,
        { backgroundColor: dark ? colors.black : colors.yellow, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
    >
      <Text style={{ color: dark ? colors.yellow : colors.black, fontWeight: '800', fontSize: size * 0.4 }}>
        {(name || '?').trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}
