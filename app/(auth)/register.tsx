import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/ui/ThemeProvider';

export default function RegisterScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(auth)/login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { signUp, signInWithGoogle } = useAuth();

  const handleRegister = async () => {
    if (!nome || !email || !password) {
      Alert.alert('Erro', 'Preencha nome, email e senha');
      return;
    }
    setIsLoading(true);
    const { error } = await signUp(email, password, nome);
    setIsLoading(false);
    if (error) {
      Alert.alert('Erro', error.message ?? 'Não foi possível cadastrar');
    } else {
      router.replace('/(tabs)/feed');
    }
  };

  const handleGoogle = async () => {
    setIsLoading(true);
    const { error } = await signInWithGoogle();
    setIsLoading(false);
    if (error) {
      Alert.alert('Erro', 'Falha no login com Google');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.container]}
      >
      <View style={styles.content}>
        <ScreenTitle
          title="Criar conta"
          subtitle="Preencha seus dados para começar"
          align="left"
          onBackPress={onBackPress}
        />

        <View style={styles.form}>
          <TextInput
            style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]}
            placeholder="Nome"
            placeholderTextColor={tokens.colors.textMuted}
            value={nome}
            onChangeText={setNome}
          />
          <TextInput
            style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]}
            placeholder="Email"
            placeholderTextColor={tokens.colors.textMuted}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]}
            placeholder="Senha"
            placeholderTextColor={tokens.colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
          />

          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.button, { backgroundColor: tokens.colors.primary }, isLoading && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={tokens.colors.bg} />
            ) : (
              <Text style={[styles.buttonText, { color: tokens.colors.bg }]}>Criar conta</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} style={[styles.secondaryButton, { borderColor: tokens.colors.primary }]} onPress={handleGoogle}>
            <Text style={[styles.secondaryButtonText, { color: tokens.colors.primary }]}>Criar com Google</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkButton} onPress={() => router.replace('/(auth)/login')}>
            <Text style={[styles.linkText, { color: tokens.colors.primary }]}>Já tenho conta</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => Linking.openURL('https://arevo.app.br/politica-privacidade')}
          >
            <Text style={[styles.linkText, { color: tokens.colors.primary }]}>Política de Privacidade</Text>
          </TouchableOpacity>
        </View>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  form: {
    width: '100%',
  },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  button: {
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#1E3A8A',
    fontSize: 16,
    fontWeight: '600',
  },
  linkButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  linkText: {
    color: '#1E3A8A',
    fontSize: 14,
  },
});
