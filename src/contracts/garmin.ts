export type GarminActivity = {
  type: string;
  minutes: number | null;
  km: number | null;
  avgHr: number | null;
};
export type RecoveryDay = {
  day: string;
  checked: string;
  sleepMinutes: number | null;
  sleepScore: number | null;
  hrv: number | null;
  battery: number | null;
  restingHr: number | null;
  stress: number | null;
  readiness: number | null;
  recoveryHours: number | null;
  acuteLoad: number | null;
  activities: GarminActivity[];
};
export type GarminHistory = { days: RecoveryDay[] };
