import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/hooks/useAuth';
 
import { supabase } from '@/services/supabase/client';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { StyleSheet } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '@/ui/ThemeProvider';
import { LinearGradient } from 'expo-linear-gradient';

export default function LoginScreen() {
  const { tokens } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const { signIn } = useAuth();

  useEffect(() => {
    AsyncStorage.getItem('rememberMe').then((val) => {
      setRememberMe(val === 'true');
    });
  }, []);

  async function handleLogin() {
    setEmailError(null);
    setPasswordError(null);
    setGeneralError(null);

    if (!email) {
      setEmailError('Informe seu email');
    } else if (!email.includes('@') || !email.includes('.')) {
      setEmailError('Informe um email válido');
    }

    if (!password) {
      setPasswordError('Informe sua senha');
    } else if (password.length < 6) {
      setPasswordError('A senha deve ter pelo menos 6 caracteres');
    }

    if (emailError || passwordError) return;

    setIsLoading(true);
    const { error } = await signIn(email, password);
    setIsLoading(false);

    if (error) {
      let errorMessage = 'Email ou senha inválidos';
      const msg = error.message || '';
      if (msg.includes('Email not confirmed')) {
        errorMessage = 'Confirme seu email antes de fazer login';
      } else if (msg.includes('Invalid login credentials')) {
        errorMessage = 'Email ou senha incorretos';
      } else if (msg) {
        errorMessage = msg;
      }
      setGeneralError(errorMessage);
    } else {
      await AsyncStorage.setItem('rememberMe', rememberMe ? 'true' : 'false');
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const { data: refreshed } = await supabase.auth.getSession();
        if (!refreshed.session) {
          setGeneralError('Não foi possível validar a sessão');
          return;
        }
      }
      router.replace('/(tabs)/feed');
    }
  }

  

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.container]}
      >
      <LinearGradient colors={[tokens.colors.bgSoft, tokens.colors.bg]} style={styles.gradient} />
      <View style={styles.content}>
        <View style={styles.logoBlock}>
          <Image
            source={{ uri: 'https://arevo.app.br/assets/logo-arevo-CPchNmc0.png' }}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Arevo"
          />
          <Text style={[styles.loginSubtitle, { color: tokens.colors.textMuted }]}>Entre na sua conta</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong },
              emailFocused && { borderColor: tokens.colors.primary },
              emailFocused && (tokens.shadows?.soft || {}),
            ]}
            placeholder="Email"
            placeholderTextColor={tokens.colors.textMuted}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (!v) {
                setEmailError('Informe seu email');
              } else if (!v.includes('@') || !v.includes('.')) {
                setEmailError('Informe um email válido');
              } else {
                setEmailError(null);
              }
            }}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!emailError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{emailError}</Text>)}

          <View style={styles.inputWrapper}>
            <TextInput
              style={[
                styles.inputWithIcon,
                { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong },
                passwordFocused && { borderColor: tokens.colors.primary },
                passwordFocused && (tokens.shadows?.soft || {}),
              ]}
              placeholder="Senha"
              placeholderTextColor={tokens.colors.textMuted}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (!v) {
                  setPasswordError('Informe sua senha');
                } else if (v.length < 6) {
                  setPasswordError('A senha deve ter pelo menos 6 caracteres');
                } else {
                  setPasswordError(null);
                }
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
            />
            <TouchableOpacity
              style={styles.inputIconButton}
              onPress={() => setShowPassword((v) => !v)}
              activeOpacity={0.7}
            >
              {showPassword ? (
                <EyeOff color={tokens.colors.textMuted} size={20} />
              ) : (
                <Eye color={tokens.colors.textMuted} size={20} />
              )}
            </TouchableOpacity>
          </View>
          {!!passwordError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{passwordError}</Text>)}

          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.button, { backgroundColor: tokens.colors.primary }, isLoading && styles.buttonDisabled, (tokens.shadows?.soft || {})]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={tokens.colors.bg} />
            ) : (
              <Text style={[styles.buttonText, { color: tokens.colors.bg }]}>Entrar</Text>
            )}
          </TouchableOpacity>

          

          <View style={styles.rememberRow}>
            <TouchableOpacity
              style={styles.checkbox}
              onPress={() => setRememberMe((v) => !v)}
            >
              <View style={[styles.checkboxBox, { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.bg }, rememberMe && { backgroundColor: tokens.colors.primary }]} />
            </TouchableOpacity>
            <Text style={[styles.rememberText, { color: tokens.colors.text }]}>Manter logado</Text>
          </View>

          {!!generalError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{generalError}</Text>)}

          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => router.push('/(auth)/forgot-password')}
          >
            <Text style={[styles.linkText, { color: tokens.colors.primary }]}>Esqueci minha senha</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkButton} onPress={() => router.replace('/register')}>
            <Text style={[styles.linkText, { color: tokens.colors.primary }]}>Não tem uma conta? Cadastre-se</Text>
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
    backgroundColor: 'transparent',
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoBlock: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logo: {
    width: 220,
    height: 64,
  },
  loginSubtitle: {
    marginTop: 14,
    fontSize: 16,
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  input: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  inputWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  inputWithIcon: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    borderWidth: 1,
    paddingRight: 44,
  },
  inputIconButton: {
    position: 'absolute',
    right: 12,
    top: '50%',
    transform: [{ translateY: -10 }],
    height: 20,
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    borderRadius: 14,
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
  linkButton: {
    marginTop: 24,
    alignItems: 'center',
  },
  linkText: {
    color: '#1E3A8A',
    fontSize: 14,
  },
  rememberRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    padding: 4,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
  },
  rememberText: {
    color: '#333',
  },
  errorText: {
    marginTop: -6,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '600',
  },
});
