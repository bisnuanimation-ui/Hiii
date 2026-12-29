import type { MLCEngineInterface, InitProgressReport } from '@mlc-ai/web-llm';

export interface WebLlmModelSpec {
  id: string;
  label: string;
  subtitle: string;
  approxSizeLabel: string;
  vramMB: number;
  ramLabel: string;
  license: string;
  best?: boolean;
  tier: '2gb' | '1gb' | 'compact';
}

/**
 * Verified model IDs directly from @mlc-ai/web-llm prebuiltAppConfig (q4f16_1).
 * Real downloadable open-weight WebGPU models (~376 MB – ~2.2 GB), free & local.
 */
export const WEBLLM_REAL_MODELS: WebLlmModelSpec[] = [
  {
    id: 'gemma-2-2b-it-q4f16_1-MLC',
    label: 'Gemma 2 2B IT (Q4)',
    subtitle: 'বাংলা ও ইংরেজি ডিরেকশন, স্টোরিবোর্ড ও অ্যানিমে প্রিন্সিপাল প্ল্যানিংয়ের সেরা ~2 GB মডেল',
    approxSizeLabel: '~1.9 GB',
    vramMB: 1895,
    ramLabel: '4 GB+ RAM / GPU',
    license: 'Free · Gemma Open',
    best: true,
    tier: '2gb',
  },
  {
    id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 3B Instruct (Q4)',
    subtitle: 'সবচেয়ে শক্তিশালী ~2 GB জেনারেল রিজনিং ও ক্যারেক্টার ডায়ালগ/সিন প্ল্যানার',
    approxSizeLabel: '~2.2 GB',
    vramMB: 2264,
    ramLabel: '4–6 GB RAM / GPU',
    license: 'Free · Llama Community',
    tier: '2gb',
  },
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen 2.5 1.5B Instruct (Q4)',
    subtitle: 'মাল্টিলিঙ্গুয়াল (বাংলা/ইংরেজি) JSON কমান্ড ও দ্রুত অফলাইন প্ল্যানিং (~1.6 GB)',
    approxSizeLabel: '~1.6 GB',
    vramMB: 1630,
    ramLabel: '3–4 GB RAM / GPU',
    license: 'Free · Apache 2.0',
    tier: '2gb',
  },
  {
    id: 'SmolLM2-1.7B-Instruct-q4f16_1-MLC',
    label: 'SmolLM2 1.7B Instruct (Q4)',
    subtitle: 'কমপ্যাক্ট অন-ডিভাইস অ্যাকশন ব্রেকডাউন ও দ্রুত টেক্সট জেনারেটর (~1.8 GB)',
    approxSizeLabel: '~1.8 GB',
    vramMB: 1774,
    ramLabel: '3–4 GB RAM / GPU',
    license: 'Free · Apache 2.0',
    tier: '2gb',
  },
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 1B Instruct (Q4)',
    subtitle: '১ জিবির নিচে দ্রুত অ্যাকশন ও ডায়ালগ প্ল্যানার (~880 MB)',
    approxSizeLabel: '~880 MB',
    vramMB: 879,
    ramLabel: '2–3 GB RAM / GPU',
    license: 'Free · Llama Community',
    tier: '1gb',
  },
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen 2.5 0.5B Instruct (Q4)',
    subtitle: 'কম স্টোরেজে দ্রুত বাংলা/ইংরেজি নির্দেশনা বোঝার মডেল (~945 MB)',
    approxSizeLabel: '~945 MB',
    vramMB: 945,
    ramLabel: '2 GB RAM / GPU',
    license: 'Free · Apache 2.0',
    tier: '1gb',
  },
  {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    label: 'SmolLM2 360M Instruct (Q4)',
    subtitle: 'সবচেয়ে হালকা রিয়েল WebGPU মডেল—দ্রুত টেস্ট করার জন্য (~376 MB)',
    approxSizeLabel: '~376 MB',
    vramMB: 376,
    ramLabel: '1–2 GB RAM / GPU',
    license: 'Free · Apache 2.0',
    tier: 'compact',
  },
];

let activeEngine: MLCEngineInterface | null = null;
let activeLoadedModelId: string | null = null;
let loadingPromise: Promise<MLCEngineInterface> | null = null;

export function isWebGpuSupported(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export function getLoadedWebLlmModelId(): string | null {
  return activeLoadedModelId;
}

export async function getBrowserStorageEstimate(): Promise<{
  usageBytes: number;
  quotaBytes: number;
} | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}

export function formatStorageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Checks real browser Cache/IndexedDB to see which WebLLM models are actually downloaded.
 */
export async function getCachedWebLlmModelIds(): Promise<string[]> {
  try {
    const webllm = await import('@mlc-ai/web-llm');
    const cached: string[] = [];
    for (const model of WEBLLM_REAL_MODELS) {
      try {
        const hit = await webllm.hasModelInCache(model.id, webllm.prebuiltAppConfig);
        if (hit) cached.push(model.id);
      } catch {
        // Ignore single-model cache probe errors
      }
    }
    return cached;
  } catch {
    return [];
  }
}

/**
 * Downloads (if not cached) and loads a real WebLLM model into WebGPU memory.
 * Streams real download/compilation progress from @mlc-ai/web-llm.
 */
export async function loadRealWebLlmModel(
  modelId: string,
  onProgress?: (progressPct: number, statusText: string) => void
): Promise<MLCEngineInterface> {
  if (!isWebGpuSupported()) {
    throw new Error(
      'এই ব্রাউজারে WebGPU চালু নেই। আসল ~1–2 GB অফলাইন মডেল চালাতে Chrome/Edge (Desktop বা নতুন Android WebView/GPU) ব্যবহার করুন।'
    );
  }

  if (activeEngine && activeLoadedModelId === modelId) {
    onProgress?.(100, 'Model already loaded in GPU memory.');
    return activeEngine;
  }

  if (loadingPromise) {
    await loadingPromise.catch(() => {});
  }

  const run = (async () => {
    const webllm = await import('@mlc-ai/web-llm');

    if (activeEngine) {
      try {
        await activeEngine.unload();
      } catch {
        // Ignore unload failures
      }
      activeEngine = null;
      activeLoadedModelId = null;
    }

    const engine = await webllm.CreateMLCEngine(modelId, {
      appConfig: webllm.prebuiltAppConfig,
      initProgressCallback: (report: InitProgressReport) => {
        const pct = Math.max(0, Math.min(100, Math.round((report.progress || 0) * 100)));
        onProgress?.(pct, report.text || 'Initializing WebGPU model...');
      },
    });

    activeEngine = engine;
    activeLoadedModelId = modelId;
    onProgress?.(100, 'Ready in WebGPU memory.');
    return engine;
  })();

  loadingPromise = run;
  try {
    return await run;
  } finally {
    loadingPromise = null;
  }
}

export async function unloadRealWebLlmModel(): Promise<void> {
  if (!activeEngine) return;
  try {
    await activeEngine.unload();
  } catch {
    // Ignore unload errors
  }
  activeEngine = null;
  activeLoadedModelId = null;
}

/**
 * Deletes real downloaded WebLLM weights from browser Cache Storage & IndexedDB.
 */
export async function deleteRealWebLlmModel(modelId: string): Promise<void> {
  if (activeLoadedModelId === modelId) {
    await unloadRealWebLlmModel();
  }
  const webllm = await import('@mlc-ai/web-llm');
  await webllm.deleteModelAllInfoInCache(modelId, webllm.prebuiltAppConfig);
}

/**
 * Runs real on-device inference with the currently loaded WebGPU model.
 */
export async function runRealWebLlmChat(
  userPrompt: string,
  systemPrompt?: string
): Promise<string> {
  if (!activeEngine || !activeLoadedModelId) {
    throw new Error('কোনো WebGPU মডেল লোড করা নেই। আগে Settings থেকে একটি মডেল ডাউনলোড/লোড করুন।');
  }

  const sys =
    systemPrompt ||
    'You are KomaFlow Studio offline anime animation director. Reply concisely in the same language as the user (Bengali or English) with clear frame-by-frame animation timing, pose arcs, hand/wrist/head follow-through, and Disney principles.';

  const completion = await activeEngine.chat.completions.create({
    messages: [
      { role: 'system', content: sys },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.6,
    max_tokens: 280,
  });

  const text = completion.choices?.[0]?.message?.content?.trim();
  return text || 'মডেল থেকে কোনো টেক্সট পাওয়া যায়নি।';
}
