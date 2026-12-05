import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppStoreProvider } from '@/store/AppStore';
import { CodeStoreProvider } from '@/store/CodeStore';
import { QuestWatcher } from '@/quests/QuestWatcher';
import { SongStoreProvider } from '@/store/SongStore';
import { StoryStoreProvider } from '@/store/StoryStore';
import { colors } from '@/theme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });

  // Keep the splash screen until the font is ready, so text never jumps between fonts.
  if (!fontsLoaded) return null;

  return (
    <AppStoreProvider>
      <StoryStoreProvider>
        <SongStoreProvider>
          <CodeStoreProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />
            <QuestWatcher />
          </CodeStoreProvider>
        </SongStoreProvider>
      </StoryStoreProvider>
    </AppStoreProvider>
  );
}
