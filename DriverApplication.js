import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  Pressable,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { colors, radius } from './theme';
import { Button } from './ui';
import { uploadImage, submitDriverApplication } from './api';

// "MM/DD/YYYY" as the person types
function formatDateInput(t) {
  const d = t.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return d.slice(0, 2) + '/' + d.slice(2);
  return d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
}

// "MM/DD/YYYY" -> "YYYY-MM-DD", or null if it isn't a real date
function toIsoDate(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!m) return null;
  const mm = Number(m[1]);
  const dd = Number(m[2]);
  const yy = Number(m[3]);
  const dt = new Date(yy, mm - 1, dd);
  if (dt.getFullYear() !== yy || dt.getMonth() !== mm - 1 || dt.getDate() !== dd) return null;
  return `${m[3]}-${m[1]}-${m[2]}`;
}

function ageOn(isoDob) {
  const [y, m, d] = isoDob.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
}

async function pickPhoto({ square = false, selfie = false } = {}) {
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

function Field({ label, hint, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} {...props} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function PhotoTile({ label, photo, onPick }) {
  return (
    <Pressable onPress={onPick} style={[styles.tile, photo && styles.tileDone]}>
      {photo ? (
        <Image source={{ uri: photo.uri }} style={styles.tileImg} />
      ) : (
        <View style={styles.tileEmpty}>
          <Ionicons name="camera" size={26} color={colors.black} />
        </View>
      )}
      <View style={styles.tileFoot}>
        <Ionicons name={photo ? 'checkmark-circle' : 'add-circle-outline'} size={16} color={colors.black} />
        <Text style={styles.tileText} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function Section({ n, title, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.num}>
          <Text style={styles.numText}>{n}</Text>
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function DriverApplication({ profile, onDone, onOpenMenu }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({
    legalName: '',
    phone: '',
    dob: '',
    licenseNumber: '',
    licenseState: 'WA',
    licenseExpiry: '',
    vehicleYear: '',
    make: profile.car_make || '',
    color: profile.car_color || '',
    plate: profile.plate || '',
  });
  const [photos, setPhotos] = useState({ avatar: null, licenseFront: null, licenseBack: null, registration: null, insurance: null });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');

  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const pick = (k, opts) => async () => {
    const p = await pickPhoto(opts);
    if (p) setPhotos((s) => ({ ...s, [k]: p }));
  };

  const problems = () => {
    const list = [];
    if (!photos.avatar) list.push('Add a profile photo');
    if (f.legalName.trim().split(/\s+/).length < 2) list.push('Enter your full legal name');
    if (f.phone.replace(/\D/g, '').length < 10) list.push('Enter your phone number');
    const dob = toIsoDate(f.dob);
    if (!dob) list.push('Enter your date of birth as MM/DD/YYYY');
    else if (ageOn(dob) < 21) list.push('Drivers must be at least 21');
    if (f.licenseNumber.trim().length < 4) list.push("Enter your driver's license number");
    if (f.licenseState.trim().length !== 2) list.push('Enter the 2-letter state on your license');
    const exp = toIsoDate(f.licenseExpiry);
    if (!exp) list.push('Enter the license expiration as MM/DD/YYYY');
    else if (new Date(exp) < new Date()) list.push('Your license has expired');
    if (!photos.licenseFront || !photos.licenseBack) list.push('Add both sides of your license');
    const yr = Number(f.vehicleYear);
    const now = new Date().getFullYear();
    if (!yr || yr < now - 20 || yr > now + 1) list.push('Enter your vehicle year');
    if (f.make.trim().length < 3) list.push('Enter your car make and model');
    if (f.color.trim().length < 3) list.push('Enter your car color');
    if (f.plate.trim().length < 3) list.push('Enter your license plate');
    if (!photos.registration) list.push('Add your vehicle registration');
    if (!photos.insurance) list.push('Add your insurance card');
    if (!consent) list.push('Agree to the background check');
    return list;
  };

  const submit = async () => {
    const list = problems();
    if (list.length) {
      Alert.alert('Almost there', list.join('\n'));
      return;
    }
    setBusy(true);
    try {
      const id = profile.id;
      const stamp = Date.now();
      setProgress('Uploading profile photo…');
      const avatarPath = await uploadImage('avatars', `${id}/avatar-${stamp}.jpg`, photos.avatar.base64);
      setProgress('Uploading license…');
      const licenseFrontPath = await uploadImage('driver-docs', `${id}/license-front-${stamp}.jpg`, photos.licenseFront.base64);
      const licenseBackPath = await uploadImage('driver-docs', `${id}/license-back-${stamp}.jpg`, photos.licenseBack.base64);
      setProgress('Uploading vehicle documents…');
      const registrationPath = await uploadImage('driver-docs', `${id}/registration-${stamp}.jpg`, photos.registration.base64);
      const insurancePath = await uploadImage('driver-docs', `${id}/insurance-${stamp}.jpg`, photos.insurance.base64);
      setProgress('Sending your application…');
      await submitDriverApplication({
        legalName: f.legalName.trim(),
        phone: f.phone.trim(),
        dob: toIsoDate(f.dob),
        licenseNumber: f.licenseNumber.trim(),
        licenseState: f.licenseState.trim(),
        licenseExpiry: toIsoDate(f.licenseExpiry),
        vehicleYear: Number(f.vehicleYear),
        make: f.make.trim(),
        color: f.color.trim(),
        plate: f.plate.trim(),
        avatarPath,
        licenseFrontPath,
        licenseBackPath,
        registrationPath,
        insurancePath,
        consent,
      });
      await onDone();
    } catch (e) {
      Alert.alert('Could not submit', e.message);
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
          <Pressable onPress={onOpenMenu} hitSlop={12}>
            <Ionicons name="menu" size={28} color={colors.white} />
          </Pressable>
          <Text style={styles.title}>Drive with Ridely</Text>
          <Text style={styles.sub}>
            Keep 85% of every fare, plus 100% of tips. Takes about 5 minutes. Have your license, registration and insurance card ready.
          </Text>
        </View>

        <View style={{ padding: 20 }}>
          <Section n="1" title="Profile photo">
            <Text style={styles.note}>Riders see this photo so they know it's you. Use a clear photo of your face, no sunglasses.</Text>
            <Pressable onPress={pick('avatar', { square: true, selfie: true })} style={styles.avatarWrap}>
              {photos.avatar ? (
                <Image source={{ uri: photos.avatar.uri }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarEmpty]}>
                  <Ionicons name="person" size={44} color={colors.muted} />
                </View>
              )}
              <View style={styles.avatarBadge}>
                <Ionicons name="camera" size={16} color={colors.black} />
              </View>
            </Pressable>
          </Section>

          <Section n="2" title="About you">
            <Field label="Full legal name" placeholder="As shown on your license" value={f.legalName} onChangeText={set('legalName')} autoCapitalize="words" textContentType="name" />
            <Field label="Mobile phone" placeholder="(206) 555-0123" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" textContentType="telephoneNumber" />
            <Field label="Date of birth" placeholder="MM/DD/YYYY" value={f.dob} onChangeText={(t) => set('dob')(formatDateInput(t))} keyboardType="number-pad" hint="You must be 21 or older to drive." />
          </Section>

          <Section n="3" title="Driver's license">
            <Field label="License number" placeholder="WDL…" value={f.licenseNumber} onChangeText={set('licenseNumber')} autoCapitalize="characters" autoCorrect={false} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 90 }}>
                <Field label="State" placeholder="WA" value={f.licenseState} onChangeText={(t) => set('licenseState')(t.toUpperCase().slice(0, 2))} autoCapitalize="characters" maxLength={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Expires" placeholder="MM/DD/YYYY" value={f.licenseExpiry} onChangeText={(t) => set('licenseExpiry')(formatDateInput(t))} keyboardType="number-pad" />
              </View>
            </View>
            <View style={styles.tiles}>
              <PhotoTile label="Front of license" photo={photos.licenseFront} onPick={pick('licenseFront')} />
              <PhotoTile label="Back of license" photo={photos.licenseBack} onPick={pick('licenseBack')} />
            </View>
          </Section>

          <Section n="4" title="Your vehicle">
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 90 }}>
                <Field label="Year" placeholder="2020" value={f.vehicleYear} onChangeText={(t) => set('vehicleYear')(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Make and model" placeholder="Toyota Camry" value={f.make} onChangeText={set('make')} autoCapitalize="words" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field label="Color" placeholder="Black" value={f.color} onChangeText={set('color')} autoCapitalize="words" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="License plate" placeholder="ABC1234" value={f.plate} onChangeText={(t) => set('plate')(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} />
              </View>
            </View>
            <View style={styles.tiles}>
              <PhotoTile label="Registration" photo={photos.registration} onPick={pick('registration')} />
              <PhotoTile label="Insurance card" photo={photos.insurance} onPick={pick('insurance')} />
            </View>
          </Section>

          <Section n="5" title="Background check">
            <Pressable onPress={() => setConsent((c) => !c)} style={styles.consent}>
              <Ionicons name={consent ? 'checkbox' : 'square-outline'} size={26} color={colors.black} />
              <Text style={styles.consentText}>
                I agree that Ridely may run a background check and a driving record check before approving me, and I confirm my information is true.
              </Text>
            </Pressable>
          </Section>

          <Text style={styles.privacy}>
            <Ionicons name="lock-closed" size={13} color={colors.gray} /> Your license, registration, insurance and personal details are private. Only you and Ridely's review team can see them. Riders only see your first name, photo and car.
          </Text>

          {progress ? <Text style={styles.progress}>{progress}</Text> : null}
          <Button title={busy ? 'Submitting…' : 'Submit application'} disabled={busy} onPress={submit} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  head: { backgroundColor: colors.black, paddingHorizontal: 20, paddingBottom: 26 },
  title: { color: colors.white, fontSize: 30, fontWeight: '800', marginTop: 18 },
  sub: { color: colors.yellow, fontSize: 15, marginTop: 8, lineHeight: 21 },
  section: { marginBottom: 22 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  numText: { fontWeight: '800', color: colors.black },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: colors.black },
  note: { fontSize: 14, color: colors.gray, marginBottom: 12, lineHeight: 19 },
  label: { fontSize: 14, fontWeight: '700', color: colors.black, marginBottom: 6 },
  input: { height: 50, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: 14, fontSize: 16, color: colors.black },
  hint: { fontSize: 12, color: colors.gray, marginTop: 4 },
  avatarWrap: { alignSelf: 'center' },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  avatarEmpty: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed' },
  avatarBadge: { position: 'absolute', right: 2, bottom: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white },
  tiles: { flexDirection: 'row', gap: 12, marginTop: 4 },
  tile: { flex: 1, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', overflow: 'hidden' },
  tileDone: { borderColor: colors.black, borderStyle: 'solid' },
  tileEmpty: { height: 90, backgroundColor: colors.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  tileImg: { height: 90, width: '100%' },
  tileFoot: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8 },
  tileText: { fontSize: 13, fontWeight: '700', color: colors.black, flex: 1 },
  consent: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.surface, borderRadius: radius.md, padding: 14 },
  consentText: { flex: 1, fontSize: 14, color: colors.ink, lineHeight: 20 },
  privacy: { fontSize: 13, color: colors.gray, lineHeight: 18, marginBottom: 16 },
  progress: { textAlign: 'center', fontWeight: '700', color: colors.black, marginBottom: 10 },
});
