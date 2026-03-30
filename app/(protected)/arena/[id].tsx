import { useEffect } from 'react';
import { useLocalSearchParams, router } from 'expo-router';

export default function ArenaAliasRoute(): null {
  const { id } = useLocalSearchParams<{ id: string }>();

  useEffect(() => {
    if (id) router.replace(`/(protected)/arenas/${id}`);
  }, [id]);

  return null;
}
