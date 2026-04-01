import { Tabs } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { Home, User, LogIn, MapPin, CalendarDays, Trophy, Newspaper } from 'lucide-react-native';
import { useTheme } from '@/ui/ThemeProvider';

export default function TabLayout(): JSX.Element {
  const { user } = useAuth();
  const { tokens } = useTheme();

  return (
    <Tabs
      initialRouteName="feed"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.colors.primary,
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: {
          backgroundColor: tokens.colors.bg,
          borderTopWidth: 1,
          borderTopColor: tokens.colors.stroke,
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowOffset: { width: 0, height: -2 },
          shadowRadius: 8,
          elevation: 8,
        },
      }}
    >
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, size }) => (
            <Newspaper size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="home"
        options={{
          title: 'Início',
          tabBarIcon: ({ color, size }) => (
            <Home size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="arenas"
        options={{
          title: 'Arenas',
          tabBarIcon: ({ color, size }) => (
            <MapPin size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="aulas"
        options={{
          title: 'Aulas',
          tabBarIcon: ({ color, size }) => (
            <CalendarDays size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="campeonatos"
        options={{
          title: 'Campeonatos',
          tabBarIcon: ({ color, size }) => (
            <Trophy size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: user ? 'Perfil' : 'Entrar',
          tabBarIcon: ({ color, size }) =>
            user ? (
              <User size={size} color={color} />
            ) : (
              <LogIn size={size} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}
