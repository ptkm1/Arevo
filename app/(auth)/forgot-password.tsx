import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { useTheme } from '@/ui/ThemeProvider';
import { supabase } from '@/services/supabase/client';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

export default function ForgotPasswordScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(auth)/login');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [generalMsg, setGeneralMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);

  const handleSend = async () => {
    setEmailError(null);
    setGeneralMsg(null);
    if (!email) {
      setEmailError('Informe seu email');
      return;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setEmailError('Informe um email válido');
      return;
    }
    try {
      setBusy(true);
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      setBusy(false);
      if (error) {
        setGeneralMsg(error.message || 'Não foi possível enviar o link de recuperação');
      } else {
        setGeneralMsg('Enviamos um e-mail com instruções para redefinir sua senha.');
      }
    } catch (e: any) {
      setBusy(false);
      setGeneralMsg(e?.message || 'Falha ao solicitar recuperação de senha');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <LinearGradient colors={[tokens.colors.bgSoft, tokens.colors.bg]} style={styles.gradient} />
        <View style={styles.content}>
          <ScreenTitle
            title="Recuperar senha"
            subtitle="Informe seu e-mail e enviaremos um link para redefinir sua senha."
            align="left"
            transparent
            onBackPress={onBackPress}
          />

          <View style={styles.form}>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong },
              focused && { borderColor: tokens.colors.primary },
              focused && (tokens.shadows?.soft || {}),
            ]}
            placeholder="Email"
            placeholderTextColor={tokens.colors.textMuted}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (!v) setEmailError('Informe seu email');
              else if (!v.includes('@') || !v.includes('.')) setEmailError('Informe um email válido');
              else setEmailError(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!emailError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{emailError}</Text>)}

          <TouchableOpacity
            style={[styles.button, { backgroundColor: tokens.colors.primary }, busy && styles.buttonDisabled, (tokens.shadows?.soft || {})]}
            onPress={handleSend}
            disabled={busy}
            activeOpacity={0.85}
          >
            {busy ? (
              <ActivityIndicator color={tokens.colors.bg} />
            ) : (
              <Text style={[styles.buttonText, { color: tokens.colors.bg }]}>Enviar link de recuperação</Text>
            )}
          </TouchableOpacity>

          {!!generalMsg && (<Text style={[styles.infoText, { color: tokens.colors.text }]}>{generalMsg}</Text>)}

          <TouchableOpacity style={styles.linkButton} onPress={() => router.replace('/(auth)/login')}>
            <Text style={[styles.linkText, { color: tokens.colors.primary }]}>Voltar para o login</Text>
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
  form: {
    marginTop: 12,
  },
  input: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  button: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 13,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    marginTop: 12,
  },
  linkButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
