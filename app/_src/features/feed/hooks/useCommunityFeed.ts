import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/services/supabase/client';

export type ActivityType = 'post' | 'class' | 'tournament';

export interface FeedActivity {
  id: string;
  type: ActivityType;
  createdAt: string;
  /** Autor humano (null em posts só de bot) */
  userId: string | null;
  userName: string;
  userAvatar?: string | null;
  content?: string;
  imageUrl?: string | null;
  classTitle?: string;
  classDate?: string;
  arenaName?: string;
  tournamentName?: string;
  tournamentCategory?: string;
  partnerName?: string;
  /** Metadados de post (alinhado ao feed web) */
  isBot?: boolean;
  likesCount?: number;
  isLiked?: boolean;
  commentsCount?: number;
  isFollowing?: boolean;
}

interface BotProfile {
  id: string;
  nome: string;
  avatar_url: string | null;
  bio: string | null;
  cidade: string | null;
}

interface ProfileRow {
  user_id: string;
  nome: string | null;
  avatar_url: string | null;
}

type PostRow = {
  id: string;
  content: string;
  image_url: string | null;
  created_at: string;
  user_id: string | null;
  bot_id: string | null;
  bot_profiles: BotProfile | BotProfile[] | null;
};

function intercalateFeed(
  followingPosts: FeedActivity[],
  discoveryPosts: FeedActivity[],
  botPosts: FeedActivity[],
): FeedActivity[] {
  const result: FeedActivity[] = [];
  let followingIndex = 0;
  let discoveryIndex = 0;
  let botIndex = 0;
  let position = 0;

  while (
    followingIndex < followingPosts.length ||
    discoveryIndex < discoveryPosts.length ||
    botIndex < botPosts.length
  ) {
    if (position > 0 && position % 6 === 5 && botIndex < botPosts.length) {
      result.push(botPosts[botIndex++]);
    } else if (position > 0 && position % 4 === 3 && discoveryIndex < discoveryPosts.length) {
      result.push(discoveryPosts[discoveryIndex++]);
    } else if (followingIndex < followingPosts.length) {
      result.push(followingPosts[followingIndex++]);
    } else if (discoveryIndex < discoveryPosts.length) {
      result.push(discoveryPosts[discoveryIndex++]);
    } else if (botIndex < botPosts.length) {
      result.push(botPosts[botIndex++]);
    }
    position++;
  }

  return result;
}

function normalizeBotProfile(raw: BotProfile | BotProfile[] | null): BotProfile | undefined {
  if (!raw) return undefined;
  return Array.isArray(raw) ? raw[0] : raw;
}

const fetchCommunityFeed = async (userId?: string): Promise<FeedActivity[]> => {
  let userFollowingIds: string[] = [];
  if (userId) {
    const { data: followingData } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', userId);
    userFollowingIds = followingData?.map((f) => f.following_id) ?? [];
  }

  const { data: postsData } = await supabase
    .from('posts')
    .select('*, bot_profiles(*)')
    .order('created_at', { ascending: false })
    .limit(100);

  const posts = (postsData ?? []) as PostRow[];

  const allUserIds = [
    ...new Set(posts.map((p) => p.user_id).filter((id): id is string => Boolean(id))),
  ];

  let profilesMap = new Map<string, ProfileRow>();
  if (allUserIds.length > 0) {
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('user_id, nome, avatar_url')
      .in('user_id', allUserIds);
    profilesMap = new Map((profilesData ?? []).map((p) => [p.user_id, p]));
  }

  const { data: likesData } = await supabase.from('post_likes').select('post_id, user_id');
  const { data: commentsData } = await supabase.from('post_comments').select('post_id');

  const likesMap = new Map<string, { count: number; isLiked: boolean }>();
  likesData?.forEach((like) => {
    const current = likesMap.get(like.post_id) ?? { count: 0, isLiked: false };
    likesMap.set(like.post_id, {
      count: current.count + 1,
      isLiked: current.isLiked || like.user_id === userId,
    });
  });

  const commentsMap = new Map<string, number>();
  commentsData?.forEach((comment) => {
    commentsMap.set(comment.post_id, (commentsMap.get(comment.post_id) ?? 0) + 1);
  });

  const followingPosts: FeedActivity[] = [];
  const discoveryPosts: FeedActivity[] = [];
  const botPosts: FeedActivity[] = [];

  posts.forEach((post) => {
    const bot = normalizeBotProfile(post.bot_profiles);
    const isBot = post.bot_id !== null;
    const isOwnPost = Boolean(userId && post.user_id === userId);
    const isFollowing = post.user_id ? userFollowingIds.includes(post.user_id) : false;
    const profile = post.user_id ? profilesMap.get(post.user_id) : undefined;

    const activity: FeedActivity = {
      id: post.id,
      type: 'post',
      createdAt: post.created_at,
      userId: post.user_id,
      userName: isBot && bot ? bot.nome : profile?.nome ?? 'Usuário',
      userAvatar: isBot && bot ? bot.avatar_url : profile?.avatar_url ?? null,
      content: post.content,
      imageUrl: post.image_url,
      isBot,
      likesCount: likesMap.get(post.id)?.count ?? 0,
      isLiked: likesMap.get(post.id)?.isLiked ?? false,
      commentsCount: commentsMap.get(post.id) ?? 0,
      isFollowing: isFollowing || isOwnPost,
    };

    if (isBot) {
      botPosts.push(activity);
    } else if (isOwnPost || isFollowing) {
      followingPosts.push(activity);
    } else {
      discoveryPosts.push(activity);
    }
  });

  followingPosts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  discoveryPosts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  botPosts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const postActivities = intercalateFeed(followingPosts, discoveryPosts, botPosts);

  if (!userId) {
    return postActivities;
  }

  const userIds = Array.from(new Set([...userFollowingIds, userId]));
  if (userIds.length === 0) {
    return postActivities;
  }

  const [{ data: classEnrollments }, { data: tournamentEnrollments }] = await Promise.all([
    supabase
      .from('inscricoes_aulas')
      .select('id, user_id, data_aula, data_inscricao, aulas ( titulo, arenas ( nome ) )')
      .in('user_id', userIds)
      .order('data_inscricao', { ascending: false })
      .limit(30),
    supabase
      .from('inscricoes_campeonatos')
      .select(
        'id, competidor1_id, competidor2_id, created_at, campeonatos ( nome ), categorias_campeonatos ( nome_categoria )',
      )
      .or(
        `competidor1_id.in.(${userIds.join(',')}),competidor2_id.in.(${userIds.join(',')})`,
      )
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  const profileIds = Array.from(
    new Set([
      ...(classEnrollments?.map((c) => c.user_id) ?? []),
      ...(tournamentEnrollments?.flatMap((t) => [t.competidor1_id, t.competidor2_id]) ?? []),
    ]),
  );

  let profileMap = new Map<string, ProfileRow>();
  if (profileIds.length > 0) {
    const { data: extraProfiles } = await supabase
      .from('profiles')
      .select('user_id, nome, avatar_url')
      .in('user_id', profileIds);
    profileMap = new Map((extraProfiles ?? []).map((p) => [p.user_id, p]));
  }

  const otherActivities: FeedActivity[] = [];

  classEnrollments?.forEach((enrollment) => {
    const athlete = profileMap.get(enrollment.user_id);
    otherActivities.push({
      id: enrollment.id,
      type: 'class',
      createdAt: enrollment.data_inscricao,
      userId: enrollment.user_id,
      userName: athlete?.nome ?? 'Atleta',
      userAvatar: athlete?.avatar_url,
      classTitle: enrollment.aulas?.titulo ?? 'Aula',
      classDate: enrollment.data_aula,
      arenaName: enrollment.aulas?.arenas?.nome ?? 'Arena',
    });
  });

  tournamentEnrollments?.forEach((enrollment) => {
    const first = profileMap.get(enrollment.competidor1_id);
    const second = profileMap.get(enrollment.competidor2_id);
    otherActivities.push({
      id: enrollment.id,
      type: 'tournament',
      createdAt: enrollment.created_at,
      userId: enrollment.competidor1_id,
      userName: first?.nome ?? 'Competidor',
      userAvatar: first?.avatar_url,
      tournamentName: enrollment.campeonatos?.nome ?? 'Campeonato',
      tournamentCategory: enrollment.categorias_campeonatos?.nome_categoria ?? 'Categoria',
      partnerName: second?.nome ?? 'Parceiro',
    });
  });

  return [...postActivities, ...otherActivities].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
};

export const useCommunityFeed = (userId?: string) =>
  useQuery({
    queryKey: ['community-feed', userId ?? 'guest'],
    queryFn: () => fetchCommunityFeed(userId),
  });

export default useCommunityFeed;
