import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Image, ActionSheetIOS, Modal } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHandler } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/services/supabase/client';
import { useTheme } from '@/ui/ThemeProvider';
import { focusedFieldInputStyles } from '@/ui/focusedFieldInputStyles';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { Eye, EyeOff } from 'lucide-react-native';

type ProfileFormState = {
  nome: string;
  nomeCompleto: string;
  telefone: string;
  cidade: string;
  estado: string;
  bio: string;
  avatarUrl: string;
  cpf: string;
  dataNascimento: string;
  genero: string;
  generoCustom: string;
  nivelJogabilidade: string;
  apelidoCamisa: string;
  tamanhoCamisa: string;
  privacyAccepted: boolean;
  imageConsentAccepted: boolean;
  termsAccepted: boolean;
};

const emptyProfileForm = (): ProfileFormState => ({
  nome: '',
  nomeCompleto: '',
  telefone: '',
  cidade: '',
  estado: '',
  bio: '',
  avatarUrl: '',
  cpf: '',
  dataNascimento: '',
  genero: '',
  generoCustom: '',
  nivelJogabilidade: '',
  apelidoCamisa: '',
  tamanhoCamisa: '',
  privacyAccepted: false,
  imageConsentAccepted: false,
  termsAccepted: false,
});

type PasswordFormState = {
  current: string;
  next: string;
  confirm: string;
  visible: { current: boolean; next: boolean; confirm: boolean };
  errors: { current: string | null; next: string | null; confirm: string | null };
  success: string | null;
  saving: boolean;
  focused: 'current' | 'next' | 'confirm' | null;
};

const emptyPasswordForm = (): PasswordFormState => ({
  current: '',
  next: '',
  confirm: '',
  visible: { current: false, next: false, confirm: false },
  errors: { current: null, next: null, confirm: null },
  success: null,
  saving: false,
  focused: null,
});

type ScreenUiState = {
  loadingProfile: boolean;
  savingProfile: boolean;
  uploadingAvatar: boolean;
  datePickerOpen: boolean;
  tempBirthDate: Date | null;
  emailModalOpen: boolean;
  emailDraft: string;
  savingEmail: boolean;
};

const initialScreenUi = (): ScreenUiState => ({
  loadingProfile: true,
  savingProfile: false,
  uploadingAvatar: false,
  datePickerOpen: false,
  tempBirthDate: null,
  emailModalOpen: false,
  emailDraft: '',
  savingEmail: false,
});

function passwordStrengthLabel(pw: string): 'Fraca' | 'Média' | 'Forte' | '' {
  if (!pw) return '';
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return 'Fraca';
  if (score === 2 || score === 3) return 'Média';
  return 'Forte';
}

export default function ProfileScreen(): JSX.Element {
  const { user, signOut } = useAuth();
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditing = !!edit;

  const [profileForm, setProfileForm] = useState<ProfileFormState>(emptyProfileForm);
  const [socialCounts, setSocialCounts] = useState({ seguidores: 0, seguindo: 0 });
  const [passwordForm, setPasswordForm] = useState<PasswordFormState>(emptyPasswordForm);
  const [screenUi, setScreenUi] = useState<ScreenUiState>(initialScreenUi);

  const passwordStrength = useMemo(
    () => passwordStrengthLabel(passwordForm.next),
    [passwordForm.next],
  );

  useFocusEffect(
    React.useCallback(() => {
      const onBack = () => {
        router.replace('/(tabs)/profile');
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
      return () => sub.remove();
    }, [])
  );

  const loadProfile = useCallback(async () => {
    if (!user) return;
    setScreenUi((u) => ({ ...u, loadingProfile: true }));
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();
      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        let genero = data.genero || '';
        let generoCustom = '';
        if (genero && !['masculino', 'feminino', 'nao_informar', 'nao_binario'].includes(genero)) {
          generoCustom = genero;
          genero = 'autodescricao';
        }
        setProfileForm({
          nome: data.nome || '',
          nomeCompleto: data.nome_completo || '',
          telefone: data.telefone || '',
          cidade: data.cidade || '',
          estado: data.estado || '',
          bio: data.bio || '',
          avatarUrl: data.avatar_url || '',
          cpf: data.cpf || '',
          dataNascimento: data.data_nascimento || '',
          genero,
          generoCustom,
          nivelJogabilidade: data.nivel_jogabilidade || '',
          apelidoCamisa: data.apelido_camisa || '',
          tamanhoCamisa: data.tamanho_camisa || '',
          privacyAccepted: !!data.privacy_accepted,
          imageConsentAccepted: !!data.image_consent_accepted,
          termsAccepted: !!data.terms_accepted,
        });
        setSocialCounts({
          seguidores: typeof data.seguidores === 'number' ? data.seguidores : 0,
          seguindo: typeof data.seguindo === 'number' ? data.seguindo : 0,
        });
      } else {
        const { error: insertError } = await supabase.from('profiles').insert({
          user_id: user.id,
          nome: user.user_metadata?.nome || user.email?.split('@')[0] || '',
          consents_version: '1.0',
          privacy_accepted: false,
          terms_accepted: false,
          image_consent_accepted: false,
          plano: 'gratuito',
        });
        if (insertError) throw insertError;
      }
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar o perfil');
    } finally {
      setScreenUi((u) => ({ ...u, loadingProfile: false }));
    }
  }, [user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile() {
    if (!user) return;
    setScreenUi((u) => ({ ...u, savingProfile: true }));
    const f = profileForm;
    try {
      const requiredErrors: string[] = [];
      if (!f.nomeCompleto) requiredErrors.push('Nome completo é obrigatório');
      if (!f.nome) requiredErrors.push('Nome de perfil é obrigatório');
      if (!f.dataNascimento) requiredErrors.push('Data de nascimento é obrigatória');
      if (!f.genero) requiredErrors.push('Gênero é obrigatório');
      if (f.genero === 'autodescricao' && !f.generoCustom.trim()) {
        requiredErrors.push('Informe sua autodescrição de gênero');
      }
      if (!f.cidade) requiredErrors.push('Cidade é obrigatória');
      if (!f.estado) requiredErrors.push('Estado é obrigatório');
      if (!f.telefone) requiredErrors.push('Telefone é obrigatório');
      if (!f.tamanhoCamisa) requiredErrors.push('Tamanho de camisa é obrigatório');
      if (f.apelidoCamisa && f.apelidoCamisa.length > 15) {
        requiredErrors.push('Apelido na camisa deve ter no máximo 15 caracteres');
      }
      if (requiredErrors.length) {
        Alert.alert('Corrija os campos', requiredErrors.join('\n'));
        setScreenUi((u) => ({ ...u, savingProfile: false }));
        return;
      }
      const { error } = await supabase
        .from('profiles')
        .update({
          nome: f.nome || null,
          nome_completo: f.nomeCompleto || null,
          telefone: f.telefone || null,
          cidade: f.cidade || null,
          estado: f.estado || null,
          bio: f.bio || null,
          avatar_url: f.avatarUrl || null,
          cpf: f.cpf || null,
          data_nascimento: f.dataNascimento || null,
          genero:
            f.genero === 'autodescricao'
              ? f.generoCustom.trim() || null
              : f.genero || null,
          nivel_jogabilidade: f.nivelJogabilidade || null,
          apelido_camisa: f.apelidoCamisa || null,
          tamanho_camisa: f.tamanhoCamisa || null,
          privacy_accepted: !!f.privacyAccepted,
          image_consent_accepted: !!f.imageConsentAccepted,
          terms_accepted: !!f.termsAccepted,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id);
      if (error) throw error;
      Alert.alert('Sucesso', 'Perfil atualizado');
      loadProfile();
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha ao salvar perfil');
    } finally {
      setScreenUi((u) => ({ ...u, savingProfile: false }));
    }
  }

  async function requestCameraPermission() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    return status === 'granted';
  }

  async function requestLibraryPermission() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    return status === 'granted';
  }

  async function openCamera() {
    const ok = await requestCameraPermission();
    if (!ok) {
      Alert.alert('Permissão necessária', 'Habilite a câmera para tirar uma foto');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (result.canceled) return;
    const asset = result.assets?.[0];
    if (!asset?.uri) return;
    await processAndUpload(asset.uri, asset.width ?? 0, asset.height ?? 0);
  }

  async function openGallery() {
    const ok = await requestLibraryPermission();
    if (!ok) {
      Alert.alert('Permissão necessária', 'Habilite o acesso à galeria');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (result.canceled) return;
    const asset = result.assets?.[0];
    if (!asset?.uri) return;
    await processAndUpload(asset.uri, asset.width ?? 0, asset.height ?? 0);
  }

  async function processAndUpload(uri: string, width: number, height: number) {
    if (!user) return;
    try {
      setScreenUi((u) => ({ ...u, uploadingAvatar: true }));
      const side = Math.max(1, Math.min(width || 0, height || 0));
      const originX = Math.max(0, Math.floor(((width || side) - side) / 2));
      const originY = Math.max(0, Math.floor(((height || side) - side) / 2));

      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [
          { crop: { originX, originY, width: side, height: side } },
        ],
        { format: ImageManipulator.SaveFormat.JPEG, compress: 0.7 }
      );

      const fileInfo = await FileSystem.getInfoAsync(manipulated.uri);
      const maxSize = 5 * 1024 * 1024;
      const fileSize = (fileInfo as any)?.size as number | undefined;
      if (typeof fileSize === 'number' && fileSize > maxSize) {
        Alert.alert('Arquivo muito grande', 'Tamanho máximo: 5MB');
        return;
      }
      const resp = await fetch(manipulated.uri);
      const ab = await resp.arrayBuffer();
      const bytes = new Uint8Array(ab);
      const path = `${user.id}/avatar.jpg`;
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, bytes as any, { upsert: true, contentType: 'image/jpeg' });
      if (upErr) throw upErr;

      const { data: pub } = await supabase.storage.from('avatars').getPublicUrl(path);
      const publicUrl = pub?.publicUrl as string;
      if (!publicUrl) throw new Error('Falha ao obter URL pública');

      const { error: updErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
        .eq('user_id', user.id);
      if (updErr) throw updErr;

      setProfileForm((p) => ({ ...p, avatarUrl: publicUrl }));
      Alert.alert('Sucesso', 'Foto atualizada');
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Não foi possível atualizar a foto');
    } finally {
      setScreenUi((u) => ({ ...u, uploadingAvatar: false }));
    }
  }

  function showChangePhotoSheet() {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Tirar foto', 'Escolher da galeria', 'Cancelar'],
          cancelButtonIndex: 2,
        },
        (idx) => {
          if (idx === 0) openCamera();
          if (idx === 1) openGallery();
        }
      );
    } else {
      Alert.alert('Alterar foto', '', [
        { text: 'Tirar foto', onPress: openCamera },
        { text: 'Escolher da galeria', onPress: openGallery },
        { text: 'Cancelar', style: 'cancel' },
      ]);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      router.replace('/(auth)/login');
    } catch {
      Alert.alert('Erro', 'Não foi possível sair');
    }
  }
  async function handleChangeEmail() {
    if (!user) return;
    const draft = screenUi.emailDraft;
    if (!draft || !draft.includes('@')) {
      Alert.alert('Email inválido', 'Informe um email válido');
      return;
    }
    setScreenUi((u) => ({ ...u, savingEmail: true }));
    try {
      const { error } = await supabase.auth.updateUser({ email: draft });
      if (error) throw error;
      Alert.alert('Verifique seu email', 'Enviamos um link para confirmar a alteração');
      setScreenUi((u) => ({ ...u, emailModalOpen: false }));
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Não foi possível alterar o email');
    } finally {
      setScreenUi((u) => ({ ...u, savingEmail: false }));
    }
  }

  function openBirthDatePicker() {
    const today = new Date();
    let initial: Date = new Date(2000, 0, 1);
    const dn = profileForm.dataNascimento;
    if (dn) {
      const parts = dn.split('-');
      if (parts.length === 3) {
        const y = Number(parts[0]);
        const m = Number(parts[1]) - 1;
        const d = Number(parts[2]);
        const parsed = new Date(y, m, d);
        if (!isNaN(parsed.getTime())) initial = parsed;
      }
    }
    if (initial.getTime() > today.getTime()) initial = today;
    setScreenUi((u) => ({ ...u, tempBirthDate: initial, datePickerOpen: true }));
  }

  function formatDateYYYYMMDD(date: Date): string {
    const y = date.getFullYear();
    const m = `${date.getMonth() + 1}`.padStart(2, '0');
    const d = `${date.getDate()}`.padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (!user) {
    return (
      <View style={styles.center}> 
        <Text style={styles.infoLabel}>Entre na sua conta para ver o perfil</Text>
      </View>
    );
  }

  if (screenUi.loadingProfile) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: tokens.colors.bg }] }>
        <ActivityIndicator size="large" color={tokens.colors.primary} />
      </SafeAreaView>
    );
  }

  const displayName = profileForm.nome || user.email?.split('@')[0] || 'Usuário';
  const initials = displayName.charAt(0).toUpperCase();

  return (
    <>
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.container]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.header]}>
          <ScreenTitle
            title={isEditing ? 'Configurações do Perfil' : 'Perfil'}
            onBackPress={onBackPress}
            align="left"
          />
        </View>

        <View style={styles.content}>
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, { backgroundColor: tokens.colors.primary }] }>
              {profileForm.avatarUrl ? (
                <Image source={{ uri: profileForm.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Text style={[styles.avatarText, { color: tokens.colors.bg }]}>{initials}</Text>
              )}
            </View>
            {!isEditing && (
              <>
                <Text style={[styles.userName, { color: tokens.colors.textStrong }]}>{displayName}</Text>
                <Text style={[styles.userEmail, { color: tokens.colors.textMuted }]}>{user.email}</Text>
                <TouchableOpacity style={[styles.changePhotoBtn, { borderColor: tokens.colors.primary }]} onPress={showChangePhotoSheet} disabled={screenUi.uploadingAvatar}>
                  <Text style={[styles.changePhotoText, { color: tokens.colors.primary }]}>{screenUi.uploadingAvatar ? 'Atualizando...' : 'Alterar foto'}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {isEditing ? (
            <View style={styles.editForm}>
              <Text style={styles.sectionTitle}>Informações Pessoais</Text>
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Nome" placeholderTextColor={tokens.colors.textMuted} value={profileForm.nome} onChangeText={(t) => setProfileForm((p) => ({ ...p, nome: t }))} autoCapitalize="words" />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Nome Completo" placeholderTextColor={tokens.colors.textMuted} value={profileForm.nomeCompleto} onChangeText={(t) => setProfileForm((p) => ({ ...p, nomeCompleto: t }))} autoCapitalize="words" />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Telefone" placeholderTextColor={tokens.colors.textMuted} value={profileForm.telefone} onChangeText={(t) => setProfileForm((p) => ({ ...p, telefone: t }))} keyboardType="phone-pad" />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Cidade" placeholderTextColor={tokens.colors.textMuted} value={profileForm.cidade} onChangeText={(t) => setProfileForm((p) => ({ ...p, cidade: t }))} autoCapitalize="words" />
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Estado</Text>
                {profileForm.estado ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.smallBadge,
                        { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.primary },
                      ]}
                      onPress={() => setProfileForm((p) => ({ ...p, estado: '' }))}
                    >
                      <Text style={[styles.smallBadgeText, { color: tokens.colors.bg }]}>{profileForm.estado}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBadge, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}
                      onPress={() => setProfileForm((p) => ({ ...p, estado: '' }))}
                    >
                      <Text style={[styles.smallBadgeText, { color: tokens.colors.textStrong }]}>Alterar</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map((uf) => (
                      <TouchableOpacity
                        key={uf}
                        style={[
                          styles.smallBadge,
                          { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg },
                          profileForm.estado === uf && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                        ]}
                        onPress={() => setProfileForm((p) => ({ ...p, estado: uf }))}
                      >
                        <Text
                          style={[
                            styles.smallBadgeText,
                            { color: tokens.colors.textStrong },
                            profileForm.estado === uf && { color: tokens.colors.bg },
                          ]}
                        >
                          {uf}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
              <TextInput style={[styles.input, styles.textArea, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Bio" placeholderTextColor={tokens.colors.textMuted} value={profileForm.bio} onChangeText={(t) => setProfileForm((p) => ({ ...p, bio: t }))} multiline numberOfLines={4} />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="URL da foto de perfil" placeholderTextColor={tokens.colors.textMuted} value={profileForm.avatarUrl} onChangeText={(t) => setProfileForm((p) => ({ ...p, avatarUrl: t }))} autoCapitalize="none" />

              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="CPF" placeholderTextColor={tokens.colors.textMuted} value={profileForm.cpf} onChangeText={(t) => setProfileForm((p) => ({ ...p, cpf: t }))} keyboardType="number-pad" />
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Data de nascimento</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={styles.infoValue}>{profileForm.dataNascimento || 'Selecionar data'}</Text>
                  <TouchableOpacity style={[styles.smallBadge, { borderColor: tokens.colors.primary }]} onPress={openBirthDatePicker}>
                    <Text style={[styles.smallBadgeText, { color: tokens.colors.primary }]}>Escolher</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Gênero</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { key: 'masculino', label: 'Masculino' },
                    { key: 'feminino', label: 'Feminino' },
                    { key: 'nao_binario', label: 'Não-binário' },
                    { key: 'nao_informar', label: 'Prefiro não informar' },
                    { key: 'autodescricao', label: 'Autodescrição' },
                  ].map((opt) => (
                    <TouchableOpacity
                      key={opt.key}
                      style={[
                        styles.smallBadge,
                        { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg },
                        profileForm.genero === opt.key && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                      ]}
                      onPress={() => {
                        setProfileForm((p) => ({
                          ...p,
                          genero: opt.key,
                          generoCustom: opt.key !== 'autodescricao' ? '' : p.generoCustom,
                        }));
                      }}
                    >
                      <Text
                        style={[
                          styles.smallBadgeText,
                          { color: tokens.colors.textStrong },
                          profileForm.genero === opt.key && { color: tokens.colors.bg },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {profileForm.genero === 'autodescricao' && (
                <TextInput
                  style={[styles.input, { marginTop: 12, backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]}
                  placeholder="Digite sua autodescrição de gênero"
                  placeholderTextColor={tokens.colors.textMuted}
                  value={profileForm.generoCustom}
                  onChangeText={(t) => setProfileForm((p) => ({ ...p, generoCustom: t }))}
                />
                )}
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Nível de jogabilidade</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    'Iniciante',
                    'Iniciante/Intermediario',
                    'Intermediario',
                    'Intermediario/Avançado',
                    'Avançado',
                    'Profissional',
                  ].map((nivel) => (
                    <TouchableOpacity
                      key={nivel}
                      style={[
                        styles.smallBadge,
                        { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg },
                        profileForm.nivelJogabilidade === nivel && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                      ]}
                      onPress={() => setProfileForm((p) => ({ ...p, nivelJogabilidade: nivel }))}
                    >
                      <Text
                        style={[
                          styles.smallBadgeText,
                          { color: tokens.colors.textStrong },
                          profileForm.nivelJogabilidade === nivel && { color: tokens.colors.bg },
                        ]}
                      >
                        {nivel}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Apelido na camisa" placeholderTextColor={tokens.colors.textMuted} value={profileForm.apelidoCamisa} onChangeText={(t) => setProfileForm((p) => ({ ...p, apelidoCamisa: t }))} maxLength={15} />
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Tamanho da camisa</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {['PP', 'P', 'M', 'G', 'GG', 'EXG'].map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[
                        styles.smallBadge,
                        { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg },
                        profileForm.tamanhoCamisa === t && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                      ]}
                      onPress={() => setProfileForm((p) => ({ ...p, tamanhoCamisa: t }))}
                    >
                      <Text
                        style={[
                          styles.smallBadgeText,
                          { color: tokens.colors.textStrong },
                          profileForm.tamanhoCamisa === t && { color: tokens.colors.bg },
                        ]}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              

          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Email</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.infoValue}>{user.email}</Text>
              <TouchableOpacity style={[styles.smallBadge, { borderColor: tokens.colors.primary }]} onPress={() => { setScreenUi((u) => ({ ...u, emailDraft: user.email ?? '', emailModalOpen: true })); }}>
                <Text style={[styles.smallBadgeText, { color: tokens.colors.primary }]}>Alterar</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
            <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Alterar Senha</Text>
            <Text style={[styles.subtitle, { color: tokens.colors.text }]}>Atualize sua senha para manter sua conta segura.</Text>

            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.inputWithIcon, ...focusedFieldInputStyles(tokens, passwordForm.focused, 'current')]}
                placeholder="Senha Atual"
                placeholderTextColor={tokens.colors.textMuted}
                value={passwordForm.current}
                onChangeText={(v) => {
                  setPasswordForm((p) => ({
                    ...p,
                    current: v,
                    errors: { ...p.errors, current: !v ? 'Informe sua senha atual' : null },
                  }));
                }}
                secureTextEntry={!passwordForm.visible.current}
                onFocus={() => setPasswordForm((p) => ({ ...p, focused: 'current' }))}
                onBlur={() => setPasswordForm((p) => ({ ...p, focused: null }))}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.inputIconButton} onPress={() => setPasswordForm((p) => ({ ...p, visible: { ...p.visible, current: !p.visible.current } }))}>
                {passwordForm.visible.current ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!passwordForm.errors.current && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{passwordForm.errors.current}</Text>)}

            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.inputWithIcon, ...focusedFieldInputStyles(tokens, passwordForm.focused, 'next')]}
                placeholder="Nova Senha"
                placeholderTextColor={tokens.colors.textMuted}
                value={passwordForm.next}
                onChangeText={(v) => {
                  setPasswordForm((p) => ({
                    ...p,
                    next: v,
                    errors: {
                      ...p.errors,
                      next: !v ? 'Informe a nova senha' : v.length < 6 ? 'A nova senha deve ter pelo menos 6 caracteres' : null,
                      confirm: p.confirm && v !== p.confirm ? 'A confirmação não confere' : null,
                    },
                  }));
                }}
                secureTextEntry={!passwordForm.visible.next}
                onFocus={() => setPasswordForm((p) => ({ ...p, focused: 'next' }))}
                onBlur={() => setPasswordForm((p) => ({ ...p, focused: null }))}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.inputIconButton} onPress={() => setPasswordForm((p) => ({ ...p, visible: { ...p.visible, next: !p.visible.next } }))}>
                {passwordForm.visible.next ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!passwordForm.errors.next && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{passwordForm.errors.next}</Text>)}
            {!!passwordStrength && (
              <Text style={[styles.strengthText, passwordStrength === 'Fraca' ? { color: tokens.colors.danger } : passwordStrength === 'Média' ? { color: tokens.colors.accent } : { color: tokens.colors.primary } ]}>Força da senha: {passwordStrength}</Text>
            )}

            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.inputWithIcon, ...focusedFieldInputStyles(tokens, passwordForm.focused, 'confirm')]}
                placeholder="Confirmar Nova Senha"
                placeholderTextColor={tokens.colors.textMuted}
                value={passwordForm.confirm}
                onChangeText={(v) => {
                  setPasswordForm((p) => ({
                    ...p,
                    confirm: v,
                    errors: { ...p.errors, confirm: v !== p.next ? 'A confirmação não confere' : null },
                  }));
                }}
                secureTextEntry={!passwordForm.visible.confirm}
                onFocus={() => setPasswordForm((p) => ({ ...p, focused: 'confirm' }))}
                onBlur={() => setPasswordForm((p) => ({ ...p, focused: null }))}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.inputIconButton} onPress={() => setPasswordForm((p) => ({ ...p, visible: { ...p.visible, confirm: !p.visible.confirm } }))}>
                {passwordForm.visible.confirm ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!passwordForm.errors.confirm && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{passwordForm.errors.confirm}</Text>)}

            {!!passwordForm.success && (<Text style={[styles.successText, { color: tokens.colors.primary }]}>{passwordForm.success}</Text>)}

            <View style={{ alignItems: 'center', marginTop: 8 }}>
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { backgroundColor: tokens.colors.primary, width: '100%' },
                  (passwordForm.saving || !passwordForm.current || !passwordForm.next || passwordForm.next.length < 6 || passwordForm.next !== passwordForm.confirm) && styles.buttonDisabled,
                ]}
                onPress={async () => {
                  if (!user) return;
                  const cur = passwordForm.current;
                  const next = passwordForm.next;
                  const conf = passwordForm.confirm;
                  if (!cur) {
                    setPasswordForm((p) => ({ ...p, errors: { ...p.errors, current: 'Informe sua senha atual' } }));
                    return;
                  }
                  if (!next) {
                    setPasswordForm((p) => ({ ...p, errors: { ...p.errors, next: 'Informe a nova senha' } }));
                    return;
                  }
                  if (next.length < 6) {
                    setPasswordForm((p) => ({ ...p, errors: { ...p.errors, next: 'A nova senha deve ter pelo menos 6 caracteres' } }));
                    return;
                  }
                  if (next !== conf) {
                    setPasswordForm((p) => ({ ...p, errors: { ...p.errors, confirm: 'A confirmação não confere' } }));
                    return;
                  }
                  setPasswordForm((p) => ({ ...p, saving: true, success: null }));
                  try {
                    const email = user.email ?? '';
                    const { error: signErr } = await supabase.auth.signInWithPassword({ email, password: cur });
                    if (signErr) {
                      setPasswordForm((p) => ({
                        ...p,
                        saving: false,
                        errors: { ...p.errors, current: 'Senha atual incorreta' },
                      }));
                      return;
                    }
                    const { error } = await supabase.auth.updateUser({ password: next });
                    if (error) throw error;
                    setPasswordForm(() => ({
                      ...emptyPasswordForm(),
                      success: 'Senha atualizada com sucesso',
                    }));
                  } catch (e: any) {
                    setPasswordForm((p) => ({ ...p, saving: false, success: null }));
                    Alert.alert('Erro', e?.message || 'Não foi possível alterar a senha');
                  }
                }}
                disabled={passwordForm.saving || !passwordForm.current || !passwordForm.next || passwordForm.next.length < 6 || passwordForm.next !== passwordForm.confirm}
              >
                {passwordForm.saving ? (
                  <ActivityIndicator color={tokens.colors.bg} />
                ) : (
                  <Text style={[styles.primaryButtonText, { color: tokens.colors.bg }]}>Salvar nova senha</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.editActions}>
            <TouchableOpacity
              style={[
                styles.secondaryButton,
                { backgroundColor: tokens.colors.bg, borderColor: tokens.colors.stroke },
              ]}
              onPress={() => { router.replace('/(tabs)/profile'); }}
              disabled={screenUi.savingProfile}
            >
              <Text style={[styles.secondaryButtonText, { color: tokens.colors.textStrong }]}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: tokens.colors.primary },
                screenUi.savingProfile && styles.buttonDisabled,
              ]}
              onPress={handleSaveProfile}
              disabled={screenUi.savingProfile}
            >
              {screenUi.savingProfile ? (
                <ActivityIndicator color={tokens.colors.bg} />
              ) : (
                <Text style={[styles.primaryButtonText, { color: tokens.colors.bg }]}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>
            </View>
          ) : (
            <View style={styles.menu}>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Telefone</Text><Text style={styles.infoValue}>{profileForm.telefone || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Cidade/Estado</Text><Text style={styles.infoValue}>{profileForm.cidade && profileForm.estado ? `${profileForm.cidade}, ${profileForm.estado}` : 'Não informado'}</Text></View>
              {profileForm.bio ? (<View style={styles.infoItem}><Text style={styles.infoLabel}>Bio</Text><Text style={styles.infoValue}>{profileForm.bio}</Text></View>) : null}
              
              <View style={styles.infoItem}><Text style={styles.infoLabel}>CPF</Text><Text style={styles.infoValue}>{profileForm.cpf || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Nascimento</Text><Text style={styles.infoValue}>{profileForm.dataNascimento || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Gênero</Text><Text style={styles.infoValue}>{profileForm.genero || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Nível</Text><Text style={styles.infoValue}>{profileForm.nivelJogabilidade || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Camisa</Text><Text style={styles.infoValue}>{profileForm.tamanhoCamisa || 'Não informado'} {profileForm.apelidoCamisa ? `• "${profileForm.apelidoCamisa}"` : ''}</Text></View>
              
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Seguidores</Text><Text style={styles.infoValue}>{socialCounts.seguidores}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Seguindo</Text><Text style={styles.infoValue}>{socialCounts.seguindo}</Text></View>
              
              <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/(protected)/help')}>
                <Text style={styles.menuItemText}>Ajuda</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
                <Text style={[styles.menuItemText, styles.logoutText]}>Sair</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    <Modal transparent visible={screenUi.datePickerOpen} animationType="fade" onRequestClose={() => setScreenUi((u) => ({ ...u, datePickerOpen: false }))}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalContent}>
          <DateTimePicker
            value={screenUi.tempBirthDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={new Date()}
            onChange={(event, d) => {
              if (Platform.OS === 'ios') {
                if (d) setScreenUi((u) => ({ ...u, tempBirthDate: d }));
              } else {
                if (event.type === 'set' && d) {
                  const today = new Date();
                  if (d.getTime() > today.getTime()) {
                    Alert.alert('Data inválida', 'A data não pode ser no futuro');
                  } else {
                    setProfileForm((p) => ({ ...p, dataNascimento: formatDateYYYYMMDD(d) }));
                  }
                  setScreenUi((u) => ({ ...u, datePickerOpen: false }));
                } else {
                  setScreenUi((u) => ({ ...u, datePickerOpen: false }));
                }
              }
            }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 12 }}>
            <TouchableOpacity style={[styles.smallBadge]} onPress={() => setScreenUi((u) => ({ ...u, datePickerOpen: false }))}>
              <Text style={styles.smallBadgeText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.smallBadge, styles.smallBadgeActive]}
              onPress={() => {
                const td = screenUi.tempBirthDate;
                if (!td) {
                  setScreenUi((u) => ({ ...u, datePickerOpen: false }));
                  return;
                }
                const today = new Date();
                if (td.getTime() > today.getTime()) {
                  Alert.alert('Data inválida', 'A data não pode ser no futuro');
                  return;
                }
                setProfileForm((p) => ({ ...p, dataNascimento: formatDateYYYYMMDD(td) }));
                setScreenUi((u) => ({ ...u, datePickerOpen: false }));
              }}
            >
              <Text style={[styles.smallBadgeText, styles.smallBadgeTextActive]}>Confirmar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
    <Modal transparent visible={screenUi.emailModalOpen} animationType="fade" onRequestClose={() => setScreenUi((u) => ({ ...u, emailModalOpen: false }))}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalContent}>
          <Text style={styles.title}>Alterar Email</Text>
          <TextInput style={styles.input} placeholder="Novo email" value={screenUi.emailDraft} onChangeText={(t) => setScreenUi((u) => ({ ...u, emailDraft: t }))} autoCapitalize="none" keyboardType="email-address" />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
            <TouchableOpacity style={[styles.smallBadge]} onPress={() => setScreenUi((u) => ({ ...u, emailModalOpen: false }))}>
              <Text style={styles.smallBadgeText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.smallBadge, styles.smallBadgeActive]} onPress={handleChangeEmail} disabled={screenUi.savingEmail}>
              {screenUi.savingEmail ? <ActivityIndicator color="#FFF" /> : <Text style={[styles.smallBadgeText, styles.smallBadgeTextActive]}>Salvar</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  header: { paddingBottom: 4 },
  title: { fontSize: 28, fontWeight: 'bold' },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  subtitle: { fontSize: 13, marginBottom: 12 },
  content: { flex: 1, padding: 20 },
  avatarContainer: { alignItems: 'center', marginBottom: 32 },
  avatar: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  avatarText: { fontSize: 32, fontWeight: '600' },
  avatarImage: { width: 80, height: 80, borderRadius: 40 },
  userName: { fontSize: 24, fontWeight: '600', marginBottom: 4 },
  userEmail: { fontSize: 16 },
  changePhotoBtn: { marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: 8 },
  changePhotoText: { fontSize: 14, fontWeight: '600' },
  editForm: { width: '100%' },
  input: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 16, fontSize: 16, marginBottom: 16, borderWidth: 1 },
  textArea: { height: 100, textAlignVertical: 'top' },
  buttonDisabled: { opacity: 0.6 },
  primaryButton: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  secondaryButton: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1 },
  primaryButtonText: { fontSize: 16, fontWeight: '700' },
  secondaryButtonText: { fontSize: 16, fontWeight: '600' },
  menu: { gap: 12 },
  menuItem: { paddingVertical: 16, paddingHorizontal: 16, borderRadius: 12 },
  menuItemText: { fontSize: 16 },
  logoutText: { },
  infoItem: { marginBottom: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  infoLabel: { fontSize: 14, color: '#666', marginBottom: 4 },
  infoValue: { fontSize: 16, color: '#333', fontWeight: '500' },
  editActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' },
  smallBadge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  smallBadgeActive: { },
  smallBadgeText: { fontSize: 12, fontWeight: '600' },
  smallBadgeTextActive: { },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '90%', backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  card: { borderRadius: 14, padding: 16, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 2 },
  inputWrapper: { position: 'relative', marginBottom: 12 },
  inputWithIcon: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 16, fontSize: 16, borderWidth: 1, paddingRight: 44 },
  inputIconButton: { position: 'absolute', right: 12, top: '50%', transform: [{ translateY: -10 }], height: 20, width: 28, alignItems: 'center', justifyContent: 'center' },
  errorText: { marginTop: -6, marginBottom: 8, fontSize: 13, fontWeight: '600' },
  successText: { marginTop: 8, fontSize: 13, fontWeight: '600' },
  strengthText: { fontSize: 12, marginTop: -4, marginBottom: 8, fontWeight: '600' },
});
