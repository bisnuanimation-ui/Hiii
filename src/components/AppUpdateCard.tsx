import React, { useEffect, useState } from 'react';
import {
  checkForAppUpdate,
  CURRENT_APP_VERSION,
  CURRENT_BUILD_NUMBER,
  getNotificationPermissionState,
  loadAutoCheckEnabled,
  loadNotifyEnabled,
  loadUpdateUrl,
  RemoteUpdateManifest,
  requestUpdateNotificationPermission,
  saveAutoCheckEnabled,
  saveNotifyEnabled,
  saveUpdateUrl,
  sendTestUpdateNotification,
  triggerUpdateNotification,
} from '../lib/appUpdater';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  isVerifiedAdminEmail,
  signInAdminWithGoogle,
  signOutFirebase,
  subscribeToAuth,
} from '../lib/firebase';
import { publishLiveAppUpdate } from '../lib/firebaseUpdater';
import type { User } from 'firebase/auth';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  Loader2,
  LogIn,
  LogOut,
  Radio,
  RefreshCw,
  Rocket,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface AppUpdateCardProps {
  onUpdateFound: (manifest: RemoteUpdateManifest) => void;
  livePushStatus?: 'connecting' | 'live' | 'error';
  latestRemoteUpdate?: RemoteUpdateManifest | null;
}

export function AppUpdateCard({
  onUpdateFound,
  livePushStatus = 'connecting',
  latestRemoteUpdate = null,
}: AppUpdateCardProps) {
  const [updateUrl, setUpdateUrl] = useState<string>(() => loadUpdateUrl());
  const [autoCheck, setAutoCheck] = useState<boolean>(() => loadAutoCheckEnabled());
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(() => loadNotifyEnabled());
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<{
    type: 'ok' | 'update' | 'err';
    text: string;
    manifest?: RemoteUpdateManifest;
  } | null>(null);

  // Firebase Admin Broadcast state
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [pubVersion, setPubVersion] = useState(() => '1.2.1');
  const [pubBuild, setPubBuild] = useState(() => String(CURRENT_BUILD_NUMBER + 1));
  const [pubApkUrl, setPubApkUrl] = useState('');
  const [pubNotes, setPubNotes] = useState('');
  const [pubMandatory, setPubMandatory] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pubStatus, setPubStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const unsub = subscribeToAuth((u) => setFbUser(u));
    return unsub;
  }, []);

  const isAdmin = isVerifiedAdminEmail(fbUser);

  const handleSaveUrl = (nextUrl: string) => {
    setUpdateUrl(nextUrl);
    saveUpdateUrl(nextUrl);
  };

  const handleToggleAutoCheck = () => {
    const next = !autoCheck;
    setAutoCheck(next);
    saveAutoCheckEnabled(next);
  };

  const handleToggleNotify = async () => {
    if (!notifyEnabled) {
      const granted = await requestUpdateNotificationPermission();
      setNotifyEnabled(granted);
      saveNotifyEnabled(granted);
      if (!granted) {
        setStatus({
          type: 'err',
          text: 'ব্রাউজার নোটিফিকেশন পারমিশন চালু করা যায়নি — ইন-অ্যাপ ব্যানার চালু থাকবে।',
        });
      }
    } else {
      setNotifyEnabled(false);
      saveNotifyEnabled(false);
    }
  };

  const handleCheckNow = async () => {
    setChecking(true);
    setStatus(null);
    saveUpdateUrl(updateUrl);
    try {
      const result = await checkForAppUpdate(updateUrl);
      if (result.hasUpdate) {
        setStatus({
          type: 'update',
          text: `নতুন ভার্সন v${result.manifest.version} পাওয়া গেছে!`,
          manifest: result.manifest,
        });
        onUpdateFound(result.manifest);
        if (notifyEnabled) triggerUpdateNotification(result.manifest);
      } else {
        setStatus({
          type: 'ok',
          text: `আপনার অ্যাপটি সর্বশেষ ভার্সনে আছে (v${CURRENT_APP_VERSION})।`,
        });
      }
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Update check failed.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleAdminSignIn = async () => {
    setAuthBusy(true);
    setPubStatus(null);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      setPubStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Google সাইন-ইন ব্যর্থ হয়েছে।',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutFirebase();
      setPubStatus(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePublishLiveUpdate = async () => {
    setPublishing(true);
    setPubStatus(null);
    try {
      const published = await publishLiveAppUpdate({
        appName: 'KomaFlow Studio',
        version: pubVersion,
        buildNumber: Number(pubBuild),
        notes: pubNotes,
        apkUrl: pubApkUrl,
        mandatory: pubMandatory,
      });
      setPubStatus({
        type: 'ok',
        text: `v${published.version} (#${published.buildNumber}) সব ডিভাইসে সরাসরি পাঠানো হয়েছে!`,
      });
      onUpdateFound(published);
      if (notifyEnabled) triggerUpdateNotification(published);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'আপডেট প্রকাশ করা যায়নি।';
      setPubStatus({
        type: 'err',
        text: msg.includes('permission') || msg.includes('Missing or insufficient')
          ? `শুধুমাত্র অ্যাডমিন অ্যাকাউন্ট (${BOOTSTRAPPED_ADMIN_EMAIL}) লাইভ আপডেট পাঠাতে পারবে।`
          : msg,
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-400/35 flex items-center justify-center shrink-0">
            <Rocket className="w-4 h-4 text-orange-300" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-tight">App Update (Live Push + APK)</h3>
            <p className="text-[10px] text-white/55">
              Firebase Live Push ও GitHub <span className="font-mono">update.json</span> — নতুন আপডেট দিলেই সরাসরি নোটিফিকেশন পৌঁছাবে
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 ${
              livePushStatus === 'live'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                : livePushStatus === 'error'
                  ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                  : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
            }`}
          >
            <Radio className="w-2.5 h-2.5" />
            {livePushStatus === 'live' ? 'Live Push' : livePushStatus === 'error' ? 'Push Error' : 'Connecting'}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-white/8 border border-white/10 text-[10px] font-mono text-white/80">
            v{CURRENT_APP_VERSION} · #{CURRENT_BUILD_NUMBER}
          </span>
        </div>
      </div>

      {latestRemoteUpdate && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-[11px] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="font-bold text-emerald-300">
              Latest Live Release: v{latestRemoteUpdate.version} (#{latestRemoteUpdate.buildNumber})
            </span>
            {latestRemoteUpdate.notes && (
              <div className="text-[10px] text-white/75 truncate">{latestRemoteUpdate.notes}</div>
            )}
          </div>
          {latestRemoteUpdate.apkUrl && (
            <a
              href={latestRemoteUpdate.apkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-[10px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              <Download className="w-3 h-3" />
              APK
            </a>
          )}
        </div>
      )}

      {/* Self-Hosted update.json Check */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-semibold uppercase tracking-wide text-white/65">
          update.json URL (HTTPS)
        </label>
        <input
          type="url"
          value={updateUrl}
          onChange={(e) => handleSaveUrl(e.target.value)}
          placeholder="https://github.com/<user>/<repo>/releases/latest/download/update.json"
          className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
        />
        <p className="text-[10px] text-white/45">
          ফাঁকা রাখলে ডিফল্ট <span className="font-mono">/update.json</span> চেক করবে। GitHub-এ নতুন ট্যাগ (<span className="font-mono">v1.2.1</span>) পুশ করলে APK ও <span className="font-mono">update.json</span> অটো তৈরি হবে।
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleToggleAutoCheck}
          className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between transition-colors ${
            autoCheck
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-black/25 border-white/10 text-white/65'
          }`}
        >
          <span>Auto-check on launch</span>
          <span className="font-mono">{autoCheck ? 'ON' : 'OFF'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleToggleNotify()}
          className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between transition-colors ${
            notifyEnabled
              ? 'bg-[#2B7FF7]/20 border-[#2B7FF7] text-sky-200'
              : 'bg-black/25 border-white/10 text-white/65'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {notifyEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            Push Notification
          </span>
          <span className="font-mono">{notifyEnabled ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={checking}
          onClick={() => void handleCheckNow()}
          className="px-3.5 py-2 rounded-xl bg-[#2B7FF7] hover:bg-[#3b8bff] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          {checking ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          Check for Update
        </button>

        <button
          type="button"
          onClick={async () => {
            const p = getNotificationPermissionState();
            if (p !== 'granted') {
              const ok = await requestUpdateNotificationPermission();
              setNotifyEnabled(ok);
              if (!ok) {
                setStatus({
                  type: 'err',
                  text: 'নোটিফিকেশন পারমিশন বন্ধ আছে — ফোন/ব্রাউজার সেটিংস থেকে চালু করুন।',
                });
                return;
              }
            }
            const sent = sendTestUpdateNotification();
            setStatus({
              type: sent ? 'ok' : 'err',
              text: sent
                ? 'টেস্ট নোটিফিকেশন পাঠানো হয়েছে!'
                : 'ব্রাউজার নোটিফিকেশন সাপোর্ট নেই, তবে ইন-অ্যাপ ব্যানার সবসময় কাজ করবে।',
            });
          }}
          className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Bell className="w-3.5 h-3.5 text-sky-300" />
          Test Notification
        </button>

        <button
          type="button"
          onClick={() => {
            onUpdateFound(
              latestRemoteUpdate || {
                appName: 'KomaFlow Studio',
                version: '1.2.1',
                buildNumber: CURRENT_BUILD_NUMBER + 1,
                releaseDate: new Date().toISOString().slice(0, 10),
                notes:
                  'এভাবেই নতুন আপডেট এলে সবার অ্যাপে সরাসরি পপ-আপ নোটিফিকেশন দেখাবে। নিচের Refresh বা Download APK বাটন দিয়ে আপডেট করা যাবে।',
                mandatory: false,
              }
            );
          }}
          className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#141519] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Rocket className="w-3.5 h-3.5" />
          Preview Popup
        </button>

        {status?.manifest?.apkUrl && status.type === 'update' && (
          <a
            href={status.manifest.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download APK v{status.manifest.version}
          </a>
        )}
      </div>

      <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 text-[10px] text-white/65 leading-relaxed">
        <span className="font-semibold text-emerald-300">APK Permissions:</span> বিল্ড করা APK-তে{' '}
        <span className="font-mono text-white/85">POST_NOTIFICATIONS</span> ও{' '}
        <span className="font-mono text-white/85">REQUEST_INSTALL_PACKAGES</span> যুক্ত করা আছে। আপডেট ইনস্টলের সময় Android অনুমতি চাইলে <span className="text-white/90 font-semibold">Allow from this source</span> চালু করে দিন।
      </div>

      {status && (
        <div
          className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
            status.type === 'update'
              ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
              : status.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {status.type === 'err' ? (
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="font-semibold">{status.text}</div>
            {status.manifest?.notes && status.type === 'update' && (
              <div className="text-[10px] text-white/80 mt-0.5">{status.manifest.notes}</div>
            )}
          </div>
        </div>
      )}

      {/* Firebase Live Broadcast (Admin Only) */}
      <div className="pt-3 border-t border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-300" />
            <div>
              <div className="text-xs font-bold">Broadcast Live Update Notification</div>
              <div className="text-[10px] text-white/50">
                এখান থেকে আপডেট প্রকাশ করলে সবার অ্যাপে সাথে সাথে নোটিফিকেশন পৌঁছে যাবে
              </div>
            </div>
          </div>

          {!fbUser ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleAdminSignIn()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1.5"
            >
              {authBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
              Admin Sign-In
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleAdminSignOut()}
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 text-[10px] font-semibold inline-flex items-center gap-1"
            >
              <LogOut className="w-3 h-3" />
              Sign out
            </button>
          )}
        </div>

        {fbUser && !isAdmin && (
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-[11px] text-amber-100">
            বর্তমানে <span className="font-mono">{fbUser.email || 'Unknown'}</span> হিসেবে সাইন-ইন আছেন। লাইভ আপডেট পাঠাতে অ্যাডমিন অ্যাকাউন্ট ({BOOTSTRAPPED_ADMIN_EMAIL}) দিয়ে সাইন-ইন করুন।
          </div>
        )}

        {isAdmin && (
          <div className="space-y-2.5 p-3 rounded-xl bg-black/25 border border-white/10">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-white/60">New Version</label>
                <input
                  type="text"
                  value={pubVersion}
                  onChange={(e) => setPubVersion(e.target.value)}
                  placeholder="1.2.1"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-white/60">Build #</label>
                <input
                  type="number"
                  min={1}
                  value={pubBuild}
                  onChange={(e) => setPubBuild(e.target.value)}
                  placeholder="121"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-white/60">APK Download URL (HTTPS, optional)</label>
              <input
                type="url"
                value={pubApkUrl}
                onChange={(e) => setPubApkUrl(e.target.value)}
                placeholder="https://github.com/<user>/<repo>/releases/latest/download/KomaFlow-Studio.apk"
                className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-white/60">Release Notes (সব ইউজার দেখবে)</label>
              <textarea
                rows={2}
                maxLength={400}
                value={pubNotes}
                onChange={(e) => setPubNotes(e.target.value)}
                placeholder="নতুন আপডেটে স্মুথ অ্যানিমেশন ও AI ডিরেক্টর আরও উন্নত করা হয়েছে।"
                className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-[11px] text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pubMandatory}
                  onChange={(e) => setPubMandatory(e.target.checked)}
                  className="rounded border-white/30"
                />
                Mandatory Update (Later বাটন লুকাবে)
              </label>

              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishLiveUpdate()}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0b1210] text-xs font-bold inline-flex items-center gap-1.5"
              >
                {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Publish Live Update
              </button>
            </div>
          </div>
        )}

        {pubStatus && (
          <div
            className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
              pubStatus.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
            }`}
          >
            {pubStatus.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{pubStatus.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
