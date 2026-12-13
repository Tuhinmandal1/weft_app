import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Archivo_400Regular, Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold, Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { ThemeProvider, useTheme } from './src/theme';
import { SessionProvider, useSession } from './src/session';
import { Navigator } from './src/nav';
import { T, ToastProvider } from './src/components/ui';
import Welcome from './src/screens/Welcome';
import Signup from './src/screens/Signup';
import Login from './src/screens/Login';
import Otp from './src/screens/Otp';
import Home from './src/screens/Home';
import Profile from './src/screens/Profile';
import Settings from './src/screens/Settings';
import Connect from './src/screens/Connect';
import { Braid } from './src/components/Braid';

SplashScreen.preventAutoHideAsync().catch(() => {});

const screens = { welcome: Welcome, signup: Signup, login: Login, otp: Otp, home: Home, profile: Profile, settings: Settings, connect: Connect };

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { crashed: boolean }> {
  state = { crashed: false };
  static getDerivedStateFromError() { return { crashed: true }; }
  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: '#ECEAF6', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 }}>
        <T kind="title" color="#1B1735" style={{ textAlign: 'center' }}>Something went wrong</T>
        <T kind="body" color="#5A5777" style={{ textAlign: 'center' }}>Weft ran into an unexpected error. Tap below to reload.</T>
        <Pressable
          onPress={() => this.setState({ crashed: false })}
          style={{ backgroundColor: '#D6FF3D', borderWidth: 2, borderColor: '#1B1735', paddingHorizontal: 22, paddingVertical: 14, borderRadius: 4 }}
        >
          <T kind="body" color="#1B1735" style={{ fontWeight: '700' }}>Reload Weft</T>
        </Pressable>
      </View>
    );
  }
}

function Root() {
  const { p, dark } = useTheme();
  const { status } = useSession();
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: p.ground }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ToastProvider top={ins.top}>
        {status === 'loading' ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Braid width={220} height={70} wave={80} />
          </View>
        ) : (
          <Navigator key={status} initial={status === 'in' ? 'home' : 'welcome'} screens={screens} />
        )}
      </ToastProvider>
    </View>
  );
}

export default function App() {
  const [ready, fontError] = useFonts({ Archivo_400Regular, Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold, Archivo_800ExtraBold, JetBrainsMono_500Medium, JetBrainsMono_700Bold });
  const loaded = ready || !!fontError;
  useEffect(() => { if (loaded) SplashScreen.hideAsync().catch(() => {}); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <SessionProvider>
            <Root />
          </SessionProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
