import React, { useCallback, useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Eye, EyeOff } from 'lucide-react-native';

export default function ProfileScreen(): JSX.Element {
  const { user, signOut } = useAuth();
  const { tokens } = useTheme();
  const [loadingProfile, setLoadingProfile] = useState(true);
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditing = !!edit;

  const [nome, setNome] = useState('');
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [genero, setGenero] = useState('');
  const [generoCustom, setGeneroCustom] = useState('');
  const [nivelJogabilidade, setNivelJogabilidade] = useState('');
  const [apelidoCamisa, setApelidoCamisa] = useState('');
  const [tamanhoCamisa, setTamanhoCamisa] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(false);
  const [imageConsentAccepted, setImageConsentAccepted] = useState<boolean>(false);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(false);
  
  const [seguidores, setSeguidores] = useState<number>(0);
  const [seguindo, setSeguindo] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempBirthDate, setTempBirthDate] = useState<Date | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [currentPasswordVisible, setCurrentPasswordVisible] = useState(false);
  const [newPasswordVisible, setNewPasswordVisible] = useState(false);
  const [confirmNewPasswordVisible, setConfirmNewPasswordVisible] = useState(false);
  const [currentPasswordError, setCurrentPasswordError] = useState<string | null>(null);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmNewPasswordError, setConfirmNewPasswordError] = useState<string | null>(null);
  const [passwordStrength, setPasswordStrength] = useState<'Fraca' | 'Média' | 'Forte' | ''>('');
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [currentFocused, setCurrentFocused] = useState(false);
  const [newFocused, setNewFocused] = useState(false);
  const [confirmFocused, setConfirmFocused] = useState(false);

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

  useEffect(() => {
    const v = newPassword || '';
    let score = 0;
    if (v.length >= 6) score += 1;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score += 1;
    if (/[0-9]/.test(v)) score += 1;
    if (/[^A-Za-z0-9]/.test(v)) score += 1;
    if (!v) setPasswordStrength('');
    else if (score <= 1) setPasswordStrength('Fraca');
    else if (score === 2 || score === 3) setPasswordStrength('Média');
    else setPasswordStrength('Forte');
  }, [newPassword]);

  const loadProfile = useCallback(async () => {
    if (!user) return;
    setLoadingProfile(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();
      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setNome(data.nome || '');
        setNomeCompleto(data.nome_completo || '');
        setTelefone(data.telefone || '');
        setCidade(data.cidade || '');
        setEstado(data.estado || '');
        setBio(data.bio || '');
        setAvatarUrl(data.avatar_url || '');
        
        setCpf(data.cpf || '');
        setDataNascimento(data.data_nascimento || '');
        setGenero(data.genero || '');
        setGeneroCustom('');
        if (data.genero && !['masculino','feminino','nao_informar','nao_binario'].includes(data.genero)) {
          setGenero('autodescricao');
          setGeneroCustom(data.genero);
        }
        setNivelJogabilidade(data.nivel_jogabilidade || '');
        setApelidoCamisa(data.apelido_camisa || '');
        setTamanhoCamisa(data.tamanho_camisa || '');
        setPrivacyAccepted(!!data.privacy_accepted);
        setImageConsentAccepted(!!data.image_consent_accepted);
        setTermsAccepted(!!data.terms_accepted);
        
        setSeguidores(typeof data.seguidores === 'number' ? data.seguidores : 0);
        setSeguindo(typeof data.seguindo === 'number' ? data.seguindo : 0);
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
      setLoadingProfile(false);
    }
  }, [user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile() {
    if (!user) return;
    setSaving(true);
    try {
      const requiredErrors: string[] = [];
      if (!nomeCompleto) requiredErrors.push('Nome completo é obrigatório');
      if (!nome) requiredErrors.push('Nome de perfil é obrigatório');
      if (!dataNascimento) requiredErrors.push('Data de nascimento é obrigatória');
      if (!genero) requiredErrors.push('Gênero é obrigatório');
      if (genero === 'autodescricao' && !generoCustom.trim()) requiredErrors.push('Informe sua autodescrição de gênero');
      if (!cidade) requiredErrors.push('Cidade é obrigatória');
      if (!estado) requiredErrors.push('Estado é obrigatório');
      if (!telefone) requiredErrors.push('Telefone é obrigatório');
      if (!tamanhoCamisa) requiredErrors.push('Tamanho de camisa é obrigatório');
      
      if (apelidoCamisa && apelidoCamisa.length > 15) requiredErrors.push('Apelido na camisa deve ter no máximo 15 caracteres');
      if (requiredErrors.length) {
        Alert.alert('Corrija os campos', requiredErrors.join('\n'));
        setSaving(false);
        return;
      }
      const { error } = await supabase
        .from('profiles')
        .update({
          nome: nome || null,
          nome_completo: nomeCompleto || null,
          telefone: telefone || null,
          cidade: cidade || null,
          estado: estado || null,
          bio: bio || null,
          avatar_url: avatarUrl || null,
          cpf: cpf || null,
          data_nascimento: dataNascimento || null,
          genero: (genero === 'autodescricao' ? (generoCustom.trim() || null) : (genero || null)),
          nivel_jogabilidade: nivelJogabilidade || null,
          apelido_camisa: apelidoCamisa || null,
          tamanho_camisa: tamanhoCamisa || null,
          privacy_accepted: !!privacyAccepted,
          image_consent_accepted: !!imageConsentAccepted,
          terms_accepted: !!termsAccepted,
          
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id);
      if (error) throw error;
      Alert.alert('Sucesso', 'Perfil atualizado');
      loadProfile();
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha ao salvar perfil');
    } finally {
      setSaving(false);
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
      setUploading(true);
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

      setAvatarUrl(publicUrl);
      Alert.alert('Sucesso', 'Foto atualizada');
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Não foi possível atualizar a foto');
    } finally {
      setUploading(false);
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
    if (!newEmail || !newEmail.includes('@')) {
      Alert.alert('Email inválido', 'Informe um email válido');
      return;
    }
    setSavingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail });
      if (error) throw error;
      Alert.alert('Verifique seu email', 'Enviamos um link para confirmar a alteração');
      setShowEmailModal(false);
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Não foi possível alterar o email');
    } finally {
      setSavingEmail(false);
    }
  }

  function openBirthDatePicker() {
    const today = new Date();
    let initial: Date = new Date(2000, 0, 1);
    if (dataNascimento) {
      const parts = dataNascimento.split('-');
      if (parts.length === 3) {
        const y = Number(parts[0]);
        const m = Number(parts[1]) - 1;
        const d = Number(parts[2]);
        const parsed = new Date(y, m, d);
        if (!isNaN(parsed.getTime())) initial = parsed;
      }
    }
    if (initial.getTime() > today.getTime()) initial = today;
    setTempBirthDate(initial);
    setShowDatePicker(true);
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

  if (loadingProfile) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: tokens.colors.bg }] }>
        <ActivityIndicator size="large" color={tokens.colors.primary} />
      </SafeAreaView>
    );
  }

  const displayName = nome || user.email?.split('@')[0] || 'Usuário';
  const initials = displayName.charAt(0).toUpperCase();

  return (
    <>
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.container]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.header]}>
          <ScreenTitle title={isEditing ? 'Configurações do Perfil' : 'Perfil'} />
        </View>

        <View style={styles.content}>
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, { backgroundColor: tokens.colors.primary }] }>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Text style={[styles.avatarText, { color: tokens.colors.bg }]}>{initials}</Text>
              )}
            </View>
            {!isEditing && (
              <>
                <Text style={[styles.userName, { color: tokens.colors.textStrong }]}>{displayName}</Text>
                <Text style={[styles.userEmail, { color: tokens.colors.textMuted }]}>{user.email}</Text>
                <TouchableOpacity style={[styles.changePhotoBtn, { borderColor: tokens.colors.primary }]} onPress={showChangePhotoSheet} disabled={uploading}>
                  <Text style={[styles.changePhotoText, { color: tokens.colors.primary }]}>{uploading ? 'Atualizando...' : 'Alterar foto'}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {isEditing ? (
            <View style={styles.editForm}>
              <Text style={styles.sectionTitle}>Informações Pessoais</Text>
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Nome" placeholderTextColor={tokens.colors.textMuted} value={nome} onChangeText={setNome} autoCapitalize="words" />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Nome Completo" placeholderTextColor={tokens.colors.textMuted} value={nomeCompleto} onChangeText={setNomeCompleto} autoCapitalize="words" />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Telefone" placeholderTextColor={tokens.colors.textMuted} value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Cidade" placeholderTextColor={tokens.colors.textMuted} value={cidade} onChangeText={setCidade} autoCapitalize="words" />
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Estado</Text>
                {estado ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.smallBadge,
                        { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.primary },
                      ]}
                      onPress={() => setEstado('')}
                    >
                      <Text style={[styles.smallBadgeText, { color: tokens.colors.bg }]}>{estado}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBadge, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}
                      onPress={() => setEstado('')}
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
                          estado === uf && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                        ]}
                        onPress={() => setEstado(uf)}
                      >
                        <Text
                          style={[
                            styles.smallBadgeText,
                            { color: tokens.colors.textStrong },
                            estado === uf && { color: tokens.colors.bg },
                          ]}
                        >
                          {uf}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
              <TextInput style={[styles.input, styles.textArea, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Bio" placeholderTextColor={tokens.colors.textMuted} value={bio} onChangeText={setBio} multiline numberOfLines={4} />
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="URL da foto de perfil" placeholderTextColor={tokens.colors.textMuted} value={avatarUrl} onChangeText={setAvatarUrl} autoCapitalize="none" />

              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="CPF" placeholderTextColor={tokens.colors.textMuted} value={cpf} onChangeText={setCpf} keyboardType="number-pad" />
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Data de nascimento</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={styles.infoValue}>{dataNascimento || 'Selecionar data'}</Text>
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
                        genero === opt.key && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                      ]}
                      onPress={() => { setGenero(opt.key); if (opt.key !== 'autodescricao') setGeneroCustom(''); }}
                    >
                      <Text
                        style={[
                          styles.smallBadgeText,
                          { color: tokens.colors.textStrong },
                          genero === opt.key && { color: tokens.colors.bg },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {genero === 'autodescricao' && (
                <TextInput
                  style={[styles.input, { marginTop: 12, backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]}
                  placeholder="Digite sua autodescrição de gênero"
                  placeholderTextColor={tokens.colors.textMuted}
                  value={generoCustom}
                  onChangeText={setGeneroCustom}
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
                        nivelJogabilidade === nivel && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                      ]}
                      onPress={() => setNivelJogabilidade(nivel)}
                    >
                      <Text
                        style={[
                          styles.smallBadgeText,
                          { color: tokens.colors.textStrong },
                          nivelJogabilidade === nivel && { color: tokens.colors.bg },
                        ]}
                      >
                        {nivel}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TextInput style={[styles.input, { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong }]} placeholder="Apelido na camisa" placeholderTextColor={tokens.colors.textMuted} value={apelidoCamisa} onChangeText={setApelidoCamisa} maxLength={15} />
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Tamanho da camisa</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {['PP', 'P', 'M', 'G', 'GG', 'EXG'].map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[
                        styles.smallBadge,
                        { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg },
                        tamanhoCamisa === t && { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
                      ]}
                      onPress={() => setTamanhoCamisa(t)}
                    >
                      <Text
                        style={[
                          styles.smallBadgeText,
                          { color: tokens.colors.textStrong },
                          tamanhoCamisa === t && { color: tokens.colors.bg },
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
              <TouchableOpacity style={[styles.smallBadge, { borderColor: tokens.colors.primary }]} onPress={() => { setNewEmail(user.email ?? ''); setShowEmailModal(true); }}>
                <Text style={[styles.smallBadgeText, { color: tokens.colors.primary }]}>Alterar</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
            <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Alterar Senha</Text>
            <Text style={[styles.subtitle, { color: tokens.colors.text }]}>Atualize sua senha para manter sua conta segura.</Text>

            <View style={styles.inputWrapper}>
              <TextInput
                style={[
                  styles.inputWithIcon,
                  { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong },
                  currentFocused && { borderColor: tokens.colors.primary },
                  currentFocused && (tokens.shadows?.soft || {}),
                ]}
                placeholder="Senha Atual"
                placeholderTextColor={tokens.colors.textMuted}
                value={currentPassword}
                onChangeText={(v) => {
                  setCurrentPassword(v);
                  setCurrentPasswordError(!v ? 'Informe sua senha atual' : null);
                }}
                secureTextEntry={!currentPasswordVisible}
                onFocus={() => setCurrentFocused(true)}
                onBlur={() => setCurrentFocused(false)}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.inputIconButton} onPress={() => setCurrentPasswordVisible((p) => !p)}>
                {currentPasswordVisible ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!currentPasswordError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{currentPasswordError}</Text>)}

            <View style={styles.inputWrapper}>
              <TextInput
                style={[
                  styles.inputWithIcon,
                  { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong },
                  newFocused && { borderColor: tokens.colors.primary },
                  newFocused && (tokens.shadows?.soft || {}),
                ]}
                placeholder="Nova Senha"
                placeholderTextColor={tokens.colors.textMuted}
                value={newPassword}
                onChangeText={(v) => {
                  setNewPassword(v);
                  setNewPasswordError(!v ? 'Informe a nova senha' : (v.length < 6 ? 'A nova senha deve ter pelo menos 6 caracteres' : null));
                }}
                secureTextEntry={!newPasswordVisible}
                onFocus={() => setNewFocused(true)}
                onBlur={() => setNewFocused(false)}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.inputIconButton} onPress={() => setNewPasswordVisible((p) => !p)}>
                {newPasswordVisible ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!newPasswordError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{newPasswordError}</Text>)}
            {!!passwordStrength && (
              <Text style={[styles.strengthText, passwordStrength === 'Fraca' ? { color: tokens.colors.danger } : passwordStrength === 'Média' ? { color: tokens.colors.accent } : { color: tokens.colors.primary } ]}>Força da senha: {passwordStrength}</Text>
            )}

            <View style={styles.inputWrapper}>
              <TextInput
                style={[
                  styles.inputWithIcon,
                  { backgroundColor: tokens.colors.bgMuted, borderColor: tokens.colors.stroke, color: tokens.colors.textStrong },
                  confirmFocused && { borderColor: tokens.colors.primary },
                  confirmFocused && (tokens.shadows?.soft || {}),
                ]}
                placeholder="Confirmar Nova Senha"
                placeholderTextColor={tokens.colors.textMuted}
                value={confirmNewPassword}
                onChangeText={(v) => {
                  setConfirmNewPassword(v);
                  setConfirmNewPasswordError(v !== newPassword ? 'A confirmação não confere' : null);
                }}
                secureTextEntry={!confirmNewPasswordVisible}
                onFocus={() => setConfirmFocused(true)}
                onBlur={() => setConfirmFocused(false)}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.inputIconButton} onPress={() => setConfirmNewPasswordVisible((p) => !p)}>
                {confirmNewPasswordVisible ? (
                  <EyeOff color={tokens.colors.textMuted} size={20} />
                ) : (
                  <Eye color={tokens.colors.textMuted} size={20} />
                )}
              </TouchableOpacity>
            </View>
            {!!confirmNewPasswordError && (<Text style={[styles.errorText, { color: tokens.colors.danger }]}>{confirmNewPasswordError}</Text>)}

            {!!passwordSuccess && (<Text style={[styles.successText, { color: tokens.colors.primary }]}>{passwordSuccess}</Text>)}

            <View style={{ alignItems: 'center', marginTop: 8 }}>
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { backgroundColor: tokens.colors.primary, width: '100%' },
                  (savingPassword || !currentPassword || !newPassword || newPassword.length < 6 || newPassword !== confirmNewPassword) && styles.buttonDisabled,
                ]}
                onPress={async () => {
                  if (!user) return;
                  if (!currentPassword) { setCurrentPasswordError('Informe sua senha atual'); return; }
                  if (!newPassword) { setNewPasswordError('Informe a nova senha'); return; }
                  if (newPassword.length < 6) { setNewPasswordError('A nova senha deve ter pelo menos 6 caracteres'); return; }
                  if (newPassword !== confirmNewPassword) { setConfirmNewPasswordError('A confirmação não confere'); return; }
                  setSavingPassword(true);
                  setPasswordSuccess(null);
                  try {
                    const email = user.email ?? '';
                    const { error: signErr } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
                    if (signErr) {
                      setCurrentPasswordError('Senha atual incorreta');
                      setSavingPassword(false);
                      return;
                    }
                    const { error } = await supabase.auth.updateUser({ password: newPassword });
                    if (error) throw error;
                    setPasswordSuccess('Senha atualizada com sucesso');
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmNewPassword('');
                  } catch (e: any) {
                    setPasswordSuccess(null);
                    Alert.alert('Erro', e?.message || 'Não foi possível alterar a senha');
                  } finally {
                    setSavingPassword(false);
                  }
                }}
                disabled={savingPassword || !currentPassword || !newPassword || newPassword.length < 6 || newPassword !== confirmNewPassword}
              >
                {savingPassword ? (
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
              disabled={saving}
            >
              <Text style={[styles.secondaryButtonText, { color: tokens.colors.textStrong }]}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: tokens.colors.primary },
                saving && styles.buttonDisabled,
              ]}
              onPress={handleSaveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={tokens.colors.bg} />
              ) : (
                <Text style={[styles.primaryButtonText, { color: tokens.colors.bg }]}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>
            </View>
          ) : (
            <View style={styles.menu}>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Telefone</Text><Text style={styles.infoValue}>{telefone || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Cidade/Estado</Text><Text style={styles.infoValue}>{cidade && estado ? `${cidade}, ${estado}` : 'Não informado'}</Text></View>
              {bio ? (<View style={styles.infoItem}><Text style={styles.infoLabel}>Bio</Text><Text style={styles.infoValue}>{bio}</Text></View>) : null}
              
              <View style={styles.infoItem}><Text style={styles.infoLabel}>CPF</Text><Text style={styles.infoValue}>{cpf || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Nascimento</Text><Text style={styles.infoValue}>{dataNascimento || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Gênero</Text><Text style={styles.infoValue}>{genero || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Nível</Text><Text style={styles.infoValue}>{nivelJogabilidade || 'Não informado'}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Camisa</Text><Text style={styles.infoValue}>{tamanhoCamisa || 'Não informado'} {apelidoCamisa ? `• "${apelidoCamisa}"` : ''}</Text></View>
              
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Seguidores</Text><Text style={styles.infoValue}>{seguidores}</Text></View>
              <View style={styles.infoItem}><Text style={styles.infoLabel}>Seguindo</Text><Text style={styles.infoValue}>{seguindo}</Text></View>
              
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
    <Modal transparent visible={showDatePicker} animationType="fade" onRequestClose={() => setShowDatePicker(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalContent}>
          <DateTimePicker
            value={tempBirthDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={new Date()}
            onChange={(event, d) => {
              if (Platform.OS === 'ios') {
                if (d) setTempBirthDate(d);
              } else {
                if (event.type === 'set' && d) {
                  const today = new Date();
                  if (d.getTime() > today.getTime()) {
                    Alert.alert('Data inválida', 'A data não pode ser no futuro');
                  } else {
                    setDataNascimento(formatDateYYYYMMDD(d));
                  }
                  setShowDatePicker(false);
                } else {
                  setShowDatePicker(false);
                }
              }
            }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 12 }}>
            <TouchableOpacity style={[styles.smallBadge]} onPress={() => setShowDatePicker(false)}>
              <Text style={styles.smallBadgeText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.smallBadge, styles.smallBadgeActive]}
              onPress={() => {
                if (!tempBirthDate) { setShowDatePicker(false); return; }
                const today = new Date();
                if (tempBirthDate.getTime() > today.getTime()) {
                  Alert.alert('Data inválida', 'A data não pode ser no futuro');
                  return;
                }
                setDataNascimento(formatDateYYYYMMDD(tempBirthDate));
                setShowDatePicker(false);
              }}
            >
              <Text style={[styles.smallBadgeText, styles.smallBadgeTextActive]}>Confirmar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
    <Modal transparent visible={showEmailModal} animationType="fade" onRequestClose={() => setShowEmailModal(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalContent}>
          <Text style={styles.title}>Alterar Email</Text>
          <TextInput style={styles.input} placeholder="Novo email" value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" keyboardType="email-address" />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
            <TouchableOpacity style={[styles.smallBadge]} onPress={() => setShowEmailModal(false)}>
              <Text style={styles.smallBadgeText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.smallBadge, styles.smallBadgeActive]} onPress={handleChangeEmail} disabled={savingEmail}>
              {savingEmail ? <ActivityIndicator color="#FFF" /> : <Text style={[styles.smallBadgeText, styles.smallBadgeTextActive]}>Salvar</Text>}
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
  header: { paddingHorizontal: 20, paddingBottom: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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
