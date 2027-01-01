import React, { useState } from 'react';
import { RemoteUpdateManifest, CURRENT_APP_VERSION, CURRENT_BUILD_NUMBER } from '../lib/appUpdater';
import { Download, RefreshCw, Rocket, Sparkles, X } from 'lucide-react';

interface UpdateAvailableModalProps {
  manifest: RemoteUpdateManifest;
  onDismiss: () => void;
}

export function UpdateAvailableModal({ manifest, onDismiss }: UpdateAvailableModalProps) {
  const [reloading, setReloading] = useState(false);

  const handleRefreshApp = async () => {
    setReloading(true);
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const names = await window.caches.keys();
        await Promise.all(names.map((n) => window.caches.delete(n)));
      }
    } catch {
      // Ignore cache clear failures
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('u', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-amber-400/45 text-white shadow-2xl overflow-hidden">
        <div className="px-4 py-3.5 bg-amber-400/15 border-b border-amber-400/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-[#141519] flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-amber-200 leading-tight">
                নতুন আপডেট পাওয়া গেছে!
              </h3>
              <div className="text-[10px] font-mono text-white/70">
                v{CURRENT_APP_VERSION} (#{CURRENT_BUILD_NUMBER}) → v{manifest.version} (#{manifest.buildNumber})
              </div>
            </div>
          </div>
          {!manifest.mandatory && (
            <button
              type="button"
              onClick={onDismiss}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/65 hover:text-white shrink-0"
              aria-label="Close update popup"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-4 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-400 text-[#141519] text-xs font-bold font-mono inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              v{manifest.version}
            </span>
            {manifest.releaseDate && (
              <span className="text-[11px] font-mono text-white/55">{manifest.releaseDate}</span>
            )}
            {manifest.mandatory && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold">
                Required Update
              </span>
            )}
          </div>

          <div className="p-3 rounded-xl bg-black/30 border border-white/10 text-xs text-white/85 leading-relaxed whitespace-pre-wrap">
            {manifest.notes || 'নতুন ফিচার, পারফরম্যান্স উন্নতি এবং বাগ ফিক্সসহ আপডেট তৈরি হয়েছে।'}
          </div>

          {manifest.apkUrl && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-[11px] text-emerald-100 leading-relaxed">
              <span className="font-bold">APK ইনস্টল করার নিয়ম:</span> নিচের বাটনে ট্যাপ করে APK ডাউনলোড করুন, তারপর ফাইলটিতে ক্লিক করে ইনস্টল করুন। অনুমতি চাইলে{' '}
              <span className="font-semibold text-white">Allow from this source</span> চালু করে দিন।
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            {manifest.apkUrl && (
              <a
                href={manifest.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                Download & Install APK (v{manifest.version})
              </a>
            )}

            <button
              type="button"
              disabled={reloading}
              onClick={() => void handleRefreshApp()}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#141519] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${reloading ? 'animate-spin' : ''}`} />
              {reloading ? 'Updating App...' : 'Refresh to Latest Version'}
            </button>

            {!manifest.mandatory && (
              <button
                type="button"
                onClick={onDismiss}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 text-xs font-semibold"
              >
                Later
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
