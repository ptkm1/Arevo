import { SKIP_AUTH_GUARD } from "@/config/authFlags";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/services/supabase/client";
import { Redirect, router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function Index() {
  const { user, loading } = useAuth();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        router.replace("/(tabs)/feed");
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  if (SKIP_AUTH_GUARD) {
    return <Redirect href="/(tabs)/feed" />;
  }

  return user ? (
    <Redirect href="/(tabs)/feed" />
  ) : (
    <Redirect href="/(auth)/login" />
  );
}
