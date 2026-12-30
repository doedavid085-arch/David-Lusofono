/**
 * Safely parses a user-supplied video URL and returns an embeddable HTTPS URL
 * (YouTube or Vimeo) or null if unsafe/unsupported.
 */
export function getSafeVideoEmbedUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // YouTube
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (parsed.pathname.startsWith('/embed/')) {
      const id = parsed.pathname.split('/')[2];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)
        ? `https://www.youtube.com/embed/${id}?rel=0`
        : null;
    }
    if (parsed.pathname.startsWith('/shorts/')) {
      const id = parsed.pathname.split('/')[2];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)
        ? `https://www.youtube.com/embed/${id}?rel=0`
        : null;
    }
    const v = parsed.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
      return `https://www.youtube.com/embed/${v}?rel=0`;
    }
  }

  if (host === 'youtu.be') {
    const id = parsed.pathname.replace('/', '').split('/')[0];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return `https://www.youtube.com/embed/${id}?rel=0`;
    }
  }

  // Vimeo
  if (host === 'vimeo.com') {
    const id = parsed.pathname.replace('/', '').split('/')[0];
    if (id && /^[0-9]{5,15}$/.test(id)) {
      return `https://player.vimeo.com/video/${id}`;
    }
  }

  if (host === 'player.vimeo.com' && parsed.pathname.startsWith('/video/')) {
    const id = parsed.pathname.split('/')[2];
    if (id && /^[0-9]{5,15}$/.test(id)) {
      return `https://player.vimeo.com/video/${id}`;
    }
  }

  return null;
}

/**
 * Returns true if the URL points to a direct browser-playable video file
 * (e.g. Firebase Storage download URL, MP4, MOV, WebM, M4V, OGV).
 */
export function isDirectVideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;

  // Exclude known iframe platforms
  if (getSafeVideoEmbedUrl(trimmed)) return false;

  const lowerPath = decodeURIComponent(parsed.pathname).toLowerCase();
  if (/\.(mp4|mov|webm|m4v|ogv|ogg|3gp)$/.test(lowerPath)) {
    return true;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    (host.includes('firebasestorage.googleapis.com') || host.includes('firebasestorage.app')) &&
    lowerPath.includes('/media/')
  ) {
    return /\.(mp4|mov|webm|m4v|ogv|ogg|3gp)/.test(lowerPath) || lowerPath.includes('video');
  }

  return false;
}

export function isValidHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function normalizeAnswer(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:«»"'`’]/g, '')
    .replace(/\s+/g, ' ');
}

export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && 'seconds' in value && typeof (value as { seconds: unknown }).seconds === 'number') {
    return (value as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function formatShortDate(value: unknown): string {
  const ms = toMillis(value);
  if (!ms) return 'À l’instant';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}
