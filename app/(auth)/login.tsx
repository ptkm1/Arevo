import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/services/supabase/client';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '@/ui/ThemeProvider';
import { focusedFieldInputStyles } from '@/ui/focusedFieldInputStyles';
import { LinearGradient } from 'expo-linear-gradient';

type LoginFormState = {
  email: string;
  password: string;
  rememberMe: boolean;
  passwordVisible: boolean;
  errors: { email: string | null; password: string | null; general: string | null };
  focused: 'email' | 'password' | null;
  submitting: boolean;
};

const initialLoginForm = (): LoginFormState => ({
  email: '',
  password: '',
  rememberMe: true,
  passwordVisible: false,
  errors: { email: null, password: null, general: null },
  focused: null,
  submitting: false,
});

export default function LoginScreen() {
  const { tokens } = useTheme();
  const [form, setForm] = useState<LoginFormState>(initialLoginForm);
  const rememberMeRef = useRef(form.rememberMe);
  rememberMeRef.current = form.rememberMe;
  const { signIn } = useAuth();

  useEffect(() => {
    AsyncStorage.getItem('rememberMe').then((val) => {
      setForm((p) => ({ ...p, rememberMe: val === 'true' }));
    });
  }, []);

  async function handleLogin() {
    const { email, password } = form;
    const errors = { email: null as string | null, password: null as string | null, general: null as string | null };

    if (!email) {
      errors.email = 'Informe seu email';
    } else if (!email.includes('@') || !email.includes('.')) {
      errors.email = 'Informe um email válido';
    }

    if (!password) {
      errors.password = 'Informe sua senha';
    } else if (password.length < 6) {
      errors.password = 'A senha deve ter pelo menos 6 caracteres';
    }

    if (errors.email || errors.password) {
      setForm((p) => ({ ...p, errors: { ...p.errors, ...errors } }));
      return;
    }

    setForm((p) => ({ ...p, submitting: true, errors: { ...p.errors, general: null } }));
    const { error } = await signIn(email, password);
    setForm((p) => ({ ...p, submitting: false }));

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
      setForm((p) => ({ ...p, errors: { ...p.errors, general: errorMessage } }));
    } else {
      await AsyncStorage.setItem('rememberMe', rememberMeRef.current ? 'true' : 'false');
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const { data: refreshed } = await supabase.auth.getSession();
        if (!refreshed.session) {
          setForm((p) => ({
            ...p,
            errors: { ...p.errors, general: 'Não foi possível validar a sessão' },
          }));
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
              style={[styles.input, ...focusedFieldInputStyles(tokens, form.focused, 'email')]}
              placeholder="Email"
              placeholderTextColor={tokens.colors.textMuted}
              value={form.email}
              onChangeText={(v) => {
                setForm((p) => {
                  let emailErr: string | null = null;
                  if (!v) emailErr = 'Informe seu email';
                  else if (!v.includes('@') || !v.includes('.')) emailErr = 'Informe um email válido';
                  return {
                    ...p,
                    email: v,
                    errors: { ...p.errors, email: emailErr },
                  };
                });
              }}
              onFocus={() => setForm((p) => ({ ...p, focused: 'email' }))}
              onBlur={() => setForm((p) => ({ ...p, focused: null }))}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {!!form.errors.email && (
              <Text style={[styles.errorText, { color: tokens.colors.danger }]}>{form.errors.email}</Text>
            )}

            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.inputWithIcon, ...focusedFieldInputStyles(tokens, form.focused, 'password')]}
                placeholder="Senha"
                placeholderTextColor={tokens.colors.textMuted}
                value={form.password}
                onChangeText={(v) => {
                  setForm((p) => {
                    let passwordErr: string | null = null;
                    if (!v) passwordErr = 'Informe sua senha';
                    else if (v.length < 6) passwordErr = 'A senha deve ter pelo menos 6 caracteres';
                    return {
                      ...p,
                      password: v,
                      errors: { ...p.errors, password: passwordErr },
                    };
                  });
                }}
                secureTextEntry={!form.passwordVisible}
                autoCapitalize="none"
                onFocus={() => setForm((p) => ({ ...p, focused: 'password' }))}
                onBlur={() => setForm((p) => ({ ...p, focused: null }))}
              />
              <TouchableOpacity
                style={styles.inputIconButton}
                onPress={() => setForm((p) => ({ ...p, passwordVisible: !p.passwordVisible }))}
                activeOpacity={0.7}
              >
                {form.passwordVisible ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!form.errors.password && (
              <Text style={[styles.errorText, { color: tokens.colors.danger }]}>{form.errors.password}</Text>
            )}

            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.button,
                { backgroundColor: tokens.colors.primary },
                form.submitting && styles.buttonDisabled,
                tokens.shadows?.soft || {},
              ]}
              onPress={handleLogin}
              disabled={form.submitting}
            >
              {form.submitting ? (
                <ActivityIndicator color={tokens.colors.bg} />
              ) : (
                <Text style={[styles.buttonText, { color: tokens.colors.bg }]}>Entrar</Text>
              )}
            </TouchableOpacity>

            <View style={styles.rememberRow}>
              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => setForm((p) => ({ ...p, rememberMe: !p.rememberMe }))}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.bg },
                    form.rememberMe && { backgroundColor: tokens.colors.primary },
                  ]}
                />
              </TouchableOpacity>
              <Text style={[styles.rememberText, { color: tokens.colors.text }]}>Manter logado</Text>
            </View>

            {!!form.errors.general && (
              <Text style={[styles.errorText, { color: tokens.colors.danger }]}>{form.errors.general}</Text>
            )}

            <TouchableOpacity style={styles.linkButton} onPress={() => router.push('/(auth)/forgot-password')}>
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
