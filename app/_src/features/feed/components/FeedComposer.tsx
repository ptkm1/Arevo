import { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { ImageIcon, X } from 'lucide-react-native';
import { supabase } from '@/services/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useUserProfile } from '@/hooks/useUserProfile';

interface FeedComposerProps {
  onPostCreated?: () => void;
}

export function FeedComposer({ onPostCreated }: FeedComposerProps): JSX.Element {
  const { user } = useAuth();
  const { data: profile } = useUserProfile();
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [pickedUri, setPickedUri] = useState<string | null>(null);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permissão', 'Precisamos de acesso às fotos para anexar uma imagem.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const uri = result.assets[0].uri;
    setPickedUri(uri);
    setPreviewUri(uri);
  };

  const clearImage = () => {
    setPickedUri(null);
    setPreviewUri(null);
  };

  const handleSubmit = async () => {
    if (!user) {
      Alert.alert('Faça login', 'Entre na sua conta para publicar no feed.');
      return;
    }
    const trimmed = content.trim();
    if (!trimmed && !pickedUri) {
      Alert.alert('Vazio', 'Escreva algo ou adicione uma imagem.');
      return;
    }
    setSubmitting(true);
    try {
      let imageUrl: string | null = null;
      if (pickedUri) {
        const manipulated = await ImageManipulator.manipulateAsync(
          pickedUri,
          [{ resize: { width: 1600 } }],
          { format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 },
        );
        const resp = await fetch(manipulated.uri);
        const ab = await resp.arrayBuffer();
        const bytes = new Uint8Array(ab);
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
        const filePath = `${user.id}/${fileName}`;
        const { error: uploadError } = await supabase.storage
          .from('post-images')
          .upload(filePath, bytes as never, {
            contentType: 'image/jpeg',
            upsert: false,
          });
        if (uploadError) throw uploadError;
        const { data: pub } = supabase.storage.from('post-images').getPublicUrl(filePath);
        imageUrl = pub.publicUrl;
      }

      const { error } = await supabase.from('posts').insert({
        content: trimmed,
        user_id: user.id,
        image_url: imageUrl,
      });
      if (error) throw error;
      setContent('');
      clearImage();
      onPostCreated?.();
    } catch {
      Alert.alert('Erro', 'Não foi possível publicar agora.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Compartilhe sua atividade</Text>
      <Text style={styles.hint}>
        {profile?.nome ? `Olá, ${profile.nome}` : 'Quais são as novidades?'}
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Conte para a comunidade sobre seu treino..."
        placeholderTextColor="#9CA3AF"
        multiline
        value={content}
        onChangeText={setContent}
      />
      {previewUri ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri: previewUri }} style={styles.preview} />
          <Pressable style={styles.removeImg} onPress={clearImage}>
            <X color="#FFFFFF" size={18} />
          </Pressable>
        </View>
      ) : null}
      <View style={styles.toolbar}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={pickImage}
          disabled={submitting}
          accessibilityLabel="Anexar imagem"
        >
          <ImageIcon color="#2563EB" size={22} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.publishBtn, submitting && styles.publishBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.publishText}>
            {submitting ? 'Publicando...' : 'Publicar'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default FeedComposer;

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  hint: {
    fontSize: 13,
    color: '#6B7280',
  },
  input: {
    minHeight: 80,
    maxHeight: 160,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: '#111827',
  },
  previewWrap: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  preview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  removeImg: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 16,
    padding: 6,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    padding: 8,
  },
  publishBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  publishBtnDisabled: {
    opacity: 0.6,
  },
  publishText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
});
