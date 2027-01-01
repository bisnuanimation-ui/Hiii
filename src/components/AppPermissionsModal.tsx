import React, { useState } from 'react';
import {
  getNotificationPermissionState,
  requestUpdateNotificationPermission,
  savePermissionPromptSeen,
  sendTestUpdateNotification,
} from '../lib/appUpdater';
import { Bell, CheckCircle2, Download, ShieldCheck, X } from 'lucide-react';

interface AppPermissionsModalProps {
  onClose: () => void;
}

export function AppPermissionsModal({ onClose }: AppPermissionsModalProps) {
  const [notifState, setNotifState] = useState(() => getNotificationPermissionState());
  const [msg, setMsg] = useState<string | null>(null);

  const handleRequestNotifications = async () => {
    const granted = await requestUpdateNotificationPermission();
    const next = getNotificationPermissionState();
    setNotifState(next);
    if (granted) {
      setMsg('নোটিফিকেশন পারমিশন চালু হয়েছে! একটি টেস্ট নোটিফিকেশন পাঠানো হলো।');
      sendTestUpdateNotification();
    } else if (next === 'denied') {
      setMsg('ব্রাউজার/ফোন সেটিংস থেকে KomaFlow Studio-এর Notifications অনুমতি চালু করুন।');
    } else {
      setMsg('এই ডিভাইসে সরাসরি পুশ নোটিফিকেশন সাপোর্ট না থাকলেও ইন-অ্যাপ ব্যানার কাজ করবে।');
    }
  };

  const handleDone = () => {
    savePermissionPromptSeen(true);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-white/15 text-white shadow-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4.5 h-4.5 text-emerald-300" />
            <h3 className="text-sm font-bold">App Permissions Setup</h3>
          </div>
          <button
            type="button"
            onClick={handleDone}
            className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
            aria-label="Close permissions dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-white/75 leading-relaxed">
            নতুন আপডেট এলেই সরাসরি নোটিফিকেশন পেতে এবং APK আপডেট সহজে ইনস্টল করতে নিচের অনুমতিগুলো সেট করে নিন:
          </p>

          {/* Notification Permission */}
          <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-sky-300" />
                <span className="text-xs font-bold">Update Notifications</span>
              </div>
              {notifState === 'granted' ? (
                <span className="text-[10px] font-semibold text-emerald-300 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Allowed
                </span>
              ) : (
                <span className="text-[10px] text-amber-300 font-semibold">
                  {notifState === 'denied'
                    ? 'Blocked'
                    : notifState === 'unsupported'
                      ? 'Android App Settings'
                      : 'Permission Needed'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-white/60 leading-relaxed">
              {notifState === 'unsupported'
                ? 'ফোনের Settings → Apps → KomaFlow Studio → Notifications থেকে চালু রাখুন। অ্যাপের ভেতরে লাইভ আপডেট পপ-আপ সবসময় সরাসরি দেখাবে।'
                : 'নতুন ভার্সন প্রকাশ হলেই আপনার ফোনে সাথে সাথে অ্যালার্ট দেখাবে।'}
            </p>
            {notifState !== 'granted' && notifState !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleRequestNotifications()}
                className="w-full py-2 rounded-xl bg-[#2B7FF7] hover:bg-[#3b8bff] text-white text-xs font-bold"
              >
                Allow Notifications
              </button>
            )}
          </div>

          {/* APK Install Permission Info */}
          <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-emerald-300" />
                <span className="text-xs font-bold">Install APK Updates</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                Android Ready
              </span>
            </div>
            <p className="text-[11px] text-white/60 leading-relaxed">
              APK ডাউনলোডের পর ইনস্টল করার সময় Android যদি অনুমতি চায়, <span className="text-white/90 font-semibold">Settings → Allow from this source</span> চালু করে দিন।
            </p>
          </div>

          {msg && (
            <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/30 text-[11px] text-sky-100">
              {msg}
            </div>
          )}

          <button
            type="button"
            onClick={handleDone}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-xs font-bold"
          >
            Continue to Studio
          </button>
        </div>
      </div>
    </div>
  );
}
