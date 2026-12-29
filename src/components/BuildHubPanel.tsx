import React, { useEffect, useState } from 'react';
import { BuildFileItem, VersionInfo } from '../types/studio';
import { safeParseJsonResponse } from '../lib/directApiVault';
import {
  Check,
  Copy,
  Download,
  GitBranch,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

export function BuildHubPanel() {
  const [files, setFiles] = useState<BuildFileItem[]>([]);
  const [activeFileId, setActiveFileId] = useState('apk-workflow');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [channel, setChannel] = useState<'stable' | 'beta' | 'canary'>('stable');
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [checkingVersion, setCheckingVersion] = useState(false);

  useEffect(() => {
    fetch('/api/build-files')
      .then((r) => (r.ok ? safeParseJsonResponse<{ files?: BuildFileItem[] }>(r) : null))
      .then((data) => {
        if (data && Array.isArray(data.files) && data.files.length > 0) {
          setFiles(data.files);
        }
      })
      .catch(() => {});
  }, []);

  const checkVersion = (targetChannel: 'stable' | 'beta' | 'canary') => {
    setCheckingVersion(true);
    fetch(`/api/version?channel=${targetChannel}`)
      .then((r) => (r.ok ? safeParseJsonResponse<VersionInfo>(r) : null))
      .then((data) => {
        if (data?.selected) setVersionInfo(data);
      })
      .catch(() => {})
      .finally(() => setCheckingVersion(false));
  };

  useEffect(() => {
    checkVersion(channel);
  }, [channel]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const downloadFile = (file: BuildFileItem) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() || file.id;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

  const commands = [
    {
      id: 'cmd-android',
      label: 'Android Release Build (Gradle)',
      cmd: 'cd android && ./gradlew :app:bundleRelease',
    },
    {
      id: 'cmd-ios',
      label: 'iOS Dependencies (CocoaPods)',
      cmd: 'cd ios && pod install --repo-update',
    },
    {
      id: 'cmd-spm',
      label: 'iOS Metal Engine (Swift Package)',
      cmd: 'swift build --package-path ios --configuration release',
    },
    {
      id: 'cmd-release',
      label: 'Trigger GitHub Release Workflow',
      cmd: 'git tag v1.2.0 && git push origin v1.2.0',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#141519]">
      <div className="max-w-[1360px] mx-auto px-4 lg:px-6 py-6 space-y-6">
        <div className="border-b border-[#2A2D36] pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-[var(--font-display)] text-xl font-semibold text-[#F1F5F9] tracking-tight">
              GitHub Build Files &amp; Release Rollout
            </h1>
            <p className="text-xs text-[#94A3B8] mt-1">
              Live repository configurations for Android OpenGL/Vulkan, iOS Metal, and automated tag releases.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#14B8A6]">
            <ShieldCheck className="w-4 h-4" />
            <span>API keys remain server-side via environment variables</span>
          </div>
        </div>

        {/* Version Check & Controlled Rollout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F5F9]">
                <GitBranch className="w-4 h-4 text-[#3B82F6]" />
                Controlled Rollout Check
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#141519] border border-[#2A2D36] rounded-lg">
                {(['stable', 'beta', 'canary'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setChannel(c)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                      channel === c
                        ? 'bg-[#3B82F6] text-white'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {versionInfo && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div>
                  <div className="text-[11px] text-[#64748B]">Channel Version</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-[#F1F5F9] mt-0.5">
                    v{versionInfo.selected.version}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Rollout Coverage</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-[#14B8A6] mt-0.5">
                    {versionInfo.selected.rolloutPercent}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Min Supported</div>
                  <div className="font-mono tabular-nums text-sm text-[#CBD5E1] mt-0.5">
                    v{versionInfo.minimumSupportedVersion}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Build Number</div>
                  <div className="font-mono tabular-nums text-sm text-[#CBD5E1] mt-0.5">
                    #{versionInfo.selected.minBuildNumber}
                  </div>
                </div>
              </div>
            )}

            {versionInfo && (
              <div className="pt-3 border-t border-[#2A2D36] flex items-center justify-between gap-4 flex-wrap">
                <p className="text-xs text-[#94A3B8] flex-1 min-w-[200px]">
                  {versionInfo.selected.notes}
                </p>
                <button
                  type="button"
                  onClick={() => checkVersion(channel)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2A2D36] hover:bg-[#242730] text-[#E2E8F0] whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingVersion ? 'animate-spin' : ''}`} />
                  Re-check Manifest
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F5F9]">
              <Terminal className="w-4 h-4 text-[#F59E0B]" />
              Build &amp; Release Commands
            </div>
            <div className="space-y-2">
              {commands.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="text-[11px] text-[#94A3B8]">{item.label}</div>
                  <div className="flex items-center gap-2 bg-[#141519] border border-[#2A2D36] rounded-md px-2.5 py-1.5">
                    <code className="text-[11px] font-mono text-[#E2E8F0] truncate flex-1">
                      {item.cmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(item.id, item.cmd)}
                      className="text-[#94A3B8] hover:text-white shrink-0"
                      aria-label={`Copy ${item.label}`}
                    >
                      {copiedKey === item.id ? (
                        <Check className="w-3.5 h-3.5 text-[#14B8A6]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live Repo File Viewer */}
        <div className="bg-[#1C1E24] border border-[#2A2D36] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#2A2D36] flex-wrap">
            <div className="flex items-center gap-1 overflow-x-auto studio-scroll">
              {files.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFileId(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeFile?.id === f.id
                      ? 'bg-[#2A2D36] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {activeFile && (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-[11px] font-mono text-[#64748B]">
                  {activeFile.path}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(activeFile.id, activeFile.content)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md bg-[#242730] hover:bg-[#2F333F] text-[#E2E8F0]"
                >
                  {copiedKey === activeFile.id ? (
                    <Check className="w-3.5 h-3.5 text-[#14B8A6]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(activeFile)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#2A2D36] hover:bg-[#242730] text-[#CBD5E1]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            )}
          </div>

          <pre className="p-4 text-[12px] font-mono leading-relaxed text-[#CBD5E1] bg-[#111216] overflow-x-auto max-h-[460px] studio-scroll">
            <code>{activeFile?.content || 'Loading build configuration files…'}</code>
          </pre>
        </div>

        {/* Architecture Note (Honest Mobile GPU vs Cloud API split) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[#2A2D36] pt-5 text-xs">
          <div className="space-y-1">
            <h3 className="font-semibold text-[#F1F5F9]">On-Device GPU Engine</h3>
            <p className="text-[#94A3B8] leading-relaxed">
              Brush strokes, layer blending, undo/redo, 3-way color grading shaders, and local timeline playback run directly on OpenGL ES/Vulkan (Android), Metal (iOS), and WebGL (Web).
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-[#F1F5F9]">Server-Side Gemini Proxy</h3>
            <p className="text-[#94A3B8] leading-relaxed">
              Only keyframe in-betweening planning calls the Gemini API via <code className="font-mono text-[#CBD5E1]">/api/inbetween/generate</code>. The Local Offline Engine handles offline animation seamlessly.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-[#F1F5F9]">CI/CD Secrets Hygiene</h3>
            <p className="text-[#94A3B8] leading-relaxed">
              The workflow fails fast if hardcoded credentials appear in source code. Android keystores and API base URLs inject from GitHub Secrets on release tags.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
