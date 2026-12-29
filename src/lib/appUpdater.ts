import { safeParseJsonResponse, validatePublicHttpsUrlClient } from './directApiVault';

export const CURRENT_APP_VERSION = '1.2.0';
export const CURRENT_BUILD_NUMBER = 120;

const UPDATE_URL_KEY = 'komaflow_update_json_url_v1';
const AUTO_CHECK_KEY = 'komaflow_update_auto_check_v1';
const NOTIFY_ENABLED_KEY = 'komaflow_update_notify_v1';
const DISMISSED_VERSION_KEY = 'komaflow_update_dismissed_v1';
const PERMISSION_PROMPT_SEEN_KEY = 'komaflow_perm_prompt_seen_v1';

export interface RemoteUpdateManifest {
  appName: string;
  version: string;
  buildNumber: number;
  releaseDate?: string;
  notes?: string;
  apkUrl?: string;
  mandatory?: boolean;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  manifest: RemoteUpdateManifest;
  sourceUrl: string;
}

export function loadUpdateUrl(): string {
  try {
    return localStorage.getItem(UPDATE_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveUpdateUrl(url: string): void {
  try {
    localStorage.setItem(UPDATE_URL_KEY, url.trim());
  } catch {
    // Ignore storage errors
  }
}

export function loadAutoCheckEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_CHECK_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveAutoCheckEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_CHECK_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function loadNotifyEnabled(): boolean {
  try {
    const raw = localStorage.getItem(NOTIFY_ENABLED_KEY);
    if (raw !== null) return raw === 'true';
    // Default ON if browser already granted permission
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission === 'granted';
    }
    return true;
  } catch {
    return true;
  }
}

export function saveNotifyEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(NOTIFY_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function loadPermissionPromptSeen(): boolean {
  try {
    return localStorage.getItem(PERMISSION_PROMPT_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function savePermissionPromptSeen(seen: boolean): void {
  try {
    localStorage.setItem(PERMISSION_PROMPT_SEEN_KEY, String(seen));
  } catch {
    // Ignore storage errors
  }
}

export function loadDismissedVersion(): string {
  try {
    return localStorage.getItem(DISMISSED_VERSION_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDismissedVersion(version: string): void {
  try {
    localStorage.setItem(DISMISSED_VERSION_KEY, version);
  } catch {
    // Ignore storage errors
  }
}

function compareSemver(a: string, b: string): number {
  const cleanA = a.replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => Number(n) || 0);
  const cleanB = b.replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => Number(n) || 0);
  const len = Math.max(cleanA.length, cleanB.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = cleanA[i] || 0;
    const vb = cleanB[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function isNewerUpdate(manifest: RemoteUpdateManifest): boolean {
  if (manifest.buildNumber > CURRENT_BUILD_NUMBER) return true;
  return compareSemver(manifest.version, CURRENT_APP_VERSION) > 0;
}

export async function checkForAppUpdate(customUrl?: string): Promise<UpdateCheckResult> {
  const rawUrl = (customUrl ?? loadUpdateUrl()).trim();
  let sourceUrl = './update.json';
  if (rawUrl) {
    const safeUrl = validatePublicHttpsUrlClient(rawUrl);
    if (!safeUrl) {
      throw new Error('Update URL অবশ্যই একটি পাবলিক https:// লিংক হতে হবে।');
    }
    sourceUrl = safeUrl;
  }

  const res = await fetch(sourceUrl, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Update manifest পাওয়া যায়নি (${res.status})।`);
  }
  const raw = await safeParseJsonResponse<Record<string, unknown>>(
    res,
    'এই লিংকে সঠিক update.json পাওয়া যায়নি (HTML পেজ এসেছে)। GitHub Releases-এর update.json লিংক দিন অথবা Firebase Live Push ব্যবহার করুন।'
  );
  const stable =
    raw.channels && typeof raw.channels === 'object'
      ? ((raw.channels as Record<string, unknown>).stable as Record<string, unknown> | undefined)
      : undefined;

  const version = String(raw.version || stable?.version || raw.latestVersion || CURRENT_APP_VERSION);
  const buildNumber = Number(raw.buildNumber || stable?.minBuildNumber || CURRENT_BUILD_NUMBER);
  const apkUrlRaw = typeof raw.apkUrl === 'string' ? raw.apkUrl.trim() : '';
  const safeApkUrl = apkUrlRaw ? validatePublicHttpsUrlClient(apkUrlRaw) || '' : '';

  const manifest: RemoteUpdateManifest = {
    appName: String(raw.appName || 'KomaFlow Studio'),
    version,
    buildNumber: Number.isFinite(buildNumber) ? buildNumber : CURRENT_BUILD_NUMBER,
    releaseDate: typeof raw.releaseDate === 'string' ? raw.releaseDate : undefined,
    notes:
      typeof raw.notes === 'string'
        ? raw.notes.slice(0, 400)
        : typeof stable?.notes === 'string'
          ? stable.notes.slice(0, 400)
          : 'A new update is available.',
    apkUrl: safeApkUrl || undefined,
    mandatory: Boolean(raw.mandatory),
  };

  return {
    hasUpdate: isNewerUpdate(manifest),
    manifest,
    sourceUrl,
  };
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestUpdateNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') {
    saveNotifyEnabled(true);
    return true;
  }
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  const ok = result === 'granted';
  saveNotifyEnabled(ok);
  return ok;
}

export function triggerUpdateNotification(manifest: RemoteUpdateManifest): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(`${manifest.appName} v${manifest.version} Available!`, {
      body: manifest.notes || 'নতুন APK আপডেট পাওয়া গেছে—অ্যাপ খুলে আপডেট করুন।',
    });
    return true;
  } catch {
    return false;
  }
}

export function sendTestUpdateNotification(): boolean {
  return triggerUpdateNotification({
    appName: 'KomaFlow Studio',
    version: CURRENT_APP_VERSION,
    buildNumber: CURRENT_BUILD_NUMBER,
    notes: 'নোটিফিকেশন সঠিকভাবে চালু আছে! নতুন আপডেট এলেই সরাসরি এখানে জানানো হবে।',
  });
}
