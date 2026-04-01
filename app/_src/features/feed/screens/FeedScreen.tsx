import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/hooks/useAuth';
import { FeedComposer } from '../components/FeedComposer';
import { FeedPostCard } from '../components/FeedPostCard';
import { FeedActivityCard } from '../components/FeedActivityCard';
import { useCommunityFeed, type FeedActivity } from '../hooks/useCommunityFeed';

export default function FeedScreen(): JSX.Element {
  const { user, loading: authLoading } = useAuth();
  const {
    data: activities = [],
    isLoading,
    refetch,
  } = useCommunityFeed(user?.id);

  if (authLoading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </SafeAreaView>
    );
  }

  const renderItem = ({ item }: { item: FeedActivity }) =>
    item.type === 'post' ? (
      <FeedPostCard activity={item} />
    ) : (
      <FeedActivityCard activity={item} />
    );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenTitle title="Feed da Comunidade" />
      <View style={styles.body}>
        {isLoading ? (
          <ActivityIndicator style={{ marginTop: 24 }} size="large" color="#2563EB" />
        ) : (
          <FlatList
            data={activities}
            keyExtractor={(item) => `${item.type}-${item.id}`}
            renderItem={renderItem}
            ListHeaderComponent={
              user ? <FeedComposer onPostCreated={() => refetch()} /> : null
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyText}>
                  {user
                    ? 'Nenhuma atividade ainda. Seja o primeiro a publicar!'
                    : 'Entre na sua conta para publicar e interagir com curtidas e comentários.'}
                </Text>
              </View>
            }
            ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF',
  },
  listContent: {
    paddingBottom: 32,
    paddingTop: 8,
    flexGrow: 1,
  },
  empty: {
    marginTop: 32,
    padding: 24,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyText: {
    textAlign: 'center',
    color: '#6B7280',
  },
});
