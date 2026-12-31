import { DEFAULT_REMINDER_TIMEZONE } from '../types';

export interface ReminderPreferences {
  emailRemindersEnabled: boolean;
  timezone: string;
  lastActivityAtMs: number;
  lastReminderSentDateKey: string;
}

export interface InactivityCandidate {
  uid: string;
  email: string;
  displayName: string;
  emailRemindersEnabled: boolean;
  accountDisabled?: boolean;
  accountDeleted?: boolean;
  timezone?: string;
  lastActivityAtMs: number;
  lastReminderSentDateKey?: string;
}

export interface InactivityCheckResult {
  eligible: boolean;
  reason:
    | 'eligible'
    | 'opted_out'
    | 'disabled_or_deleted'
    | 'no_email'
    | 'no_activity_yet'
    | 'active_today_or_yesterday_partial'
    | 'already_reminded_today';
  todayKey: string;
  lastActivityKey: string | null;
  inactiveFullCalendarDays: number;
  timezone: string;
}

export const REMINDER_PREFS_STORAGE_KEY_PREFIX = 'dl_reminder_prefs_';

export const COMMON_TIMEZONES: { value: string; label: string }[] = [
  { value: 'Africa/Abidjan', label: 'Afrique de l’Ouest (Africa/Abidjan · UTC+0)' },
  { value: 'Europe/Paris', label: 'France / Belgique / Suisse (Europe/Paris)' },
  { value: 'Europe/Lisbon', label: 'Portugal (Europe/Lisbon)' },
  { value: 'America/Sao_Paulo', label: 'Brésil (America/Sao_Paulo)' },
  { value: 'America/Montreal', label: 'Québec / Canada Est (America/Montreal)' },
  { value: 'Africa/Dakar', label: 'Sénégal (Africa/Dakar)' },
  { value: 'Africa/Casablanca', label: 'Maroc (Africa/Casablanca)' },
  { value: 'UTC', label: 'Temps universel (UTC)' },
];

export function normalizeTimezone(tz?: string): string {
  const candidate = (tz || '').trim() || DEFAULT_REMINDER_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_REMINDER_TIMEZONE;
  }
}

export function getDateKeyInTimezone(timestampMs: number, timeZone: string): string {
  const safeTz = normalizeTimezone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestampMs));
  const y = parts.find((p) => p.type === 'year')?.value || '1970';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function dateKeyToUtcDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y || 1970, (m || 1) - 1, d || 1) / 86400000);
}

/**
 * Checks whether a learner has been inactive for at least 1 FULL calendar day
 * in their configured timezone (default: Africa/Abidjan).
 *
 * Example in Africa/Abidjan:
 * - Last activity: 2026-05-01
 * - Checked on: 2026-05-02 -> diff = 1 (yesterday was active, NOT 1 full missed day yet) -> NOT eligible
 * - Checked on: 2026-05-03 -> diff = 2 (entire calendar day 2026-05-02 missed) -> ELIGIBLE
 */
export function evaluateInactivityReminder(
  candidate: InactivityCandidate,
  nowMs: number = Date.now(),
): InactivityCheckResult {
  const timezone = normalizeTimezone(candidate.timezone);
  const todayKey = getDateKeyInTimezone(nowMs, timezone);

  if (candidate.accountDisabled || candidate.accountDeleted) {
    return {
      eligible: false,
      reason: 'disabled_or_deleted',
      todayKey,
      lastActivityKey: candidate.lastActivityAtMs ? getDateKeyInTimezone(candidate.lastActivityAtMs, timezone) : null,
      inactiveFullCalendarDays: 0,
      timezone,
    };
  }

  if (!candidate.email || !candidate.email.includes('@')) {
    return {
      eligible: false,
      reason: 'no_email',
      todayKey,
      lastActivityKey: candidate.lastActivityAtMs ? getDateKeyInTimezone(candidate.lastActivityAtMs, timezone) : null,
      inactiveFullCalendarDays: 0,
      timezone,
    };
  }

  if (!candidate.emailRemindersEnabled) {
    return {
      eligible: false,
      reason: 'opted_out',
      todayKey,
      lastActivityKey: candidate.lastActivityAtMs ? getDateKeyInTimezone(candidate.lastActivityAtMs, timezone) : null,
      inactiveFullCalendarDays: 0,
      timezone,
    };
  }

  if (!candidate.lastActivityAtMs || candidate.lastActivityAtMs <= 0) {
    return {
      eligible: false,
      reason: 'no_activity_yet',
      todayKey,
      lastActivityKey: null,
      inactiveFullCalendarDays: 0,
      timezone,
    };
  }

  const lastActivityKey = getDateKeyInTimezone(candidate.lastActivityAtMs, timezone);
  const calendarDayDiff = dateKeyToUtcDayNumber(todayKey) - dateKeyToUtcDayNumber(lastActivityKey);
  const fullDaysMissed = Math.max(0, calendarDayDiff - 1);

  if (candidate.lastReminderSentDateKey === todayKey) {
    return {
      eligible: false,
      reason: 'already_reminded_today',
      todayKey,
      lastActivityKey,
      inactiveFullCalendarDays: fullDaysMissed,
      timezone,
    };
  }

  if (fullDaysMissed < 1) {
    return {
      eligible: false,
      reason: 'active_today_or_yesterday_partial',
      todayKey,
      lastActivityKey,
      inactiveFullCalendarDays: 0,
      timezone,
    };
  }

  return {
    eligible: true,
    reason: 'eligible',
    todayKey,
    lastActivityKey,
    inactiveFullCalendarDays: fullDaysMissed,
    timezone,
  };
}

export function readReminderPrefs(uid: string): ReminderPreferences {
  const defaults: ReminderPreferences = {
    emailRemindersEnabled: true,
    timezone: DEFAULT_REMINDER_TIMEZONE,
    lastActivityAtMs: 0,
    lastReminderSentDateKey: '',
  };
  try {
    const raw = localStorage.getItem(`${REMINDER_PREFS_STORAGE_KEY_PREFIX}${uid}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ReminderPreferences>;
    return {
      emailRemindersEnabled: parsed.emailRemindersEnabled !== false,
      timezone: normalizeTimezone(parsed.timezone),
      lastActivityAtMs: typeof parsed.lastActivityAtMs === 'number' ? parsed.lastActivityAtMs : 0,
      lastReminderSentDateKey:
        typeof parsed.lastReminderSentDateKey === 'string' ? parsed.lastReminderSentDateKey : '',
    };
  } catch {
    return defaults;
  }
}

export function saveReminderPrefs(uid: string, patch: Partial<ReminderPreferences>): ReminderPreferences {
  const current = readReminderPrefs(uid);
  const next: ReminderPreferences = {
    emailRemindersEnabled:
      patch.emailRemindersEnabled !== undefined
        ? patch.emailRemindersEnabled
        : current.emailRemindersEnabled,
    timezone: patch.timezone ? normalizeTimezone(patch.timezone) : current.timezone,
    lastActivityAtMs:
      patch.lastActivityAtMs !== undefined ? patch.lastActivityAtMs : current.lastActivityAtMs,
    lastReminderSentDateKey:
      patch.lastReminderSentDateKey !== undefined
        ? patch.lastReminderSentDateKey
        : current.lastReminderSentDateKey,
  };
  try {
    localStorage.setItem(`${REMINDER_PREFS_STORAGE_KEY_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function recordPedagogicalActivity(uid: string, atMs: number = Date.now()): ReminderPreferences {
  return saveReminderPrefs(uid, { lastActivityAtMs: atMs });
}

export function formatReminderStatusLabel(result: InactivityCheckResult): string {
  switch (result.reason) {
    case 'eligible':
      return `Éligible au rappel (${result.inactiveFullCalendarDays} j complet${result.inactiveFullCalendarDays > 1 ? 's' : ''} sans activité)`;
    case 'opted_out':
      return 'Rappels désactivés par l’apprenant';
    case 'disabled_or_deleted':
      return 'Compte désactivé ou supprimé';
    case 'no_email':
      return 'Adresse e-mail absente';
    case 'no_activity_yet':
      return 'Aucune activité pédagogique enregistrée';
    case 'already_reminded_today':
      return 'Rappel déjà envoyé aujourd’hui (anti-doublon)';
    case 'active_today_or_yesterday_partial':
      return 'Actif récemment (moins d’1 journée complète d’inactivité)';
  }
}
