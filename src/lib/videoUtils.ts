export type VideoSourceKind = 'youtube' | 'vimeo' | 'direct' | 'invalid' | 'empty';

export interface VideoSourceInfo {
  kind: VideoSourceKind;
  label: string;
  embedUrl: string | null;
  autoThumbnailUrl: string | null;
  isUnlistedVimeo?: boolean;
  errorMessage?: string;
}

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;
const VIMEO_ID_RE = /^[0-9]{5,15}$/;
const VIMEO_HASH_RE = /^[a-zA-Z0-9]{6,32}$/;

function parseStartSeconds(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return secs > 0 && secs <= 86400 ? secs : null;
  }
  const match = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (match && (match[1] || match[2] || match[3])) {
    const total =
      (Number(match[1] || 0) * 3600) +
      (Number(match[2] || 0) * 60) +
      Number(match[3] || 0);
    return total > 0 && total <= 86400 ? total : null;
  }
  return null;
}

function parseYouTubeDetails(parsed: URL): { id: string; startSeconds: number | null } | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);
  let id: string | null = null;

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    if (['embed', 'shorts', 'live', 'v'].includes(segments[0] || '')) {
      id = segments[1] || null;
    } else if (host !== 'youtube-nocookie.com') {
      id = parsed.searchParams.get('v');
    }
  } else if (host === 'youtu.be') {
    id = segments[0] || null;
  }

  if (!id || !YOUTUBE_ID_RE.test(id)) return null;
  const startSeconds =
    parseStartSeconds(parsed.searchParams.get('start')) ??
    parseStartSeconds(parsed.searchParams.get('t'));
  return { id, startSeconds };
}

function parseVimeoDetails(parsed: URL): { id: string; hash: string | null } | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  let pathHash: string | null = null;

  if (host === 'player.vimeo.com' && segments[0] === 'video') {
    id = segments[1] || null;
    pathHash = segments[2] || null;
  } else if (host === 'vimeo.com') {
    if (segments.length >= 2 && segments[0] === 'channels') {
      id = segments[2] || null;
    } else if (segments.length >= 3 && segments[0] === 'groups' && segments[2] === 'videos') {
      id = segments[3] || null;
    } else if (segments[0] === 'video') {
      id = segments[1] || null;
      pathHash = segments[2] || null;
    } else {
      id = segments[0] || null;
      pathHash = segments[1] || null;
    }
  }

  if (!id || !VIMEO_ID_RE.test(id)) return null;

  const queryHash = parsed.searchParams.get('h');
  const candidateHash =
    queryHash && VIMEO_HASH_RE.test(queryHash)
      ? queryHash
      : pathHash && VIMEO_HASH_RE.test(pathHash)
        ? pathHash
        : null;

  return { id, hash: candidateHash };
}

export function getYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parseYouTubeDetails(parsed)?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Safely parses a user-supplied video URL and returns an embeddable HTTPS URL
 * (YouTube public/unlisted or Vimeo public/unlisted with privacy hash preserved)
 * or null if unsafe/unsupported.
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

  const yt = parseYouTubeDetails(parsed);
  if (yt) {
    const params = new URLSearchParams({ rel: '0', modestbranding: '1' });
    if (yt.startSeconds) params.set('start', String(yt.startSeconds));
    return `https://www.youtube.com/embed/${yt.id}?${params.toString()}`;
  }

  const vimeo = parseVimeoDetails(parsed);
  if (vimeo) {
    const base = `https://player.vimeo.com/video/${vimeo.id}`;
    return vimeo.hash ? `${base}?h=${encodeURIComponent(vimeo.hash)}` : base;
  }

  return null;
}

/**
 * Classifies a video URL for instant admin feedback, automatic YouTube
 * thumbnail extraction, and consistent source badges across the app.
 */
export function getVideoSourceInfo(rawUrl: string): VideoSourceInfo {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { kind: 'empty', label: '', embedUrl: null, autoThumbnailUrl: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      kind: 'invalid',
      label: 'Lien invalide',
      embedUrl: null,
      autoThumbnailUrl: null,
      errorMessage: 'Veuillez saisir une URL complète commençant par https://',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      kind: 'invalid',
      label: 'HTTPS requis',
      embedUrl: null,
      autoThumbnailUrl: null,
      errorMessage: 'Pour des raisons de sécurité, le lien vidéo doit commencer par https://',
    };
  }

  const yt = parseYouTubeDetails(parsed);
  if (yt) {
    const params = new URLSearchParams({ rel: '0', modestbranding: '1' });
    if (yt.startSeconds) params.set('start', String(yt.startSeconds));
    return {
      kind: 'youtube',
      label: 'YouTube',
      embedUrl: `https://www.youtube.com/embed/${yt.id}?${params.toString()}`,
      autoThumbnailUrl: `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`,
    };
  }

  const vimeo = parseVimeoDetails(parsed);
  if (vimeo) {
    const base = `https://player.vimeo.com/video/${vimeo.id}`;
    return {
      kind: 'vimeo',
      label: vimeo.hash ? 'Vimeo (non répertoriée)' : 'Vimeo',
      embedUrl: vimeo.hash ? `${base}?h=${encodeURIComponent(vimeo.hash)}` : base,
      autoThumbnailUrl: null,
      isUnlistedVimeo: Boolean(vimeo.hash),
    };
  }

  if (isDirectVideoUrl(trimmed)) {
    return {
      kind: 'direct',
      label: 'Vidéo directe HTTPS',
      embedUrl: null,
      autoThumbnailUrl: null,
    };
  }

  return {
    kind: 'invalid',
    label: 'Plateforme non reconnue',
    embedUrl: null,
    autoThumbnailUrl: null,
    errorMessage:
      'Utilisez un lien YouTube (watch, youtu.be, shorts, live), Vimeo (public ou non répertorié avec identifiant de confidentialité) ou une vidéo directe MP4/WebM/MOV en https://.',
  };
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

  let lowerPath = parsed.pathname.toLowerCase();
  try {
    lowerPath = decodeURIComponent(parsed.pathname).toLowerCase();
  } catch {
    // Keep raw pathname if percent-encoding is malformed
  }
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

/**
 * Infers an explicit HTML5 video MIME type from a URL path so browsers can
 * better evaluate codec support for MP4, M4V, MOV, WebM, OGV, and 3GP.
 */
export function getVideoMimeType(rawUrl: string): string | undefined {
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  let lowerPath = trimmed.toLowerCase();
  try {
    const parsed = new URL(trimmed);
    lowerPath = decodeURIComponent(parsed.pathname).toLowerCase();
  } catch {
    // fallback to trimmed string without query
    lowerPath = trimmed.split('?')[0].toLowerCase();
  }
  if (lowerPath.endsWith('.mp4') || lowerPath.endsWith('.m4v')) return 'video/mp4';
  if (lowerPath.endsWith('.mov')) return 'video/quicktime';
  if (lowerPath.endsWith('.webm')) return 'video/webm';
  if (lowerPath.endsWith('.ogv') || lowerPath.endsWith('.ogg')) return 'video/ogg';
  if (lowerPath.endsWith('.3gp')) return 'video/3gpp';
  return undefined;
}

/**
 * Returns true if the URL points to a PDF document over HTTPS.
 */
export function isPdfUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    let lowerPath = parsed.pathname.toLowerCase();
    try {
      lowerPath = decodeURIComponent(parsed.pathname).toLowerCase();
    } catch {
      // keep raw path
    }
    return lowerPath.endsWith('.pdf') || lowerPath.includes('.pdf?');
  } catch {
    return false;
  }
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
