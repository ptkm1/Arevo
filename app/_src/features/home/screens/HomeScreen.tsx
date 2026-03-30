import { ScrollView, StyleSheet, View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/ui/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';
import { useUserProfile } from '@/hooks/useUserProfile';
import { Bell } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { HeroSection } from '../components/HeroSection/HeroSection';
import { ArenaSearchSection } from '../components/ArenaSearchSection';
import { AgendaHighlights } from '../components/AgendaHighlights';

export default function HomeScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { user } = useAuth();
  const { data: profile } = useUserProfile();
  const router = useRouter();
  const displayName = (profile?.nome || user?.email?.split('@')[0] || 'Usuário');
  const initials = displayName.charAt(0).toUpperCase();
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: tokens.colors.bg }]}>
      <ScrollView contentContainerStyle={[styles.scrollContent, { backgroundColor: tokens.colors.bg }]} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { backgroundColor: tokens.colors.bg }] }>
          <View>
            <Text style={[styles.greetingTitle, { color: tokens.colors.textStrong }]}>Bem-vindo, {displayName}!</Text>
            <Text style={[styles.greetingSubtitle, { color: tokens.colors.text }]}>Descubra arenas e campeonatos</Text>
          </View>
          <View style={[styles.headerRight]}>
            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              style={[styles.iconButton]}
              android_ripple={{ color: tokens.colors.bgSoft, borderless: true }}
            >
              <View style={[styles.avatar, { backgroundColor: tokens.colors.primary }]}>
                <Text style={[styles.avatarText, { color: tokens.colors.bg }]}>{initials}</Text>
              </View>
            </Pressable>
            <Pressable
              onPress={() => router.push('/(protected)/notifications')}
              style={[styles.iconButton]}
              android_ripple={{ color: tokens.colors.bgSoft, borderless: true }}
            >
              <Bell color={tokens.colors.textMuted} size={20} />
            </Pressable>
          </View>
        </View>
        <HeroSection />
        <View style={styles.sectionSpacing}>
          <ArenaSearchSection limit={6} enableSearch showSeeAllLink />
        </View>
        <AgendaHighlights />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  greetingSubtitle: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionSpacing: {
    marginTop: 24,
  },
});
