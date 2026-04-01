import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { supabase } from '@/services/supabase/client';
import { useAuth } from '@/hooks/useAuth';

interface Author {
  nome: string;
  avatar_url: string | null;
  userId: string | null;
  isBot: boolean;
}

interface CommentRow {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  profiles: { nome: string | null; avatar_url: string | null };
}

export default function PostDetailScreen(): JSX.Element {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState<string | null>(null);
  const [postCreatedAt, setPostCreatedAt] = useState('');
  const [author, setAuthor] = useState<Author | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [meProfile, setMeProfile] = useState<{ nome: string | null; avatar_url: string | null } | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    try {
      const { data: postRow, error: postErr } = await supabase
        .from('posts')
        .select('id, content, image_url, created_at, user_id, bot_id, bot_profiles(*)')
        .eq('id', postId)
        .single();

      if (postErr || !postRow) {
        setAuthor(null);
        setPostContent('');
        setPostImage(null);
        setPostCreatedAt('');
        setComments([]);
        return;
      }

      setPostContent(postRow.content);
      setPostImage(postRow.image_url);
      setPostCreatedAt(postRow.created_at);

      const botRaw = postRow.bot_profiles;
      const bot = Array.isArray(botRaw) ? botRaw[0] : botRaw;

      if (postRow.bot_id && bot) {
        setAuthor({
          nome: bot.nome,
          avatar_url: bot.avatar_url,
          userId: null,
          isBot: true,
        });
      } else if (postRow.user_id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('nome, avatar_url')
          .eq('user_id', postRow.user_id)
          .maybeSingle();
        setAuthor({
          nome: profileData?.nome ?? 'Usuário',
          avatar_url: profileData?.avatar_url ?? null,
          userId: postRow.user_id,
          isBot: false,
        });
      } else {
        setAuthor({ nome: 'Usuário', avatar_url: null, userId: null, isBot: false });
      }

      const { data: commentsData, error: commentsErr } = await supabase
        .from('post_comments')
        .select('id, content, created_at, user_id')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (commentsErr) throw commentsErr;

      const userIds = commentsData?.map((c) => c.user_id) ?? [];
      let withProfiles: CommentRow[] = [];
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('user_id, nome, avatar_url')
          .in('user_id', userIds);
        const pmap = new Map((profilesData ?? []).map((p) => [p.user_id, p]));
        withProfiles =
          commentsData?.map((c) => ({
            ...c,
            profiles: pmap.get(c.user_id) ?? { nome: 'Usuário', avatar_url: null },
          })) ?? [];
      }
      setComments(withProfiles);
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar a publicação.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('nome, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) setMeProfile(data);
    })();
  }, [user]);

  const submitComment = async () => {
    const text = newComment.trim();
    if (!text || !user || !postId || !author) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from('post_comments').insert({
        post_id: postId,
        user_id: user.id,
        content: text,
      });
      if (error) throw error;

      if (!author.isBot && author.userId && user.id !== author.userId) {
        const { data: commenterProfile } = await supabase
          .from('profiles')
          .select('nome')
          .eq('user_id', user.id)
          .maybeSingle();
        await supabase.functions.invoke('create-system-notification', {
          body: {
            user_id: author.userId,
            title: 'Novo comentário',
            message: `${commenterProfile?.nome ?? 'Alguém'} comentou na sua publicação`,
            type: 'post_comment',
            metadata: {
              post_id: postId,
              commenter_id: user.id,
            },
          },
        });
      }
      setNewComment('');
      await load();
    } catch {
      Alert.alert('Erro', 'Não foi possível enviar o comentário.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </SafeAreaView>
    );
  }

  if (!author) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.muted}>Publicação não encontrada</Text>
        <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
          <Text style={styles.backLinkText}>Voltar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <ArrowLeft color="#111827" size={24} />
          </Pressable>
          <Text style={styles.topTitle}>Publicação</Text>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.postBlock}>
            <View style={styles.row}>
              <View style={styles.avatar}>
                {author.avatar_url ? (
                  <Image source={{ uri: author.avatar_url }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarFb}>{author.nome[0] ?? 'U'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.authorName}>{author.nome}</Text>
                <Text style={styles.time}>
                  {formatDistanceToNow(new Date(postCreatedAt), {
                    addSuffix: true,
                    locale: ptBR,
                  })}
                </Text>
              </View>
            </View>
            {postContent ? <Text style={styles.postText}>{postContent}</Text> : null}
            {postImage ? (
              <Image source={{ uri: postImage }} style={styles.postImage} resizeMode="cover" />
            ) : null}
          </View>

          <Text style={styles.commentsTitle}>Comentários</Text>
          {comments.length === 0 ? (
            <Text style={styles.emptyComments}>Seja o primeiro a comentar!</Text>
          ) : (
            comments.map((c) => (
              <View key={c.id} style={styles.commentRow}>
                <View style={styles.avatarSm}>
                  {c.profiles.avatar_url ? (
                    <Image
                      source={{ uri: c.profiles.avatar_url }}
                      style={styles.avatarImgSm}
                    />
                  ) : (
                    <Text style={styles.avatarFbSm}>{c.profiles.nome?.[0] ?? 'U'}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.commentMeta}>
                    <Text style={styles.commentAuthor}>{c.profiles.nome ?? 'Usuário'}</Text>
                    <Text style={styles.commentTime}>
                      {formatDistanceToNow(new Date(c.created_at), {
                        addSuffix: true,
                        locale: ptBR,
                      })}
                    </Text>
                  </View>
                  <Text style={styles.commentBody}>{c.content}</Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {user ? (
          <View style={styles.composer}>
            <View style={styles.avatarSm}>
              {meProfile?.avatar_url ? (
                <Image source={{ uri: meProfile.avatar_url }} style={styles.avatarImgSm} />
              ) : (
                <Text style={styles.avatarFbSm}>{meProfile?.nome?.[0] ?? 'U'}</Text>
              )}
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <TextInput
                style={styles.input}
                placeholder="Escreva um comentário..."
                placeholderTextColor="#9CA3AF"
                multiline
                value={newComment}
                onChangeText={setNewComment}
              />
              <TouchableOpacity
                style={[styles.sendBtn, (!newComment.trim() || submitting) && styles.sendBtnOff]}
                onPress={submitComment}
                disabled={!newComment.trim() || submitting}
              >
                <Text style={styles.sendBtnText}>{submitting ? 'Enviando...' : 'Comentar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <Text style={styles.loginHint}>Faça login para comentar.</Text>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F9FAFB' },
  flex: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF',
  },
  muted: { color: '#6B7280', fontSize: 16 },
  backLink: { marginTop: 16 },
  backLinkText: { color: '#2563EB', fontWeight: '600' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  backBtn: { padding: 4 },
  topTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  scrollContent: { paddingBottom: 24 },
  postBlock: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    gap: 12,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#DBEAFE',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: 48, height: 48, borderRadius: 24 },
  avatarFb: { fontSize: 20, fontWeight: '700', color: '#1D4ED8' },
  authorName: { fontSize: 17, fontWeight: '700', color: '#111827' },
  time: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  postText: { fontSize: 16, color: '#1F2937', lineHeight: 24 },
  postImage: {
    width: '100%',
    minHeight: 220,
    maxHeight: 400,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  commentsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  emptyComments: {
    textAlign: 'center',
    color: '#9CA3AF',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  commentRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  avatarSm: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImgSm: { width: 36, height: 36, borderRadius: 18 },
  avatarFbSm: { fontSize: 14, fontWeight: '700', color: '#4B5563' },
  commentMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  commentAuthor: { fontSize: 14, fontWeight: '700', color: '#111827' },
  commentTime: { fontSize: 12, color: '#9CA3AF' },
  commentBody: { fontSize: 14, color: '#374151', marginTop: 4, lineHeight: 20 },
  composer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  input: {
    minHeight: 72,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: '#111827',
    textAlignVertical: 'top',
  },
  sendBtn: {
    alignSelf: 'flex-end',
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  sendBtnOff: { opacity: 0.5 },
  sendBtnText: { color: '#FFFFFF', fontWeight: '600' },
  loginHint: {
    textAlign: 'center',
    color: '#6B7280',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
});
