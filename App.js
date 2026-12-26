import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, Pressable } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, APP_NAME } from './theme';
import { isConfigured } from './config';
import { supabase } from './supabase';
import { getProfile, updateMyProfile, signOut, deleteMyAccount, setMyPhoto } from './api';
import AuthScreen from './AuthScreen';
import RiderApp from './RiderApp';
import DriverApp from './DriverApp';
import MenuScreen from './MenuScreen';
import { GlassBackground } from './ui';

export default function App() {
  return (
    <SafeAreaProvider>
      {isConfigured ? <Root /> : <Message title="Almost there" text={`${APP_NAME} isn't connected to its server yet.`} />}
    </SafeAreaProvider>
  );
}

function Message({ title, text, action, onAction }) {
  return (
    <GlassBackground style={styles.center}>
      <StatusBar style="light" />
      <Text style={styles.brand}>{APP_NAME}</Text>
      {title ? <Text style={styles.title}>{title}</Text> : <ActivityIndicator color={colors.yellow} style={{ marginTop: 20 }} />}
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {action ? (
        <Pressable onPress={onAction} style={styles.action}>
          <Text style={styles.actionText}>{action}</Text>
        </Pressable>
      ) : null}
    </GlassBackground>
  );
}

async function loadProfileWithRetry(id) {
  for (let i = 0; i < 6; i++) {
    const p = await getProfile(id).catch(() => null);
    if (p) return p;
    await new Promise((r) => setTimeout(r, 800));
  }
  return null;
}

function Root() {
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const [mode, setMode] = useState('rider');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session || null))
      .catch(() => setSession(null));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s || null));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session && session.user ? session.user.id : null;

  const loadProfile = async () => {
    setProfileFailed(false);
    const p = await loadProfileWithRetry(userId);
    if (p) setProfile(p);
    else setProfileFailed(true);
  };

  useEffect(() => {
    setProfile(null);
    setMenuOpen(false);
    setMode('rider');
    if (userId) loadProfile();
  }, [userId]);

  if (session === undefined) return <Message />;
  if (!session) return <AuthScreen />;
  if (profileFailed)
    return (
      <Message
        title="Couldn't load your account"
        text="Check your connection and try again."
        action="Try again"
        onAction={loadProfile}
      />
    );
  if (!profile) return <Message />;
  if (!profile.name)
    return (
      <AuthScreen
        needName
        onSaveName={async (name, photo) => {
          await updateMyProfile(profile.id, { name });
          if (photo) {
            try {
              await setMyPhoto(profile.id, photo.base64);
            } catch (e) {
              Alert.alert('Photo not saved', 'You can add it later from the menu. ' + e.message);
            }
          }
          const p = await getProfile(profile.id);
          setProfile(p || { ...profile, name });
        }}
      />
    );

  const openMenu = () => setMenuOpen(true);

  return (
    <View style={{ flex: 1 }}>
      {mode === 'driver' ? (
        <DriverApp profile={profile} onProfileChanged={setProfile} onOpenMenu={openMenu} />
      ) : (
        <RiderApp profile={profile} onOpenMenu={openMenu} />
      )}
      {menuOpen && (
        <>
          <StatusBar style="light" />
          <MenuScreen
            profile={profile}
            email={session.user.email}
            mode={mode}
            onProfileChanged={setProfile}
            onClose={() => setMenuOpen(false)}
            onSwitchMode={async () => {
              setMenuOpen(false);
              const fresh = await getProfile(profile.id).catch(() => null);
              if (fresh) setProfile(fresh);
              setMode((m) => (m === 'driver' ? 'rider' : 'driver'));
            }}
            onSignOut={async () => {
              setMenuOpen(false);
              if (mode === 'driver') await updateMyProfile(profile.id, { online: false }).catch(() => {});
              await signOut();
            }}
            onDeleteAccount={async () => {
              try {
                await deleteMyAccount();
              } catch (e) {
                Alert.alert('Could not delete account', e.message);
              }
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  brand: { color: colors.white, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  title: { color: colors.yellow, fontSize: 20, fontWeight: '700', marginTop: 18, textAlign: 'center' },
  text: { color: colors.muted, fontSize: 15, marginTop: 8, textAlign: 'center' },
  action: { marginTop: 22, backgroundColor: colors.yellow, borderRadius: 999, paddingHorizontal: 28, paddingVertical: 15 },
  actionText: { color: colors.black, fontWeight: '800', fontSize: 16 },
});
