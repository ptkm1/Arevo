import React from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUserProfile } from '@/hooks/useUserProfile';
import { router } from 'expo-router';
import { User, HelpCircle, LogOut, ChevronRight, Bell, Newspaper } from 'lucide-react-native';
import { useTheme } from '@/ui/ThemeProvider';

export default function ProfileTabScreen(): JSX.Element {
  const { user, signOut } = useAuth();
  const { data: profile, isLoading } = useUserProfile();
  const { tokens } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: tokens.colors.bg }]}><ActivityIndicator size="large" color={tokens.colors.primary} /></View>
    );
  }

  const displayName = (profile?.nome || user?.email?.split('@')[0] || 'Usuário');
  const initials = displayName.charAt(0).toUpperCase();
  const avatarUrl = profile?.avatar_url || '';

  async function handleLogout() {
    try {
      await signOut();
      await AsyncStorage.multiRemove(['rememberMe', 'notifEnabled', 'marketingEnabled']);
      router.replace('/(auth)/login');
    } catch {
      router.replace('/(auth)/login');
    }
  }


  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScrollView contentContainerStyle={[styles.container]}> 
        <View style={[styles.profileCard, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }]}>
          <View style={styles.cardRow}>
            <View style={[styles.avatar, { backgroundColor: tokens.colors.primary }] }>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Text style={[styles.avatarText, { color: tokens.colors.bg }]}>{initials}</Text>
              )}
            </View>
            <View style={styles.cardCol}>
              <Text style={[styles.userName, { color: tokens.colors.textStrong }]}>{displayName}</Text>
              <Text style={[styles.userEmail, { color: tokens.colors.textMuted }]}>{user?.email ?? ''}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }]}>
          <TouchableOpacity activeOpacity={0.85} style={styles.menuItem} onPress={() => router.push('/(protected)/notifications')}>
            <View style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <Bell color={tokens.colors.primary} size={18} />
                <Text style={[styles.menuItemText, { color: tokens.colors.textStrong }]}>Notificações</Text>
              </View>
              <ChevronRight color={tokens.colors.textMuted} size={18} />
            </View>
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity activeOpacity={0.85} style={styles.menuItem} onPress={() => router.push('/(tabs)/feed')}>
            <View style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <Newspaper color={tokens.colors.primary} size={18} />
                <Text style={[styles.menuItemText, { color: tokens.colors.textStrong }]}>Feed da comunidade</Text>
              </View>
              <ChevronRight color={tokens.colors.textMuted} size={18} />
            </View>
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity activeOpacity={0.85} style={styles.menuItem} onPress={() => router.push('/(protected)/profile?edit=1')}>
            <View style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <User color={tokens.colors.primary} size={18} />
                <Text style={[styles.menuItemText, { color: tokens.colors.textStrong }]}>Meu Perfil</Text>
              </View>
              <ChevronRight color={tokens.colors.textMuted} size={18} />
            </View>
          </TouchableOpacity>
          <View style={styles.divider} />
          
          <TouchableOpacity activeOpacity={0.85} style={styles.menuItem} onPress={() => router.push('/(protected)/help')}>
            <View style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <HelpCircle color={tokens.colors.primary} size={18} />
                <Text style={[styles.menuItemText, { color: tokens.colors.textStrong }]}>Ajuda</Text>
              </View>
              <ChevronRight color={tokens.colors.textMuted} size={18} />
            </View>
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity activeOpacity={0.85} style={styles.menuItem} onPress={handleLogout}>
            <View style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <LogOut color={tokens.colors.danger} size={18} />
                <Text style={[styles.menuItemText, { color: tokens.colors.danger }]}>Sair</Text>
              </View>
              <ChevronRight color={'#FCA5A5'} size={18} />
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#FFFFFF', padding: 20, gap: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' },
  profileCard: { borderRadius: 14, padding: 16, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardCol: { flex: 1 },
  
  card: { borderRadius: 14, padding: 16, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 1, gap: 12 },
  
  avatar: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontWeight: '600' },
  avatarImage: { width: 64, height: 64, borderRadius: 32 },
  userName: { fontSize: 18, fontWeight: '700' },
  userEmail: { fontSize: 13 },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 8 },
  menuItem: { paddingVertical: 14 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuItemText: { fontSize: 16 },
  
});
