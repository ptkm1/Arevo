import { useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import { useAuth } from '@/hooks/useAuth';
import { resyncClassRemindersFromStorageForUser } from '@/services/notifications/classReminderLocal';
import { syncTrainingEngagementNotifications } from '@/services/notifications/trainingEngagementNotifications';

/** Reaplica lembretes de aula e notificações de treino (nudge 3d, resumo mensal no último dia). */
export function PlayReminderRegistrar(): null {
  const { user } = useAuth();

  const resync = useCallback(() => {
    if (!user?.id || Platform.OS === 'web') return;
    void resyncClassRemindersFromStorageForUser(user.id).then(() =>
      syncTrainingEngagementNotifications(user.id),
    );
  }, [user?.id]);

  useEffect(() => {
    resync();
  }, [resync]);

  return null;
}
