import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { db, storage, handleFirestoreError, OperationType } from './firebase';
import { updateUserPreferences } from './dataService';
import type {
  Announcement,
  AnnouncementType,
  CEFRLevelOrAll,
  ChallengeAttempt,
  ChallengeCategory,
  ChallengeQuestion,
  ContentVariant,
  DailyChallenge,
  MediaAsset,
  MediaKind,
  Poll,
  PollOption,
  PollVote,
  UserProfile,
} from '../types';
import { formatDateKey, toMillis } from './videoUtils';

// ---- Media Library (Firebase Storage + Firestore metadata) ----

export function detectMediaKind(mimeType: string, fileName: string): MediaKind {
  const mime = mimeType.toLowerCase();
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return 'video';
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'aac'].includes(ext)) return 'audio';
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext)) return 'image';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  return 'document';
}

export async function loadMediaAssets(isAdmin: boolean): Promise<MediaAsset[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'mediaAssets'), limit(200))
      : query(collection(db, 'mediaAssets'), where('published', '==', true), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch {
    return [];
  }
}

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 Mo (matching storage.rules)

const EXTENSION_MIME_MAP: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  ogv: 'video/ogg',
  '3gp': 'video/3gpp',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export function inferMimeType(file: File): string {
  if (file.type && file.type.trim() && file.type !== 'application/octet-stream') {
    return file.type.trim();
  }
  const ext = file.name.toLowerCase().split('.').pop() || '';
  return EXTENSION_MIME_MAP[ext] || file.type || 'application/octet-stream';
}

export function mapStorageErrorMessage(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  const serverResponse =
    err &&
    typeof err === 'object' &&
    'customData' in err &&
    (err as { customData?: { serverResponse?: unknown } }).customData?.serverResponse
      ? String((err as { customData?: { serverResponse?: unknown } }).customData?.serverResponse)
      : '';

  switch (code) {
    case 'storage/unauthorized':
      return 'Accès refusé par Firebase Storage. Vérifiez que vous êtes connecté avec doedavid456@gmail.com (e-mail vérifié) et que storage.rules est bien publié.';
    case 'storage/unauthenticated':
      return 'Vous devez être connecté pour importer un fichier.';
    case 'storage/bucket-not-found':
      return 'Firebase Storage n’est pas activé sur ce projet. Utilisez l’onglet « Lien externe (YouTube / Vimeo) » gratuitement en attendant.';
    case 'storage/quota-exceeded':
      return 'Quota de stockage Firebase dépassé. Utilisez YouTube (non répertorié) ou Vimeo en alternative gratuite.';
    case 'storage/canceled':
      return 'Importation annulée.';
    case 'storage/retry-limit-exceeded':
      return 'Délai réseau dépassé. Vérifiez votre connexion Internet et réessayez.';
    case 'storage/unknown': {
      const lowerResp = serverResponse.toLowerCase();
      if (lowerResp.includes('402') || lowerResp.includes('billing') || lowerResp.includes('blaze')) {
        return 'Firebase Storage requiert le forfait payant Blaze. Utilisez le mode gratuit « YouTube non répertorié / Vimeo » pour intégrer vos vidéos dans les cours.';
      }
      if (lowerResp.includes('404') || lowerResp.includes('not found')) {
        return 'Le bucket Firebase Storage est introuvable ou non activé. Utilisez le mode gratuit « YouTube non répertorié / Vimeo » en attendant.';
      }
      if (lowerResp.includes('403') || lowerResp.includes('permission')) {
        return 'Autorisation refusée par Firebase Storage. Utilisez le mode « YouTube non répertorié / Vimeo » en attendant ou vérifiez storage.rules.';
      }
      return 'L’import direct vers Firebase Storage n’est pas disponible actuellement (Firebase Storage exige le forfait Blaze ou l’activation du bucket). Utilisez le mode « YouTube / Vimeo » pour ajouter vos vidéos gratuitement.';
    }
    default:
      return err instanceof Error && err.message
        ? `Échec de l’import : ${err.message}`
        : 'Échec de l’import vers Firebase Storage. Utilisez le mode « YouTube / Vimeo » en attendant.';
  }
}

export interface UploadResult {
  storagePath: string;
  downloadUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export interface UploadController {
  promise: Promise<UploadResult>;
  cancel: () => void;
}

export function createCancellableUpload(
  file: File,
  folder: string,
  onProgress?: (percent: number) => void,
): UploadController {
  if (file.size <= 0) {
    return {
      promise: Promise.reject(new Error('Le fichier sélectionné est vide.')),
      cancel: () => {},
    };
  }
  if (file.size >= MAX_UPLOAD_BYTES) {
    return {
      promise: Promise.reject(
        new Error('Ce fichier dépasse la limite autorisée de 200 Mo. Compressez la vidéo ou utilisez un lien YouTube/Vimeo.'),
      ),
      cancel: () => {},
    };
  }

  const resolvedMime = inferMimeType(file);
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'general';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  const storagePath = `media/${safeFolder}/${Date.now()}_${safeName}`;
  const ref = storageRef(storage, storagePath);
  const task = uploadBytesResumable(ref, file, {
    contentType: resolvedMime,
  });

  const promise = new Promise<UploadResult>((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => reject(new Error(mapStorageErrorMessage(err))),
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            storagePath,
            downloadUrl,
            mimeType: resolvedMime,
            sizeBytes: file.size,
          });
        } catch (err) {
          reject(new Error(mapStorageErrorMessage(err)));
        }
      },
    );
  });

  return {
    promise,
    cancel: () => {
      try {
        task.cancel();
      } catch {
        // ignore cancel after completion
      }
    },
  };
}

export function uploadFileToStorage(
  file: File,
  folder: string,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  return createCancellableUpload(file, folder, onProgress).promise;
}

export async function adminSaveMediaAsset(
  adminUid: string,
  input: {
    id?: string;
    title: string;
    description?: string;
    pedagogicalNote?: string;
    thumbnailUrl?: string;
    kind: MediaKind;
    folder?: string;
    mimeType?: string;
    sizeBytes?: number;
    storagePath?: string;
    url: string;
    level: CEFRLevelOrAll;
    variant: ContentVariant;
    linkedCourseId?: string;
    linkedModuleId?: string;
    linkedLessonId?: string;
    linkedExerciseId?: string;
    published: boolean;
  },
): Promise<string> {
  try {
    const payload = {
      title: input.title.trim().slice(0, 160),
      description: (input.description || '').trim().slice(0, 500),
      pedagogicalNote: (input.pedagogicalNote || '').trim().slice(0, 2000),
      thumbnailUrl: (input.thumbnailUrl || '').trim().slice(0, 1000),
      kind: input.kind,
      folder: (input.folder || 'general').trim().slice(0, 80),
      mimeType: (input.mimeType || '').slice(0, 120),
      sizeBytes: Math.max(0, Math.round(input.sizeBytes || 0)),
      storagePath: (input.storagePath || '').slice(0, 400),
      url: input.url.trim().slice(0, 1000),
      level: input.level,
      variant: input.variant,
      linkedCourseId: (input.linkedCourseId || '').trim().slice(0, 128),
      linkedModuleId: (input.linkedModuleId || '').trim().slice(0, 128),
      linkedLessonId: (input.linkedLessonId || '').trim().slice(0, 128),
      linkedExerciseId: (input.linkedExerciseId || '').trim().slice(0, 128),
      published: input.published,
    };
    if (input.id) {
      await updateDoc(doc(db, 'mediaAssets', input.id), { ...payload, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'mediaAssets'));
    await setDoc(ref, {
      ...payload,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'mediaAssets');
  }
}

export async function adminDeleteMediaAsset(asset: MediaAsset): Promise<void> {
  try {
    if (asset.storagePath) {
      try {
        await deleteObject(storageRef(storage, asset.storagePath));
      } catch {
        // Proceed deleting Firestore doc even if remote object was already removed
      }
    }
    await deleteDoc(doc(db, 'mediaAssets', asset.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `mediaAssets/${asset.id}`);
  }
}

// ---- Daily Challenges & Streaks ----

export async function loadDailyChallenges(isAdmin: boolean): Promise<DailyChallenge[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'dailyChallenges'), limit(100))
      : query(collection(db, 'dailyChallenges'), where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DailyChallenge, 'id'>) }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch {
    return [];
  }
}

export async function loadChallengeAttemptsForUser(uid: string): Promise<ChallengeAttempt[]> {
  try {
    const q = query(collection(db, 'challengeAttempts'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChallengeAttempt, 'id'>) }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch {
    return [];
  }
}

export async function adminLoadAllChallengeAttempts(): Promise<ChallengeAttempt[]> {
  try {
    const snap = await getDocs(query(collection(db, 'challengeAttempts'), limit(300)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChallengeAttempt, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch {
    return [];
  }
}

export async function adminSaveDailyChallenge(
  adminUid: string,
  input: {
    id?: string;
    dateKey: string;
    title: string;
    description?: string;
    level: CEFRLevelOrAll;
    variant: ContentVariant;
    category: ChallengeCategory;
    videoUrl?: string;
    videoThumbnailUrl?: string;
    videoExplanation?: string;
    questions: ChallengeQuestion[];
    timeLimitSeconds?: number;
    published: boolean;
  },
): Promise<string> {
  try {
    const id = input.id || input.dateKey;
    const ref = doc(db, 'dailyChallenges', id);
    const snap = await getDoc(ref);
    const payload = {
      dateKey: input.dateKey,
      title: input.title.trim().slice(0, 140),
      description: (input.description || '').trim().slice(0, 500),
      level: input.level,
      variant: input.variant,
      category: input.category,
      videoUrl: (input.videoUrl || '').trim().slice(0, 1000),
      videoThumbnailUrl: (input.videoThumbnailUrl || '').trim().slice(0, 1000),
      videoExplanation: (input.videoExplanation || '').trim().slice(0, 1200),
      questions: input.questions.slice(0, 10),
      timeLimitSeconds: Math.max(0, Math.min(1800, Math.round(input.timeLimitSeconds || 0))),
      published: input.published,
    };
    if (snap.exists()) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...payload,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dailyChallenges');
  }
}

export async function adminDeleteDailyChallenge(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dailyChallenges', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dailyChallenges/${id}`);
  }
}

function getYesterdayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return formatDateKey(dt);
}

export async function submitChallengeAttempt(params: {
  profile: UserProfile;
  challenge: DailyChallenge;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
}): Promise<{ streakCurrent: number; streakBest: number }> {
  const { profile, challenge, scorePercent, correctCount, totalQuestions } = params;
  const attemptId = `${profile.uid}_${challenge.dateKey}`.slice(0, 128).replace(/[^a-zA-Z0-9_-]/g, '_');

  try {
    const attemptRef = doc(db, 'challengeAttempts', attemptId);
    const existing = await getDoc(attemptRef);
    if (!existing.exists()) {
      await setDoc(attemptRef, {
        userId: profile.uid,
        challengeId: challenge.id,
        dateKey: challenge.dateKey,
        challengeTitle: challenge.title.slice(0, 140),
        scorePercent: Math.max(0, Math.min(100, Math.round(scorePercent))),
        correctCount: Math.max(0, Math.round(correctCount)),
        totalQuestions: Math.max(1, Math.round(totalQuestions)),
        createdAt: serverTimestamp(),
      });
    }

    const prevDate = profile.lastChallengeDate || '';
    const yesterday = getYesterdayKey(challenge.dateKey);
    let nextStreak = profile.streakCurrent || 0;
    if (prevDate !== challenge.dateKey) {
      nextStreak = prevDate === yesterday ? nextStreak + 1 : 1;
    }
    const nextBest = Math.max(profile.streakBest || 0, nextStreak);

    await updateUserPreferences(profile.uid, {
      streakCurrent: nextStreak,
      streakBest: nextBest,
      lastChallengeDate: challenge.dateKey,
    });

    return { streakCurrent: nextStreak, streakBest: nextBest };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'challengeAttempts');
  }
}

// ---- Polls ----

export async function loadPolls(isAdmin: boolean): Promise<Poll[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'polls'), limit(100))
      : query(collection(db, 'polls'), where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Poll, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch {
    return [];
  }
}

export async function loadPollVotes(pollIds?: string[]): Promise<PollVote[]> {
  try {
    const q =
      pollIds && pollIds.length === 1
        ? query(collection(db, 'pollVotes'), where('pollId', '==', pollIds[0]), limit(500))
        : query(collection(db, 'pollVotes'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PollVote, 'id'>) }));
  } catch {
    return [];
  }
}

export async function castPollVote(params: {
  poll: Poll;
  userId: string;
  optionIds: string[];
}): Promise<void> {
  const { poll, userId, optionIds } = params;
  if (optionIds.length === 0) return;

  const voteId = poll.oneResponsePerUser
    ? `${poll.id}_${userId}`.slice(0, 128).replace(/[^a-zA-Z0-9_-]/g, '_')
    : doc(collection(db, 'pollVotes')).id;

  try {
    await setDoc(doc(db, 'pollVotes', voteId), {
      pollId: poll.id,
      userId,
      optionIds: optionIds.slice(0, 10),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pollVotes/${voteId}`);
  }
}

export async function adminSavePoll(
  adminUid: string,
  input: {
    id?: string;
    question: string;
    description?: string;
    options: PollOption[];
    allowMultiple: boolean;
    oneResponsePerUser: boolean;
    startDate: string;
    endDate: string;
    published: boolean;
  },
): Promise<string> {
  try {
    const payload = {
      question: input.question.trim().slice(0, 240),
      description: (input.description || '').trim().slice(0, 500),
      options: input.options.slice(0, 10),
      allowMultiple: input.allowMultiple,
      oneResponsePerUser: input.oneResponsePerUser,
      startDate: input.startDate,
      endDate: input.endDate,
      published: input.published,
    };
    if (input.id) {
      await updateDoc(doc(db, 'polls', input.id), { ...payload, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'polls'));
    await setDoc(ref, {
      ...payload,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'polls');
  }
}

export async function adminDeletePoll(pollId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'polls', pollId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `polls/${pollId}`);
  }
}

// ---- Announcements ----

const ANN_IMAGE_FALLBACK_KEY = 'dl_announcement_images';

function readAnnouncementImageMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ANN_IMAGE_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveAnnouncementImageFallback(id: string, imageUrl: string): void {
  try {
    const map = readAnnouncementImageMap();
    if (imageUrl) {
      map[id] = imageUrl;
    } else {
      delete map[id];
    }
    localStorage.setItem(ANN_IMAGE_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export async function loadAnnouncements(isAdmin: boolean): Promise<Announcement[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'announcements'), limit(100))
      : query(collection(db, 'announcements'), where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    const fallbackImages = readAnnouncementImageMap();
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<Announcement, 'id'>;
        return {
          id: d.id,
          ...data,
          imageUrl: data.imageUrl || fallbackImages[d.id] || '',
        };
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return toMillis(b.createdAt) - toMillis(a.createdAt);
      });
  } catch {
    return [];
  }
}

export async function adminSaveAnnouncement(
  adminUid: string,
  input: {
    id?: string;
    title: string;
    body: string;
    type: AnnouncementType;
    pinned: boolean;
    published: boolean;
    imageUrl?: string;
    actionLabel?: string;
    actionTarget?: string;
  },
): Promise<{ id: string; imageStoredLocallyOnly: boolean }> {
  const cleanImage = (input.imageUrl || '').trim().slice(0, 1000);
  const basePayload = {
    title: input.title.trim().slice(0, 160),
    body: input.body.trim().slice(0, 3000),
    type: input.type,
    pinned: input.pinned,
    published: input.published,
    actionLabel: (input.actionLabel || '').trim().slice(0, 60),
    actionTarget: (input.actionTarget || '').trim().slice(0, 40),
  };

  const writeDoc = async (withImage: boolean): Promise<string> => {
    const payload = withImage && cleanImage ? { ...basePayload, imageUrl: cleanImage } : basePayload;
    if (input.id) {
      await updateDoc(doc(db, 'announcements', input.id), { ...payload, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'announcements'));
    await setDoc(ref, {
      ...payload,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  };

  try {
    if (cleanImage) {
      try {
        const id = await writeDoc(true);
        saveAnnouncementImageFallback(id, '');
        return { id, imageStoredLocallyOnly: false };
      } catch (imgErr) {
        const code =
          typeof imgErr === 'object' && imgErr && 'code' in imgErr
            ? String((imgErr as { code: unknown }).code)
            : '';
        // If published Firestore rules do not yet allow imageUrl, retry cleanly without it
        if (code === 'permission-denied') {
          const id = await writeDoc(false);
          saveAnnouncementImageFallback(id, cleanImage);
          return { id, imageStoredLocallyOnly: true };
        }
        throw imgErr;
      }
    }
    const id = await writeDoc(false);
    saveAnnouncementImageFallback(id, '');
    return { id, imageStoredLocallyOnly: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'announcements');
  }
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
    saveAnnouncementImageFallback(id, '');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}
