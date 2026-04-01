import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Heart, MessageCircle, Share2, UserPlus } from 'lucide-react-native';
import { supabase } from '@/services/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { FeedActivity } from '../hooks/useCommunityFeed';

interface FeedPostCardProps {
  activity: FeedActivity;
}

export function FeedPostCard({ activity }: FeedPostCardProps): JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [liking, setLiking] = useState(false);
  const [following, setFollowing] = useState(false);

  const showFollow =
    !activity.isBot &&
    activity.userId &&
    !activity.isFollowing &&
    user &&
    activity.userId !== user.id;

  const handleLike = async () => {
    if (!user) {
      Alert.alert('Login', 'Faça login para curtir publicações.');
      return;
    }
    setLiking(true);
    try {
      if (activity.isLiked) {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', activity.id)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('post_likes').insert({
          post_id: activity.id,
          user_id: user.id,
        });
        if (error) throw error;

        if (
          !activity.isBot &&
          activity.userId &&
          user.id !== activity.userId
        ) {
          const { data: likerProfile } = await supabase
            .from('profiles')
            .select('nome')
            .eq('user_id', user.id)
            .maybeSingle();
          const likerName = likerProfile?.nome ?? 'Alguém';
          await supabase.functions.invoke('create-system-notification', {
            body: {
              user_id: activity.userId,
              title: 'Nova curtida',
              message: `${likerName} curtiu sua publicação`,
              type: 'post_like',
              metadata: {
                post_id: activity.id,
                liker_id: user.id,
                liker_name: likerName,
              },
            },
          });
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['community-feed'] });
    } catch {
      Alert.alert('Erro', 'Não foi possível atualizar a curtida.');
    } finally {
      setLiking(false);
    }
  };

  const handleFollow = async () => {
    if (!user || !activity.userId) return;
    setFollowing(true);
    try {
      const { error } = await supabase.from('follows').insert({
        follower_id: user.id,
        following_id: activity.userId,
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['community-feed'] });
    } catch {
      Alert.alert('Erro', 'Não foi possível seguir este usuário.');
    } finally {
      setFollowing(false);
    }
  };

  const handleShare = async () => {
    const url = `arevoapp://feed/${activity.id}`;
    try {
      await Share.share({
        message: `Publicação no Arevo\n${url}`,
        url: undefined,
      });
    } catch {
      Alert.alert('Erro', 'Não foi possível compartilhar.');
    }
  };

  const openPost = () => {
    router.push(`/(protected)/feed/${activity.id}`);
  };

  const openProfile = () => {
    if (activity.isBot || !activity.userId) return;
    if (user && activity.userId === user.id) {
      router.push('/(protected)/profile');
      return;
    }
    Alert.alert(
      'Perfil',
      'Em breve você poderá ver o perfil de outros atletas pelo app.',
    );
  };

  return (
    <View style={styles.card}>
      <Pressable style={styles.header} onPress={openProfile} disabled={activity.isBot}>
        <View style={styles.avatar}>
          {activity.userAvatar ? (
            <Image source={{ uri: activity.userAvatar }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarFallback}>{activity.userName[0] ?? 'A'}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.headerRow}>
            <Pressable onPress={openProfile} disabled={activity.isBot}>
              <Text style={styles.author}>{activity.userName}</Text>
            </Pressable>
            {showFollow ? (
              <Pressable
                style={styles.followBtn}
                onPress={handleFollow}
                disabled={following}
              >
                {following ? (
                  <ActivityIndicator size="small" color="#2563EB" />
                ) : (
                  <>
                    <UserPlus color="#2563EB" size={14} />
                    <Text style={styles.followText}>Seguir</Text>
                  </>
                )}
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.timestamp}>
            {formatDistanceToNow(new Date(activity.createdAt), {
              addSuffix: true,
              locale: ptBR,
            })}
          </Text>
        </View>
      </Pressable>

      <Pressable onPress={openPost}>
        {activity.content ? <Text style={styles.content}>{activity.content}</Text> : null}
        {activity.imageUrl ? (
          <Image source={{ uri: activity.imageUrl }} style={styles.image} />
        ) : null}
      </Pressable>

      <View style={styles.actions}>
        <Pressable style={styles.actionBtn} onPress={handleLike} disabled={liking}>
          {liking ? (
            <ActivityIndicator size="small" color="#EF4444" />
          ) : (
            <Heart
              size={22}
              color={activity.isLiked ? '#EF4444' : '#6B7280'}
              fill={activity.isLiked ? '#EF4444' : 'transparent'}
            />
          )}
          {(activity.likesCount ?? 0) > 0 ? (
            <Text style={styles.actionCount}>{activity.likesCount}</Text>
          ) : null}
        </Pressable>

        <Pressable style={styles.actionBtn} onPress={openPost}>
          <MessageCircle size={22} color="#6B7280" />
          {(activity.commentsCount ?? 0) > 0 ? (
            <Text style={styles.actionCount}>{activity.commentsCount}</Text>
          ) : null}
        </Pressable>

        <Pressable style={styles.actionBtn} onPress={handleShare}>
          <Share2 size={22} color="#6B7280" />
        </Pressable>
      </View>
    </View>
  );
}

export default FeedPostCard;

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    padding: 16,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarFallback: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  author: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
  },
  followText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
  },
  timestamp: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  content: {
    fontSize: 15,
    color: '#1F2937',
    lineHeight: 22,
  },
  image: {
    width: '100%',
    height: 240,
    borderRadius: 16,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  actionCount: {
    fontSize: 14,
    color: '#4B5563',
    fontWeight: '500',
  },
});
