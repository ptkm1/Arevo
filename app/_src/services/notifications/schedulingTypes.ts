export type ClassReminderStoredEntry = {
  notificationId: string;
  userId: string;
  aulaId: string;
  dataAula: string;
  titulo: string;
  horario: string;
  arenaNome: string;
  arenaCidade: string | null;
  classStartIso: string;
  reminderFireAtIso: string;
  minutesBefore: number;
};

export type TrainingSessionEntry = {
  userId: string;
  aulaId: string;
  dataAulaYmd: string;
  loggedAt: string;
};

export type SchedulingBundle = {
  reminders: ClassReminderStoredEntry[];
  trainingSessions: TrainingSessionEntry[];
};
