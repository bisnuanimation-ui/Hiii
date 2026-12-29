import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import {
  CURRENT_APP_VERSION,
  CURRENT_BUILD_NUMBER,
  isNewerUpdate,
  type RemoteUpdateManifest,
} from './appUpdater';
import { validatePublicHttpsUrlClient } from './directApiVault';

export const APP_UPDATES_COLLECTION = 'app_updates';
export const LATEST_UPDATE_DOC_ID = 'latest';
const LATEST_UPDATE_PATH = `${APP_UPDATES_COLLECTION}/${LATEST_UPDATE_DOC_ID}`;

// Verbatim validation bounds synchronized with firebase-blueprint.json
export const UPDATE_SCHEMA_LIMITS = {
  APP_NAME_MAX: 80,
  VERSION_MAX: 24,
  VERSION_PATTERN: /^[0-9]+\.[0-9]+\.[0-9]+$/,
  RELEASE_DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  NOTES_MAX: 400,
  APK_URL_MAX: 500,
} as const;

export interface PublishUpdateInput {
  appName?: string;
  version: string;
  buildNumber: number;
  notes: string;
  apkUrl?: string;
  mandatory?: boolean;
}

function normalizeRemoteDoc(data: Record<string, unknown>): RemoteUpdateManifest | null {
  const version = typeof data.version === 'string' ? data.version.trim() : '';
  const buildNumber = Number(data.buildNumber);
  if (!UPDATE_SCHEMA_LIMITS.VERSION_PATTERN.test(version) || !Number.isFinite(buildNumber)) {
    return null;
  }
  const rawApkUrl = typeof data.apkUrl === 'string' ? data.apkUrl.trim() : '';
  const safeApkUrl = rawApkUrl ? validatePublicHttpsUrlClient(rawApkUrl) || '' : '';

  return {
    appName:
      typeof data.appName === 'string' && data.appName.trim()
        ? data.appName.trim().slice(0, UPDATE_SCHEMA_LIMITS.APP_NAME_MAX)
        : 'KomaFlow Studio',
    version,
    buildNumber: Math.trunc(buildNumber),
    releaseDate: typeof data.releaseDate === 'string' ? data.releaseDate : undefined,
    notes:
      typeof data.notes === 'string' && data.notes.trim()
        ? data.notes.trim().slice(0, UPDATE_SCHEMA_LIMITS.NOTES_MAX)
        : 'নতুন আপডেট পাওয়া গেছে।',
    apkUrl: safeApkUrl || undefined,
    mandatory: Boolean(data.mandatory),
  };
}

export function subscribeToLiveAppUpdates(
  onManifest: (manifest: RemoteUpdateManifest, hasUpdate: boolean) => void,
  onStatus?: (status: 'live' | 'error', errorMessage?: string) => void
): Unsubscribe {
  void testFirestoreConnection();
  const ref = doc(db, APP_UPDATES_COLLECTION, LATEST_UPDATE_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      onStatus?.('live');
      if (!snap.exists()) return;
      const manifest = normalizeRemoteDoc(snap.data() as Record<string, unknown>);
      if (!manifest) return;
      onManifest(manifest, isNewerUpdate(manifest));
    },
    (error) => {
      onStatus?.('error', error instanceof Error ? error.message : String(error));
      try {
        handleFirestoreError(error, OperationType.GET, LATEST_UPDATE_PATH);
      } catch {
        // Keep UI alive if listener hits permission or transient network error
      }
    }
  );
}

export async function fetchLatestLiveUpdate(): Promise<RemoteUpdateManifest | null> {
  const ref = doc(db, APP_UPDATES_COLLECTION, LATEST_UPDATE_DOC_ID);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return normalizeRemoteDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, LATEST_UPDATE_PATH);
  }
}

export async function publishLiveAppUpdate(input: PublishUpdateInput): Promise<RemoteUpdateManifest> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('লাইভ আপডেট প্রকাশ করতে প্রথমে অ্যাডমিন Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।');
  }
  if (!user.emailVerified) {
    throw new Error('আপনার Google ইমেইল ভেরিফায়েড নয়।');
  }

  const version = input.version.trim().replace(/^v/i, '');
  if (!UPDATE_SCHEMA_LIMITS.VERSION_PATTERN.test(version)) {
    throw new Error('সঠিক ভার্সন লিখুন (যেমন: 1.2.1)।');
  }

  const buildNumber = Math.trunc(Number(input.buildNumber));
  if (!Number.isFinite(buildNumber) || buildNumber < 1) {
    throw new Error('সঠিক Build Number লিখুন (যেমন: 121)।');
  }

  const notes = input.notes.trim().slice(0, UPDATE_SCHEMA_LIMITS.NOTES_MAX);
  if (!notes) {
    throw new Error('আপডেট নোট লিখুন।');
  }

  let safeApkUrl = '';
  const rawApk = (input.apkUrl || '').trim();
  if (rawApk) {
    const validated = validatePublicHttpsUrlClient(rawApk);
    if (!validated || validated.length > UPDATE_SCHEMA_LIMITS.APK_URL_MAX) {
      throw new Error('APK ডাউনলোড লিংক অবশ্যই একটি পাবলিক https:// URL হতে হবে।');
    }
    safeApkUrl = validated;
  }

  const appName = (input.appName || 'KomaFlow Studio')
    .trim()
    .slice(0, UPDATE_SCHEMA_LIMITS.APP_NAME_MAX);
  const releaseDate = new Date().toISOString().slice(0, 10);
  const mandatory = Boolean(input.mandatory);

  const payload = {
    appName,
    version,
    buildNumber,
    releaseDate,
    notes,
    apkUrl: safeApkUrl,
    mandatory,
    publishedBy: user.uid,
    updatedAt: serverTimestamp(),
  };

  const ref = doc(db, APP_UPDATES_COLLECTION, LATEST_UPDATE_DOC_ID);
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, LATEST_UPDATE_PATH);
  }

  return {
    appName: appName || 'KomaFlow Studio',
    version: version || CURRENT_APP_VERSION,
    buildNumber: buildNumber || CURRENT_BUILD_NUMBER,
    releaseDate,
    notes,
    apkUrl: safeApkUrl || undefined,
    mandatory,
  };
}
