import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { SKIP_AUTH_GUARD } from '@/config/authFlags';
import { useAuth } from '@/hooks/useAuth';

export default function ProtectedLayout(): JSX.Element {
  const { user, loading } = useAuth();

  if (!SKIP_AUTH_GUARD) {
    if (loading) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#1E3A8A" />
        </View>
      );
    }
    if (!user) {
      return <Redirect href="/(auth)/login" />;
    }
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    />
  );
}


