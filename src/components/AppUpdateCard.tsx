import React, { useState } from 'react';
import {
  checkForAppUpdate,
  CURRENT_APP_VERSION,
  CURRENT_BUILD_NUMBER,
  loadAutoCheckEnabled,
  loadNotifyEnabled,
  loadUpdateUrl,
  RemoteUpdateManifest,
  requestUpdateNotificationPermission,
  saveAutoCheckEnabled,
  saveNotifyEnabled,
  saveUpdateUrl,
  triggerUpdateNotification,
} from '../lib/appUpdater';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Rocket,
  XCircle,
} from 'lucide-react';

interface AppUpdateCardProps {
  onUpdateFound: (manifest: RemoteUpdateManifest) => void;
}

export function AppUpdateCard({ onUpdateFound }: AppUpdateCardProps) {
  const [updateUrl, setUpdateUrl] = useState<string>(() => loadUpdateUrl());
  const [autoCheck, setAutoCheck] = useState<boolean>(() => loadAutoCheckEnabled());
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(() => loadNotifyEnabled());
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<{
    type: 'ok' | 'update' | 'err';
    text: string;
    manifest?: RemoteUpdateManifest;
  } | null>(null);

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

  return (
    <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-400/35 flex items-center justify-center shrink-0">
            <Rocket className="w-4 h-4 text-orange-300" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-tight">App Update (Self-Hosted APK)</h3>
            <p className="text-[10px] text-white/55">
              GitHub Releases বা নিজের সার্ভারের <span className="font-mono">update.json</span> লিংক থেকে অটো-আপডেট নোটিফিকেশন
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-white/8 border border-white/10 text-[10px] font-mono text-white/80">
          v{CURRENT_APP_VERSION} · #{CURRENT_BUILD_NUMBER}
        </span>
      </div>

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
          ফাঁকা রাখলে ডিফল্ট <span className="font-mono">/update.json</span> চেক করবে। GitHub-এ নতুন ট্যাগ (`v1.2.1`) পুশ করলে স্বয়ংক্রিয়ভাবে APK ও `update.json` তৈরি হয়ে যাবে।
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
    </div>
  );
}
