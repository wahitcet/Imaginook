import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { AppStoreProvider } from '@/store/AppStore';
import { CodeStoreProvider } from '@/store/CodeStore';
import { QuestWatcher } from '@/quests/QuestWatcher';
import { TokenWatcher } from '@/arcade/TokenWatcher';
import { SongStoreProvider } from '@/store/SongStore';
import { StoryStoreProvider } from '@/store/StoryStore';
import { colors } from '@/theme';
import { TourOverlay } from '@/tour/TourOverlay';
import { TourProvider } from '@/tour/TourProvider';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });

  // Keep the splash screen until the font is ready, so text never jumps between fonts.
  if (!fontsLoaded) return null;

  return (
    <AppStoreProvider>
      <StoryStoreProvider>
        <SongStoreProvider>
          <CodeStoreProvider>
            <TourProvider>
              <View style={{ flex: 1 }}>
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />
                <QuestWatcher />
                <TokenWatcher />
                <TourOverlay />
              </View>
            </TourProvider>
          </CodeStoreProvider>
        </SongStoreProvider>
      </StoryStoreProvider>
    </AppStoreProvider>
  );
}
