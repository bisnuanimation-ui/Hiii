import { CustomModelPreset, OnlineProvider } from '../types/studio';

export type ApiRoutingMode = 'auto' | 'direct' | 'server';

export interface DirectProviderEntry {
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface DirectVaultConfig {
  activeProvider: OnlineProvider;
  providers: Record<OnlineProvider, DirectProviderEntry>;
  presets: CustomModelPreset[];
}

export const API_ROUTING_MODE_KEY = 'komaflow_api_routing_mode_v1';
const DIRECT_VAULT_STORAGE_KEY = 'komaflow_direct_vault_v1';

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
};

interface EncryptedVaultEnvelope {
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passcode: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passcode.trim()),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 120_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function loadApiRoutingMode(): ApiRoutingMode {
  try {
    const raw = localStorage.getItem(API_ROUTING_MODE_KEY);
    if (raw === 'auto' || raw === 'direct' || raw === 'server') return raw;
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

export function hasDirectVault(): boolean {
  try {
    return Boolean(localStorage.getItem(DIRECT_VAULT_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function saveDirectVault(
  passcode: string,
  config: DirectVaultConfig
): Promise<void> {
  const trimmed = passcode.trim();
  if (trimmed.length < 4) {
    throw new Error('Passcode must be at least 4 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(trimmed, salt);
  const enc = new TextEncoder();
  const plainBytes = enc.encode(JSON.stringify(config));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plainBytes
  );
  const envelope: EncryptedVaultEnvelope = {
    version: 1,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
  };
  localStorage.setItem(DIRECT_VAULT_STORAGE_KEY, JSON.stringify(envelope));
}

export async function unlockDirectVault(passcode: string): Promise<DirectVaultConfig> {
  const raw = localStorage.getItem(DIRECT_VAULT_STORAGE_KEY);
  if (!raw) {
    throw new Error('No direct vault found on this device.');
  }
  const envelope = JSON.parse(raw) as EncryptedVaultEnvelope;
  if (!envelope?.salt || !envelope?.iv || !envelope?.ciphertext) {
    throw new Error('Vault data is corrupted.');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveAesKey(passcode, salt);
  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
  } catch {
    throw new Error('Invalid local device passcode.');
  }
  const dec = new TextDecoder();
  const parsed = JSON.parse(dec.decode(plainBuf)) as Partial<DirectVaultConfig>;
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
    presets: Array.isArray(parsed.presets) ? parsed.presets : DEFAULT_DIRECT_CONFIG.presets,
  };
}

export function clearDirectVault(): void {
  try {
    localStorage.removeItem(DIRECT_VAULT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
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
  const apiKey = entry.apiKey.trim();
  const model = (opts.modelOverride || entry.model || DEFAULT_DIRECT_CONFIG.providers[provider].model).trim();
  if (!apiKey) {
    throw new Error(`${provider.toUpperCase()} API key is not set in Direct Vault.`);
  }
  if (!model) {
    throw new Error(`${provider.toUpperCase()} model ID is not set.`);
  }

  const images = (opts.imageDataUrls || [])
    .map(parseImageDataUrl)
    .filter((x): x is { mime_type: string; data: string } => Boolean(x));

  if (provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const parts: Array<Record<string, unknown>> = [
      ...images.map((img) => ({
        inlineData: { mimeType: img.mime_type, data: img.data },
      })),
      { text: opts.promptText },
    ];
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.systemInstruction }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `Gemini direct API returned ${res.status}`);
    }
    const text = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('\n')
      .trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return { text: extractJsonObject(text), provider, model };
  }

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
    const json = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `Claude direct API returned ${res.status}`);
    }
    const text = (json.content || [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text)
      .join('\n')
      .trim();
    if (!text) throw new Error('Claude returned an empty response.');
    return { text: extractJsonObject(text), provider, model };
  }

  let endpoint = 'https://api.openai.com/v1/chat/completions';
  if (provider === 'custom') {
    const safeBase = validatePublicHttpsUrlClient(entry.baseUrl);
    if (!safeBase) {
      throw new Error('Custom API Base URL must be a valid public https:// URL.');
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
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message || `${provider.toUpperCase()} direct API returned ${res.status}`);
  }
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`${provider.toUpperCase()} returned an empty response.`);
  return { text: extractJsonObject(text), provider, model };
}

export async function testDirectProvider(
  config: DirectVaultConfig,
  provider: OnlineProvider,
  modelOverride?: string
): Promise<{ ok: boolean; latencyMs: number; model: string }> {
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
