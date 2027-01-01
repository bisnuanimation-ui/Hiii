import { CustomModelPreset, OnlineProvider } from '../types/studio';

export type ApiRoutingMode = 'direct' | 'auto' | 'server';

export interface DirectProviderEntry {
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface DirectConnectionStatus {
  model: string;
  at: string;
  latencyMs?: number;
}

export interface DirectVaultConfig {
  activeProvider: OnlineProvider;
  providers: Record<OnlineProvider, DirectProviderEntry>;
  presets: CustomModelPreset[];
  lastConnected?: Partial<Record<OnlineProvider, DirectConnectionStatus>>;
}

export const API_ROUTING_MODE_KEY = 'komaflow_api_routing_mode_v1';
const DIRECT_VAULT_STORAGE_KEY = 'komaflow_direct_vault_v1';
const BYOK_CONFIG_STORAGE_KEY = 'komaflow_byok_config_v1';
const BYOK_IDB_NAME = 'komaflow_byok_db';
const BYOK_IDB_STORE = 'vault';
const BYOK_IDB_KEY = 'config';

export const DEFAULT_DIRECT_CONFIG: DirectVaultConfig = {
  activeProvider: 'gemini',
  providers: {
    gemini: { apiKey: '', model: 'gemini-2.5-flash', baseUrl: '' },
    claude: { apiKey: '', model: 'claude-sonnet-4-20250514', baseUrl: '' },
    openai: { apiKey: '', model: 'gpt-4o-mini', baseUrl: '' },
    custom: { apiKey: '', model: '', baseUrl: '' },
  },
  presets: [
    { id: 'd-gemini-flash', label: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash' },
    { id: 'd-claude-sonnet', label: 'Claude Sonnet 4', provider: 'claude', model: 'claude-sonnet-4-20250514' },
    { id: 'd-openai-4o-mini', label: 'GPT-4o Mini', provider: 'openai', model: 'gpt-4o-mini' },
  ],
  lastConnected: {},
};

function normalizeDirectConfig(parsed?: Partial<DirectVaultConfig> | null): DirectVaultConfig {
  if (!parsed || typeof parsed !== 'object') {
    return {
      activeProvider: DEFAULT_DIRECT_CONFIG.activeProvider,
      providers: {
        gemini: { ...DEFAULT_DIRECT_CONFIG.providers.gemini },
        claude: { ...DEFAULT_DIRECT_CONFIG.providers.claude },
        openai: { ...DEFAULT_DIRECT_CONFIG.providers.openai },
        custom: { ...DEFAULT_DIRECT_CONFIG.providers.custom },
      },
      presets: [...DEFAULT_DIRECT_CONFIG.presets],
      lastConnected: {},
    };
  }
  return {
    activeProvider:
      parsed.activeProvider === 'gemini' ||
      parsed.activeProvider === 'claude' ||
      parsed.activeProvider === 'openai' ||
      parsed.activeProvider === 'custom'
        ? parsed.activeProvider
        : 'gemini',
    providers: {
      gemini: {
        ...DEFAULT_DIRECT_CONFIG.providers.gemini,
        ...(parsed.providers?.gemini || {}),
      },
      claude: {
        ...DEFAULT_DIRECT_CONFIG.providers.claude,
        ...(parsed.providers?.claude || {}),
      },
      openai: {
        ...DEFAULT_DIRECT_CONFIG.providers.openai,
        ...(parsed.providers?.openai || {}),
      },
      custom: {
        ...DEFAULT_DIRECT_CONFIG.providers.custom,
        ...(parsed.providers?.custom || {}),
      },
    },
    presets: Array.isArray(parsed.presets) ? parsed.presets : [...DEFAULT_DIRECT_CONFIG.presets],
    lastConnected:
      parsed.lastConnected && typeof parsed.lastConnected === 'object'
        ? { ...parsed.lastConnected }
        : {},
  };
}

function countSavedKeys(config: DirectVaultConfig): number {
  let count = 0;
  for (const id of ['gemini', 'claude', 'openai', 'custom'] as OnlineProvider[]) {
    if (config.providers[id]?.apiKey?.trim()) count += 1;
  }
  return count;
}

function openByokIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(BYOK_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(BYOK_IDB_STORE)) {
          db.createObjectStore(BYOK_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeByokIdb(config: DirectVaultConfig): Promise<void> {
  const db = await openByokIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(BYOK_IDB_STORE, 'readwrite');
      tx.objectStore(BYOK_IDB_STORE).put(config, BYOK_IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function readByokIdb(): Promise<DirectVaultConfig | null> {
  const db = await openByokIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BYOK_IDB_STORE, 'readonly');
      const req = tx.objectStore(BYOK_IDB_STORE).get(BYOK_IDB_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(req.result ? normalizeDirectConfig(req.result as Partial<DirectVaultConfig>) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function clearByokIdb(): Promise<void> {
  const db = await openByokIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(BYOK_IDB_STORE, 'readwrite');
      tx.objectStore(BYOK_IDB_STORE).delete(BYOK_IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Safely parse a fetch Response as JSON without throwing
 * "Unexpected token '<', \"<!doctype\"... is not valid JSON" on static/APK hosts.
 */
export async function safeParseJsonResponse<T = Record<string, unknown>>(
  res: Response,
  fallbackError = 'সার্ভার JSON রেসপন্স দেয়নি।'
): Promise<T> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  const raw = await res.text();
  const trimmed = raw.trim();
  if (!ct.includes('json') && (trimmed.startsWith('<!') || trimmed.startsWith('<html'))) {
    throw new Error(fallbackError);
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(fallbackError);
  }
}

export function loadApiRoutingMode(): ApiRoutingMode {
  try {
    const raw = localStorage.getItem(API_ROUTING_MODE_KEY);
    if (raw === 'direct' || raw === 'auto' || raw === 'server') return raw;
  } catch {
    // Ignore storage read errors
  }
  return 'auto';
}

export function saveApiRoutingMode(mode: ApiRoutingMode): void {
  try {
    localStorage.setItem(API_ROUTING_MODE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

/** Passwordless per-user BYOK storage (strictly on this user's own device) */
export function loadOpenDirectConfig(): DirectVaultConfig {
  try {
    const raw = localStorage.getItem(BYOK_CONFIG_STORAGE_KEY);
    if (!raw) return normalizeDirectConfig(null);
    return normalizeDirectConfig(JSON.parse(raw) as Partial<DirectVaultConfig>);
  } catch {
    return normalizeDirectConfig(null);
  }
}

/**
 * Hydrate BYOK config from both localStorage and IndexedDB so API keys remain
 * reliably persisted on Android WebView/APK restarts.
 */
export async function loadOpenDirectConfigAsync(): Promise<DirectVaultConfig> {
  const localCfg = loadOpenDirectConfig();
  const idbCfg = await readByokIdb();
  if (!idbCfg) {
    if (countSavedKeys(localCfg) > 0) {
      void writeByokIdb(localCfg);
    }
    return localCfg;
  }
  const localKeys = countSavedKeys(localCfg);
  const idbKeys = countSavedKeys(idbCfg);
  if (idbKeys > localKeys) {
    try {
      localStorage.setItem(BYOK_CONFIG_STORAGE_KEY, JSON.stringify(idbCfg));
    } catch {
      // Ignore storage write errors
    }
    return idbCfg;
  }
  return localCfg;
}

export function saveOpenDirectConfig(config: DirectVaultConfig): void {
  const normalized = normalizeDirectConfig(config);
  try {
    localStorage.setItem(BYOK_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage write errors
  }
  void writeByokIdb(normalized);
}

export function clearOpenDirectConfig(): void {
  try {
    localStorage.removeItem(BYOK_CONFIG_STORAGE_KEY);
    localStorage.removeItem(DIRECT_VAULT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  void clearByokIdb();
}

export function hasAnyDirectApiKey(config: DirectVaultConfig | null): boolean {
  if (!config) return false;
  return countSavedKeys(config) > 0;
}

// Keep legacy helper exports so existing imports remain type-safe
export function hasDirectVault(): boolean {
  try {
    return Boolean(localStorage.getItem(BYOK_CONFIG_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function saveDirectVault(_passcode: string, config: DirectVaultConfig): Promise<void> {
  saveOpenDirectConfig(config);
}

export async function unlockDirectVault(_passcode: string): Promise<DirectVaultConfig> {
  return loadOpenDirectConfigAsync();
}

export function clearDirectVault(): void {
  clearOpenDirectConfig();
}

export function validatePublicHttpsUrlClient(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === '0.0.0.0' ||
    host === '[::1]'
  ) {
    return null;
  }
  parsed.hash = '';
  return parsed.toString().replace(/\/+$/, '');
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first !== -1 && last > first) return trimmed.slice(first, last + 1);
  return trimmed;
}

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

function parseImageDataUrl(url: string): { mime_type: string; data: string } | null {
  const m = url.match(DATA_URL_RE);
  if (!m) return null;
  return { mime_type: m[1], data: m[2] };
}

export async function callDirectProvider(opts: {
  config: DirectVaultConfig;
  provider?: OnlineProvider;
  modelOverride?: string;
  systemInstruction: string;
  promptText: string;
  imageDataUrls?: string[];
}): Promise<{ text: string; provider: OnlineProvider; model: string }> {
  const provider = opts.provider || opts.config.activeProvider;
  const entry = opts.config.providers[provider];
  const model = (opts.modelOverride || entry?.model || DEFAULT_DIRECT_CONFIG.providers[provider].model).trim();

  // Route all Gemini API calls through the server so they use process.env.GEMINI_API_KEY
  if (provider === 'gemini') {
    const res = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelOverride: model || undefined,
        systemInstruction: opts.systemInstruction,
        promptText: opts.promptText,
        imageDataUrls: opts.imageDataUrls || [],
      }),
    });
    const json = await safeParseJsonResponse<{
      text?: string;
      model?: string;
      error?: string;
    }>(res, 'Gemini server API থেকে সঠিক JSON আসেনি।');
    if (!res.ok) {
      throw new Error(json.error || `Gemini server API returned ${res.status}`);
    }
    const text = json.text?.trim();
    if (!text) throw new Error('Gemini খালি উত্তর দিয়েছে।');
    return { text: extractJsonObject(text), provider: 'gemini', model: json.model || model };
  }

  const apiKey = entry.apiKey.trim();
  if (!apiKey) {
    throw new Error(`${provider.toUpperCase()} API কী দেওয়া নেই — API Settings-এ গিয়ে আপনার নিজের কী দিন।`);
  }
  if (!model) {
    throw new Error(`${provider.toUpperCase()} Model ID দেওয়া নেই।`);
  }

  const images = (opts.imageDataUrls || [])
    .map(parseImageDataUrl)
    .filter((x): x is { mime_type: string; data: string } => Boolean(x));

  if (provider === 'claude') {
    const content: Array<Record<string, unknown>> = [
      ...images.map((img) => ({
        type: 'image',
        source: { type: 'base64', media_type: img.mime_type, data: img.data },
      })),
      { type: 'text', text: opts.promptText },
    ];
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: `${opts.systemInstruction}\nReturn ONLY valid JSON with no markdown fences.`,
        messages: [{ role: 'user', content }],
      }),
    });
    const json = await safeParseJsonResponse<{
      content?: Array<{ type?: string; text?: string }>;
      error?: { message?: string };
    }>(res, 'Claude API থেকে সঠিক JSON আসেনি।');
    if (!res.ok) {
      throw new Error(json.error?.message || `Claude direct API returned ${res.status}`);
    }
    const text = (json.content || [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text)
      .join('\n')
      .trim();
    if (!text) throw new Error('Claude খালি উত্তর দিয়েছে।');
    return { text: extractJsonObject(text), provider, model };
  }

  let endpoint = 'https://api.openai.com/v1/chat/completions';
  if (provider === 'custom') {
    const safeBase = validatePublicHttpsUrlClient(entry.baseUrl);
    if (!safeBase) {
      throw new Error('Custom API Base URL অবশ্যই একটি পাবলিক https:// URL হতে হবে।');
    }
    endpoint = safeBase.endsWith('/chat/completions')
      ? safeBase
      : `${safeBase}/chat/completions`;
  }

  const userContent: Array<Record<string, unknown>> = [
    ...images.map((img) => ({
      type: 'image_url',
      image_url: { url: `data:${img.mime_type};base64,${img.data}` },
    })),
    { type: 'text', text: opts.promptText },
  ];

  const body: Record<string, unknown> = {
    model,
    messages: [
      {
        role: 'system',
        content: `${opts.systemInstruction}\nReturn ONLY valid JSON with no markdown fences.`,
      },
      { role: 'user', content: images.length > 0 ? userContent : opts.promptText },
    ],
  };
  if (provider === 'openai') {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  const json = await safeParseJsonResponse<{
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  }>(res, `${provider.toUpperCase()} API থেকে সঠিক JSON আসেনি।`);
  if (!res.ok) {
    throw new Error(json.error?.message || `${provider.toUpperCase()} direct API returned ${res.status}`);
  }
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`${provider.toUpperCase()} খালি উত্তর দিয়েছে।`);
  return { text: extractJsonObject(text), provider, model };
}

export async function testDirectProvider(
  config: DirectVaultConfig,
  provider: OnlineProvider,
  modelOverride?: string
): Promise<{ ok: boolean; latencyMs: number; model: string }> {
  if (provider === 'gemini') {
    const res = await fetch('/api/gemini/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelOverride: modelOverride?.trim() || undefined }),
    });
    const json = await safeParseJsonResponse<{
      ok?: boolean;
      latencyMs?: number;
      model?: string;
      error?: string;
    }>(res, 'Gemini server test failed.');
    if (!res.ok || !json.ok) {
      throw new Error(json.error || `Gemini test returned ${res.status}`);
    }
    return { ok: true, latencyMs: json.latencyMs ?? 0, model: json.model || modelOverride || 'gemini-helium' };
  }
  const start = Date.now();
  const res = await callDirectProvider({
    config,
    provider,
    modelOverride,
    systemInstruction: 'Reply with JSON only.',
    promptText: 'Return {"status":"ok"}',
  });
  return { ok: true, latencyMs: Date.now() - start, model: res.model };
}

export function isDirectProviderReady(
  config: DirectVaultConfig | null,
  provider?: OnlineProvider
): boolean {
  if (!config) return false;
  const target = provider || config.activeProvider;
  if (target === 'gemini') return true;
  const entry = config.providers[target];
  if (!entry?.apiKey?.trim() || !entry?.model?.trim()) return false;
  if (target === 'custom') return Boolean(validatePublicHttpsUrlClient(entry.baseUrl));
  return true;
}

export function maskLocalKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
