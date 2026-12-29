import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  Crown,
  Download,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  WEBLLM_REAL_MODELS,
  WebLlmModelSpec,
  deleteRealWebLlmModel,
  formatStorageSize,
  getBrowserStorageEstimate,
  getCachedWebLlmModelIds,
  getLoadedWebLlmModelId,
  isWebGpuSupported,
  loadRealWebLlmModel,
  runRealWebLlmChat,
  unloadRealWebLlmModel,
} from '../lib/webllmEngine';

interface RealModelManagerProps {
  onModelStatusChange?: (loadedModelId: string | null) => void;
}

export function RealModelManager({ onModelStatusChange }: RealModelManagerProps) {
  const [cachedIds, setCachedIds] = useState<string[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(() => getLoadedWebLlmModelId());
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<'all' | '2gb' | 'under1gb'>('all');
  const [storage, setStorage] = useState<{ usageBytes: number; quotaBytes: number } | null>(null);

  const [testPrompt, setTestPrompt] = useState('হাত নাড়িয়ে মাথা ঘোরানোর ৬ ফ্রেম অ্যানিমে টাইমিং বলো');
  const [testReply, setTestReply] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const webGpuOk = isWebGpuSupported();

  const refreshState = useCallback(async () => {
    const [ids, est] = await Promise.all([
      getCachedWebLlmModelIds(),
      getBrowserStorageEstimate(),
    ]);
    setCachedIds(ids);
    setStorage(est);
    const cur = getLoadedWebLlmModelId();
    setLoadedId(cur);
    onModelStatusChange?.(cur);
  }, [onModelStatusChange]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  const handleDownloadAndLoad = async (model: WebLlmModelSpec) => {
    if (loadingId || deletingId) return;
    setErrorMsg(null);
    setConfirmDeleteId(null);
    setLoadingId(model.id);
    setProgressPct(0);
    setStatusText('Starting WebLLM download...');
    try {
      await loadRealWebLlmModel(model.id, (pct, text) => {
        setProgressPct(pct);
        setStatusText(text);
      });
      await refreshState();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'মডেল ডাউনলোড বা লোড করতে সমস্যা হয়েছে। ইন্টারনেট ও WebGPU সাপোর্ট চেক করুন।'
      );
    } finally {
      setLoadingId(null);
    }
  };

  const handleUnload = async () => {
    await unloadRealWebLlmModel();
    await refreshState();
  };

  const handleDelete = async (modelId: string) => {
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setDeletingId(modelId);
    try {
      await deleteRealWebLlmModel(modelId);
      await refreshState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ক্যাশ ডিলিট করতে সমস্যা হয়েছে।');
    } finally {
      setDeletingId(null);
    }
  };

  const handleTestModel = async () => {
    if (!loadedId || !testPrompt.trim() || testing) return;
    setTesting(true);
    setErrorMsg(null);
    setTestReply(null);
    try {
      const reply = await runRealWebLlmChat(testPrompt.trim());
      setTestReply(reply);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'মডেল রেসপন্স করতে পারেনি।');
    } finally {
      setTesting(false);
    }
  };

  const visibleModels = WEBLLM_REAL_MODELS.filter((m) => {
    if (tierFilter === '2gb') return m.tier === '2gb';
    if (tierFilter === 'under1gb') return m.tier === '1gb' || m.tier === 'compact';
    return true;
  });

  const activeSpec = WEBLLM_REAL_MODELS.find((m) => m.id === loadedId);

  return (
    <div className="rounded-2xl bg-[#1C1E24] border border-sky-400/25 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-bold flex flex-wrap items-center gap-2">
            <Zap className="w-4 h-4 text-sky-300" />
            <span>Real On-Device WebGPU Models (~376 MB – 2.2 GB)</span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                webGpuOk
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                  : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
              }`}
            >
              {webGpuOk ? 'WebGPU Ready' : 'WebGPU Unavailable'}
            </span>
          </div>
          <div className="text-[11px] text-white/60 mt-0.5 flex flex-wrap items-center gap-x-2">
            <span className="inline-flex items-center gap-1">
              <HardDrive className="w-3 h-3 text-white/45" />
              Storage:{' '}
              <span className="font-mono text-white/85">
                {storage
                  ? `${formatStorageSize(storage.usageBytes)} / ${formatStorageSize(storage.quotaBytes)}`
                  : 'Checking…'}
              </span>
            </span>
            <span>· Cached: {cachedIds.length}</span>
            {activeSpec && (
              <span className="text-emerald-300 font-semibold">· Loaded: {activeSpec.label}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {loadedId && (
            <button
              type="button"
              onClick={() => void handleUnload()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white/85"
            >
              Unload GPU
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshState()}
            aria-label="Refresh cached models"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tier Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTierFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tierFilter === 'all'
              ? 'bg-white text-[#141519]'
              : 'bg-white/10 text-white/70 hover:bg-white/20'
          }`}
        >
          All ({WEBLLM_REAL_MODELS.length})
        </button>
        <button
          type="button"
          onClick={() => setTierFilter('2gb')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tierFilter === '2gb'
              ? 'bg-amber-400 text-[#141519]'
              : 'bg-white/10 text-white/70 hover:bg-white/20'
          }`}
        >
          ~2 GB Best Models (4)
        </button>
        <button
          type="button"
          onClick={() => setTierFilter('under1gb')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tierFilter === 'under1gb'
              ? 'bg-sky-400 text-[#141519]'
              : 'bg-white/10 text-white/70 hover:bg-white/20'
          }`}
        >
          Under 1 GB (3)
        </button>
      </div>

      {!webGpuOk && (
        <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-[11px] text-amber-100 leading-relaxed">
          এই ব্রাউজার/ডিভাইসে <strong>WebGPU</strong> পাওয়া যায়নি। আসল ১–২ GB মডেল সরাসরি ডাউনলোড ও রান করতে WebGPU-সাপোর্টেড Chrome / Edge ব্যবহার করুন। অন্যথায় উপরের Built-in Offline ইঞ্জিন সবসময় ফ্রি ও ইন্টারনেট ছাড়াই চলবে।
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-[11px] text-rose-100 leading-relaxed">
          {errorMsg}
        </div>
      )}

      {/* Real Model List */}
      <div className="space-y-2.5">
        {visibleModels.map((model) => {
          const isCached = cachedIds.includes(model.id);
          const isLoaded = loadedId === model.id;
          const isLoading = loadingId === model.id;
          const isDeleting = deletingId === model.id;
          const isConfirming = confirmDeleteId === model.id;

          return (
            <div
              key={model.id}
              className={`p-3 rounded-xl border transition-all space-y-2 ${
                model.best
                  ? 'bg-amber-500/[0.06] border-amber-400/35'
                  : isLoaded
                    ? 'bg-emerald-500/[0.08] border-emerald-400/40'
                    : 'bg-black/25 border-white/10'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      model.best ? 'bg-amber-500/20' : 'bg-sky-500/15'
                    }`}
                  >
                    <Cpu className={`w-4 h-4 ${model.best ? 'text-amber-300' : 'text-sky-300'}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold">{model.label}</span>
                      {model.best && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-500/25 text-amber-200 border border-amber-400/45">
                          <Crown className="w-2.5 h-2.5" />
                          Best ~2 GB
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-white/10 text-white/80">
                        {model.approxSizeLabel}
                      </span>
                      {isLoaded && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-emerald-500/25 text-emerald-200 border border-emerald-400/40">
                          Loaded in GPU
                        </span>
                      )}
                      {!isLoaded && isCached && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-sky-500/20 text-sky-200 border border-sky-400/30">
                          Cached
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-white/60 leading-snug mt-0.5">
                      {model.subtitle}
                    </div>
                    <div className="text-[10px] font-mono text-white/45 mt-1 truncate">
                      {model.ramLabel} · {model.license} · {model.id}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(model.id)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white"
                      >
                        ডিলিট
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg text-[11px] bg-white/10 text-white/80"
                      >
                        বাতিল
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDownloadAndLoad(model)}
                        disabled={loadingId !== null || deletingId !== null || isLoaded}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                          isLoaded
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                            : model.best
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#141519]'
                              : 'bg-[#2B7FF7] hover:bg-[#3b8bff] text-white'
                        }`}
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {progressPct}%
                          </>
                        ) : isLoaded ? (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            Active
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            {isCached ? 'Load GPU' : 'Download'}
                          </>
                        )}
                      </button>

                      {(isCached || isLoaded) && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(model.id)}
                          disabled={isDeleting || loadingId !== null}
                          title={`Delete ${model.label} from browser cache`}
                          aria-label={`Delete ${model.label}`}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-400/30 disabled:opacity-50"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {isLoading && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        model.best ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-mono text-white/55 truncate">{statusText}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Test Box when a real WebGPU model is loaded */}
      {loadedId && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-2">
          <div className="text-[11px] font-bold text-emerald-200">
            Test Real Offline Model ({activeSpec?.label || loadedId})
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="অফলাইন মডেলকে বাংলা বা ইংরেজিতে কিছু লিখুন..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
            />
            <button
              type="button"
              onClick={() => void handleTestModel()}
              disabled={testing || !testPrompt.trim()}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0c1411] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Run
            </button>
          </div>
          {testReply && (
            <div className="p-2.5 rounded-lg bg-black/45 border border-white/10 text-[11px] text-white/90 whitespace-pre-wrap leading-relaxed">
              {testReply}
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-white/55 bg-black/25 rounded-xl px-3 py-2 border border-white/10">
        এটি আসল <strong>WebLLM (@mlc-ai/web-llm)</strong> পাইপলাইন—<strong>Download</strong> দিলে HuggingFace থেকে সরাসরি আসল মডেল ওয়েটস (~376 MB – ~2.2 GB) ব্রাউজার ক্যাশে ডাউনলোড হবে, সম্পূর্ণ অফলাইনে চলবে এবং <strong>AI Director</strong>-এ অটো যুক্ত হবে। <strong>Delete</strong> বাটন চাপলে ডিভাইস থেকে পুরো ক্যাশড ফাইল মুছে যাবে।
      </p>
    </div>
  );
}
