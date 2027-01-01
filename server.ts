import express from 'express';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type ProviderId = 'gemini' | 'claude' | 'openai' | 'custom';

interface StoredPasscodeHash {
  saltHex: string;
  hashHex: string;
}

interface CustomModelPreset {
  id: string;
  label: string;
  provider: ProviderId;
  model: string;
}

interface RuntimeProviderConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

interface RuntimeConfig {
  activeProvider: ProviderId;
  providers: Record<ProviderId, RuntimeProviderConfig>;
  presets: CustomModelPreset[];
}

const VALID_PROVIDERS: ProviderId[] = ['gemini', 'claude', 'openai', 'custom'];

const DEFAULT_MODELS: Record<ProviderId, string> = {
  gemini: 'gemini-helium',
  claude: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o-mini',
  custom: '',
};

const runtimeConfig: RuntimeConfig = {
  activeProvider: 'gemini',
  providers: {
    gemini: { apiKey: '', model: DEFAULT_MODELS.gemini, baseUrl: '' },
    claude: { apiKey: '', model: DEFAULT_MODELS.claude, baseUrl: '' },
    openai: { apiKey: '', model: DEFAULT_MODELS.openai, baseUrl: '' },
    custom: {
      apiKey: '',
      model: (process.env.CUSTOM_AI_MODEL || '').trim(),
      baseUrl: (process.env.CUSTOM_AI_BASE_URL || '').trim(),
    },
  },
  presets: [
    { id: 'preset-gemini-helium', label: 'Gemini Helium (Studio)', provider: 'gemini', model: 'gemini-helium' },
    { id: 'preset-gemini-flash', label: 'Gemini 2.5 Flash', provider: 'gemini', model: 'gemini-2.5-flash' },
    { id: 'preset-claude-sonnet', label: 'Claude Sonnet 4', provider: 'claude', model: 'claude-sonnet-4-20250514' },
    { id: 'preset-claude-haiku', label: 'Claude 3.5 Haiku', provider: 'claude', model: 'claude-3-5-haiku-latest' },
    { id: 'preset-openai-4o-mini', label: 'GPT-4o Mini', provider: 'openai', model: 'gpt-4o-mini' },
    { id: 'preset-openai-4o', label: 'GPT-4o', provider: 'openai', model: 'gpt-4o' },
  ],
};

// Admin passcode & session state (kept purely in server memory)
let claimedPasscodeHash: StoredPasscodeHash | null = null;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const activeSessions = new Map<string, number>(); // tokenHash -> expiresAt
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_PRINCIPLES: Record<string, string> = {
  squash_stretch: 'Squash & Stretch (preserve total volume while compressing on contact and stretching along velocity)',
  anticipation: 'Anticipation (brief reverse counter-move before primary launch)',
  staging: 'Staging (keep silhouette clean, readable, and centered in negative space)',
  pose_to_pose: 'Straight Ahead & Pose to Pose (crisp key pose anchors with balanced breakdown frame)',
  follow_through: 'Follow Through & Overlapping Action (trailing parts lag behind primary mass and settle late)',
  slow_in_out: 'Slow In & Slow Out (tight spacing near keyframes, wider spacing mid-flight)',
  arcs: 'Arcs (follow natural curved parabolic/pendulum trajectory instead of linear line)',
  secondary_action: 'Secondary Action (subtle complementary tilt/shear reinforcing the main pose)',
  timing: 'Timing (deliberate frame spacing rhythm communicating weight and snap)',
  exaggeration: 'Exaggeration (tastefully amplified peaks without breaking model identity)',
  solid_drawing: 'Solid Drawing (maintain consistent line weight, volume, and silhouette proportions)',
  appeal: 'Appeal (pleasing rhythmic silhouettes, clean tangents, zero awkward distortion)',
};

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

function isPlaceholderKey(val: string | undefined, placeholder: string): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return !trimmed || trimmed === placeholder;
}

function getEnvPasscode(): string {
  const raw = process.env.ADMIN_PANEL_PASSCODE;
  return typeof raw === 'string' ? raw.trim() : '';
}

function hashPasscodeScrypt(passcode: string): StoredPasscodeHash {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(passcode, salt, 64);
  return { saltHex: salt.toString('hex'), hashHex: hash.toString('hex') };
}

function verifyPasscodeConstantTime(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  const envPass = getEnvPasscode();
  if (envPass) {
    const a = crypto.createHash('sha256').update(trimmed).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!claimedPasscodeHash) return false;
  const salt = Buffer.from(claimedPasscodeHash.saltHex, 'hex');
  const expected = Buffer.from(claimedPasscodeHash.hashHex, 'hex');
  const actual = crypto.scryptSync(trimmed, salt, 64);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function tokenDigest(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function issueAdminSession(): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  activeSessions.set(tokenDigest(token), expiresAt);
  // Prune expired sessions opportunistically
  for (const [k, exp] of activeSessions) {
    if (exp <= Date.now()) activeSessions.delete(k);
  }
  return { token, expiresAt };
}

function verifyAdminRequest(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken || rawToken.length < 20) return null;
  const digest = tokenDigest(rawToken);
  const exp = activeSessions.get(digest);
  if (!exp || exp <= Date.now()) {
    activeSessions.delete(digest);
    return null;
  }
  return digest;
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const digest = verifyAdminRequest(req);
  if (!digest) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < 10;
}

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(ip: string): void {
  loginAttempts.delete(ip);
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrBlockedIp(normalized.slice(7));
    }
    return false;
  }
  return true;
}

async function validateExternalHttpsUrl(rawUrl: string): Promise<string | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return null;
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) return null;
  } else {
    try {
      const addresses = await dns.lookup(host, { all: true });
      if (!addresses.length) return null;
      for (const addr of addresses) {
        if (isPrivateOrBlockedIp(addr.address)) return null;
      }
    } catch {
      return null;
    }
  }
  parsed.hash = '';
  return parsed.toString().replace(/\/+$/, '');
}

function getEffectiveProvider(provider: ProviderId): {
  apiKey: string;
  model: string;
  baseUrl: string;
  source: 'admin' | 'env' | 'none';
} {
  const cfg = runtimeConfig.providers[provider];
  if (provider === 'gemini') {
    if (cfg.apiKey) {
      return { apiKey: cfg.apiKey, model: cfg.model || DEFAULT_MODELS.gemini, baseUrl: '', source: 'admin' };
    }
    if (!isPlaceholderKey(process.env.GEMINI_API_KEY, 'MY_GEMINI_API_KEY')) {
      return {
        apiKey: process.env.GEMINI_API_KEY!.trim(),
        model: cfg.model || DEFAULT_MODELS.gemini,
        baseUrl: '',
        source: 'env',
      };
    }
    return { apiKey: '', model: cfg.model || DEFAULT_MODELS.gemini, baseUrl: '', source: 'none' };
  }
  if (provider === 'claude') {
    if (cfg.apiKey) {
      return { apiKey: cfg.apiKey, model: cfg.model || DEFAULT_MODELS.claude, baseUrl: '', source: 'admin' };
    }
    if (!isPlaceholderKey(process.env.ANTHROPIC_API_KEY, 'MY_ANTHROPIC_API_KEY')) {
      return {
        apiKey: process.env.ANTHROPIC_API_KEY!.trim(),
        model: cfg.model || DEFAULT_MODELS.claude,
        baseUrl: '',
        source: 'env',
      };
    }
    return { apiKey: '', model: cfg.model || DEFAULT_MODELS.claude, baseUrl: '', source: 'none' };
  }
  if (provider === 'openai') {
    if (cfg.apiKey) {
      return { apiKey: cfg.apiKey, model: cfg.model || DEFAULT_MODELS.openai, baseUrl: '', source: 'admin' };
    }
    if (!isPlaceholderKey(process.env.OPENAI_API_KEY, 'MY_OPENAI_API_KEY')) {
      return {
        apiKey: process.env.OPENAI_API_KEY!.trim(),
        model: cfg.model || DEFAULT_MODELS.openai,
        baseUrl: '',
        source: 'env',
      };
    }
    return { apiKey: '', model: cfg.model || DEFAULT_MODELS.openai, baseUrl: '', source: 'none' };
  }
  // custom (OpenAI-compatible: Plot / OpenRouter / DeepSeek / Groq / etc.)
  const baseUrl = cfg.baseUrl || (process.env.CUSTOM_AI_BASE_URL || '').trim();
  const model = cfg.model || (process.env.CUSTOM_AI_MODEL || '').trim();
  if (cfg.apiKey) {
    return { apiKey: cfg.apiKey, model, baseUrl, source: 'admin' };
  }
  if (!isPlaceholderKey(process.env.CUSTOM_AI_API_KEY, 'MY_CUSTOM_AI_API_KEY')) {
    return {
      apiKey: process.env.CUSTOM_AI_API_KEY!.trim(),
      model,
      baseUrl,
      source: 'env',
    };
  }
  return { apiKey: '', model, baseUrl, source: 'none' };
}

function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function buildPublicHealth() {
  const gemini = getEffectiveProvider('gemini');
  const claude = getEffectiveProvider('claude');
  const openai = getEffectiveProvider('openai');
  const custom = getEffectiveProvider('custom');
  const customReady = Boolean(custom.apiKey && custom.baseUrl && custom.model);
  const active = runtimeConfig.activeProvider;
  const activeInfo = getEffectiveProvider(active);
  return {
    ok: true,
    geminiConfigured: Boolean(gemini.apiKey),
    claudeConfigured: Boolean(claude.apiKey),
    openaiConfigured: Boolean(openai.apiKey),
    customConfigured: customReady,
    activeProvider: active,
    activeModel: activeInfo.model || DEFAULT_MODELS[active],
    providers: {
      gemini: { configured: Boolean(gemini.apiKey), model: gemini.model },
      claude: { configured: Boolean(claude.apiKey), model: claude.model },
      openai: { configured: Boolean(openai.apiKey), model: openai.model },
      custom: { configured: customReady, model: custom.model, baseUrl: custom.baseUrl },
    },
    presets: runtimeConfig.presets,
    mode: IS_PROD ? 'production' : 'development',
  };
}

function buildMaskedAdminConfig() {
  const providersOut: Record<
    ProviderId,
    {
      configured: boolean;
      maskedKey: string;
      source: 'admin' | 'env' | 'none';
      model: string;
      baseUrl: string;
    }
  > = {
    gemini: { configured: false, maskedKey: '', source: 'none', model: '', baseUrl: '' },
    claude: { configured: false, maskedKey: '', source: 'none', model: '', baseUrl: '' },
    openai: { configured: false, maskedKey: '', source: 'none', model: '', baseUrl: '' },
    custom: { configured: false, maskedKey: '', source: 'none', model: '', baseUrl: '' },
  };
  for (const id of VALID_PROVIDERS) {
    const eff = getEffectiveProvider(id);
    const configured =
      id === 'custom'
        ? Boolean(eff.apiKey && eff.baseUrl && eff.model)
        : Boolean(eff.apiKey);
    providersOut[id] = {
      configured,
      maskedKey: eff.apiKey ? maskKey(eff.apiKey) : '',
      source: eff.source,
      model: eff.model,
      baseUrl: eff.baseUrl,
    };
  }
  return {
    activeProvider: runtimeConfig.activeProvider,
    envPasscodeActive: Boolean(getEnvPasscode()),
    providers: providersOut,
    presets: runtimeConfig.presets,
  };
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

interface ImagePart {
  mime_type: string;
  data: string;
}

async function callNonGeminiProvider(opts: {
  provider: Exclude<ProviderId, 'gemini'>;
  modelOverride?: string;
  systemInstruction: string;
  promptText: string;
  images: ImagePart[];
  jsonSchemaHint: string;
}): Promise<{ text: string; modelUsed: string; providerUsed: ProviderId }> {
  const eff = getEffectiveProvider(opts.provider);
  const model = (opts.modelOverride || eff.model || DEFAULT_MODELS[opts.provider]).trim();
  if (!eff.apiKey) {
    throw new Error(`${opts.provider.toUpperCase()} API key is not configured.`);
  }
  const systemWithJson = `${opts.systemInstruction}\n\nIMPORTANT: Return ONLY strict valid JSON (no markdown fences, no commentary outside JSON) matching this structure:\n${opts.jsonSchemaHint}`;

  if (opts.provider === 'claude') {
    const content: Array<Record<string, unknown>> = [];
    for (const img of opts.images) {
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: img.mime_type,
          data: img.data,
        },
      });
    }
    content.push({ type: 'text', text: opts.promptText });

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': eff.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemWithJson,
        messages: [{ role: 'user', content }],
      }),
    });
    const json = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `Claude API returned ${res.status}`);
    }
    const text = (json.content || [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text)
      .join('\n')
      .trim();
    if (!text) {
      throw new Error('Claude returned an empty response.');
    }
    return { text: extractJsonObject(text), modelUsed: model, providerUsed: 'claude' };
  }

  // OpenAI or Custom OpenAI-compatible (Plot / OpenRouter / DeepSeek / Groq / etc.)
  let endpoint = 'https://api.openai.com/v1/chat/completions';
  if (opts.provider === 'custom') {
    const safeBase = await validateExternalHttpsUrl(eff.baseUrl);
    if (!safeBase) {
      throw new Error('Custom API Base URL must be a valid public https:// URL.');
    }
    if (!model) {
      throw new Error('Custom API model ID is not configured.');
    }
    endpoint = safeBase.endsWith('/chat/completions')
      ? safeBase
      : `${safeBase}/chat/completions`;
  }

  const userContent: Array<Record<string, unknown>> = opts.images.map((img) => ({
    type: 'image_url',
    image_url: { url: `data:${img.mime_type};base64,${img.data}` },
  }));
  userContent.push({ type: 'text', text: opts.promptText });

  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: systemWithJson },
      { role: 'user', content: opts.images.length > 0 ? userContent : opts.promptText },
    ],
  };
  if (opts.provider === 'openai') {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${eff.apiKey}`,
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message || `${opts.provider.toUpperCase()} API returned ${res.status}`);
  }
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error(`${opts.provider.toUpperCase()} returned an empty response.`);
  }
  return { text: extractJsonObject(text), modelUsed: model, providerUsed: opts.provider };
}

function getGeminiClient(): { ai: GoogleGenAI; model: string } | null {
  const eff = getEffectiveProvider('gemini');
  if (!eff.apiKey) return null;
  const ai = new GoogleGenAI({
    apiKey: eff.apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, model: eff.model || DEFAULT_MODELS.gemini };
}

function hasValidResponseSchema(schema?: Record<string, unknown>): boolean {
  if (!schema || typeof schema !== 'object') return false;
  if (schema.type === 'object') {
    const props = schema.properties;
    return Boolean(props && typeof props === 'object' && Object.keys(props as Record<string, unknown>).length > 0);
  }
  return typeof schema.type === 'string';
}

async function callGeminiStructured(opts: {
  modelOverride?: string;
  systemInstruction: string;
  promptText: string;
  images: ImagePart[];
  schema?: Record<string, unknown>;
}): Promise<{ text: string; modelUsed: string }> {
  const client = getGeminiClient();
  if (!client) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.'
    );
  }
  const model = (opts.modelOverride || client.model || DEFAULT_MODELS.gemini).trim();
  if (model === 'gemini-helium') {
    const inputParts: Array<
      { type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }
    > = [
      ...opts.images.map((img) => ({
        type: 'image' as const,
        mime_type: img.mime_type,
        data: img.data,
      })),
      { type: 'text', text: opts.promptText },
    ];
    const responseFormat: {
      type: 'text';
      mime_type: 'application/json';
      schema?: Record<string, unknown>;
    } = {
      type: 'text',
      mime_type: 'application/json',
    };
    if (hasValidResponseSchema(opts.schema)) {
      responseFormat.schema = opts.schema;
    }
    const interaction = await client.ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction: opts.systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      input: inputParts,
      response_format: responseFormat,
    });
    const rawText = interaction.output_text?.trim();
    if (!rawText) throw new Error('Gemini returned an empty response.');
    return { text: extractJsonObject(rawText), modelUsed: model };
  }

  // Standard Gemini model IDs configured on the server
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    ...opts.images.map((img) => ({
      inlineData: { mimeType: img.mime_type, data: img.data },
    })),
    { text: opts.promptText },
  ];
  const response = await client.ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: opts.systemInstruction,
      responseMimeType: 'application/json',
    },
  });
  const rawText = response.text?.trim();
  if (!rawText) throw new Error('Gemini returned an empty response.');
  return { text: extractJsonObject(rawText), modelUsed: model };
}

function resolveRequestedProvider(raw: unknown): ProviderId {
  if (typeof raw === 'string' && VALID_PROVIDERS.includes(raw as ProviderId)) {
    return raw as ProviderId;
  }
  return runtimeConfig.activeProvider;
}

function parseDataUrl(value: unknown): ImagePart | null {
  if (typeof value !== 'string') return null;
  const match = value.match(DATA_URL_RE);
  if (!match) return null;
  const mime_type = match[1];
  const data = match[2];
  if (data.length > 7_000_000) return null;
  return { mime_type, data };
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeReadRepoFile(relPath: string): string {
  const allowedBase = path.resolve(__dirname);
  const resolved = path.resolve(allowedBase, relPath);
  if (!resolved.startsWith(allowedBase + path.sep)) {
    throw new Error('Invalid file path');
  }
  return fs.readFileSync(resolved, 'utf-8');
}

function normalizeInBetweenResult(
  parsed: Record<string, unknown>,
  frameCount: number,
  engineLabel: string
) {
  const rawFrames = Array.isArray(parsed.frames) ? parsed.frames : [];
  if (rawFrames.length === 0) {
    throw new Error('AI did not return any in-between frame parameters.');
  }
  const normalizedFrames = Array.from({ length: frameCount }, (_, i) => {
    const src = (rawFrames[i] ?? rawFrames[rawFrames.length - 1]) as Record<string, unknown>;
    const fallbackT = (i + 1) / (frameCount + 1);
    return {
      index: i + 1,
      t: clamp(Number(src?.t ?? fallbackT), -0.18, 1.18),
      morphWeight: clamp(Number(src?.morphWeight ?? fallbackT), 0, 1),
      arcOffsetX: clamp(Number(src?.arcOffsetX ?? 0), -0.22, 0.22),
      arcOffsetY: clamp(Number(src?.arcOffsetY ?? 0), -0.28, 0.28),
      scaleX: clamp(Number(src?.scaleX ?? 1), 0.72, 1.35),
      scaleY: clamp(Number(src?.scaleY ?? 1), 0.72, 1.35),
      rotationDeg: clamp(Number(src?.rotationDeg ?? 0), -35, 35),
      skewX: clamp(Number(src?.skewX ?? 0), -0.3, 0.3),
      smear: clamp(Number(src?.smear ?? 0), 0, 0.55),
      secondaryLag: clamp(Number(src?.secondaryLag ?? 0), -0.22, 0.22),
      note: typeof src?.note === 'string' ? src.note.slice(0, 80) : `Frame ${i + 1}`,
    };
  });
  const arc = (parsed.arcControlPoint ?? {}) as { x?: unknown; y?: unknown };
  return {
    engine: engineLabel,
    summary:
      typeof parsed.summary === 'string'
        ? parsed.summary.slice(0, 400)
        : 'Shape-preserving kinematic plan generated.',
    detectedMotion:
      typeof parsed.detectedMotion === 'string'
        ? parsed.detectedMotion.slice(0, 240)
        : 'Motion trajectory extracted from Keyframes A and B.',
    arcControlPoint: {
      x: clamp(Number(arc.x ?? 0), -0.3, 0.3),
      y: clamp(Number(arc.y ?? -0.12), -0.35, 0.35),
    },
    frames: normalizedFrames,
    principleBreakdown: Array.isArray(parsed.principleBreakdown)
      ? parsed.principleBreakdown
          .filter(
            (item: { id?: unknown; application?: unknown }) =>
              typeof item?.id === 'string' && typeof item?.application === 'string'
          )
          .slice(0, 12)
          .map((item: { id: string; application: string }) => ({
            id: item.id,
            application: item.application.slice(0, 220),
          }))
      : [],
    recommendedPrinciples: Array.isArray(parsed.recommendedPrinciples)
      ? parsed.recommendedPrinciples
          .filter(
            (item: { id?: unknown; weight?: unknown }) =>
              typeof item?.id === 'string' && Boolean(ALLOWED_PRINCIPLES[item.id])
          )
          .slice(0, 4)
          .map((item: { id: string; weight: number }) => ({
            id: item.id,
            weight: clamp(Number(item.weight ?? 0.78), 0.2, 1),
          }))
      : undefined,
  };
}

function sanitizeAnimePencilResult(
  parsed: Record<string, unknown>,
  frameCount: number,
  pencilStyle: string,
  engineLabel: string
) {
  const rawFrames = Array.isArray(parsed.frames) ? parsed.frames : [];
  if (rawFrames.length === 0) {
    throw new Error('AI did not return any anime pencil frames.');
  }
  const sanitizePt = (p: unknown, fx: number, fy: number): [number, number] => {
    if (Array.isArray(p) && p.length >= 2) {
      return [clamp(Number(p[0]), 0.02, 0.98), clamp(Number(p[1]), 0.02, 0.98)];
    }
    return [fx, fy];
  };
  const sanitizeGesture = (g: unknown) => {
    const s = String(g || 'open');
    if (s === 'fist' || s === 'point' || s === 'wave' || s === 'pinch' || s === 'bend_back') {
      return s;
    }
    return 'open';
  };
  const sanitizeExpr = (e: unknown) => {
    const s = String(e || 'neutral');
    if (s === 'happy' || s === 'determined' || s === 'surprised' || s === 'sad') return s;
    return 'neutral';
  };
  const sanitizeRole = (r: unknown) => {
    const s = String(r || 'clean');
    if (s === 'construction' || s === 'rough' || s === 'shade' || s === 'motion') return s;
    return 'clean';
  };

  const normalizedFrames = rawFrames
    .slice(0, frameCount)
    .map((rf: Record<string, unknown>, idx: number) => {
      const rawPose =
        rf.pose && typeof rf.pose === 'object' ? (rf.pose as Record<string, unknown>) : null;
      const rawHead =
        rawPose?.head && typeof rawPose.head === 'object'
          ? (rawPose.head as Record<string, unknown>)
          : null;
      const lHand =
        rawPose?.leftHand && typeof rawPose.leftHand === 'object'
          ? (rawPose.leftHand as Record<string, unknown>)
          : null;
      const rHand =
        rawPose?.rightHand && typeof rawPose.rightHand === 'object'
          ? (rawPose.rightHand as Record<string, unknown>)
          : null;

      const pose = rawPose
        ? {
            headCenter: sanitizePt(rawPose.headCenter, 0.5, 0.25),
            headRadius: clamp(Number(rawPose.headRadius ?? 0.11), 0.06, 0.16),
            head: {
              yaw: clamp(Number(rawHead?.yaw ?? 0), -1, 1),
              pitch: clamp(Number(rawHead?.pitch ?? 0), -1, 1),
              tiltDeg: clamp(Number(rawHead?.tiltDeg ?? 0), -35, 35),
              eyeOpen: clamp(Number(rawHead?.eyeOpen ?? 1), 0.05, 1),
              lookX: clamp(Number(rawHead?.lookX ?? 0), -1, 1),
              lookY: clamp(Number(rawHead?.lookY ?? 0), -1, 1),
              mouthOpen: clamp(Number(rawHead?.mouthOpen ?? 0.1), 0, 1),
              expression: sanitizeExpr(rawHead?.expression),
              hairLagX: clamp(Number(rawHead?.hairLagX ?? 0), -0.08, 0.08),
              hairLagY: clamp(Number(rawHead?.hairLagY ?? 0), -0.08, 0.08),
            },
            neck: sanitizePt(rawPose.neck, 0.5, 0.37),
            chest: sanitizePt(rawPose.chest, 0.5, 0.48),
            pelvis: sanitizePt(rawPose.pelvis, 0.5, 0.61),
            leftShoulder: sanitizePt(rawPose.leftShoulder, 0.42, 0.41),
            leftElbow: sanitizePt(rawPose.leftElbow, 0.37, 0.54),
            leftWrist: sanitizePt(rawPose.leftWrist, 0.38, 0.66),
            leftHand: {
              wristAngleDeg: clamp(Number(lHand?.wristAngleDeg ?? 0), -95, 95),
              fingerCurl: clamp(Number(lHand?.fingerCurl ?? 0.2), 0, 1),
              spread: clamp(Number(lHand?.spread ?? 0.4), 0, 1),
              gesture: sanitizeGesture(lHand?.gesture),
            },
            rightShoulder: sanitizePt(rawPose.rightShoulder, 0.58, 0.41),
            rightElbow: sanitizePt(rawPose.rightElbow, 0.63, 0.54),
            rightWrist: sanitizePt(rawPose.rightWrist, 0.62, 0.66),
            rightHand: {
              wristAngleDeg: clamp(Number(rHand?.wristAngleDeg ?? 0), -95, 95),
              fingerCurl: clamp(Number(rHand?.fingerCurl ?? 0.2), 0, 1),
              spread: clamp(Number(rHand?.spread ?? 0.4), 0, 1),
              gesture: sanitizeGesture(rHand?.gesture),
            },
            leftHip: sanitizePt(rawPose.leftHip, 0.45, 0.62),
            leftKnee: sanitizePt(rawPose.leftKnee, 0.44, 0.77),
            leftAnkle: sanitizePt(rawPose.leftAnkle, 0.43, 0.91),
            rightHip: sanitizePt(rawPose.rightHip, 0.55, 0.62),
            rightKnee: sanitizePt(rawPose.rightKnee, 0.56, 0.77),
            rightAnkle: sanitizePt(rawPose.rightAnkle, 0.57, 0.91),
            coatLagX: clamp(Number(rawPose.coatLagX ?? 0), -0.07, 0.07),
            coatLagY: clamp(Number(rawPose.coatLagY ?? 0), -0.07, 0.07),
          }
        : undefined;

      const rawStrokes = Array.isArray(rf.strokes) ? rf.strokes : [];
      const strokes = rawStrokes
        .filter(
          (s: unknown) =>
            s && typeof s === 'object' && Array.isArray((s as { points?: unknown }).points)
        )
        .slice(0, 28)
        .map((s: Record<string, unknown>) => ({
          points: (s.points as unknown[]).slice(0, 24).map((pt) => sanitizePt(pt, 0.5, 0.5)),
          role: sanitizeRole(s.role),
          width: clamp(Number(s.width ?? 2.4), 0.8, 10),
          closed: Boolean(s.closed),
        }));

      return {
        index: idx + 1,
        t: clamp(Number(rf.t ?? (idx + 1) / (frameCount + 1)), 0, 1),
        note: typeof rf.note === 'string' ? rf.note.slice(0, 80) : `Pencil F${idx + 1}`,
        pose,
        strokes: strokes.length > 0 ? strokes : undefined,
      };
    });

  return {
    engine: engineLabel,
    style: pencilStyle,
    summary:
      typeof parsed.summary === 'string'
        ? parsed.summary.slice(0, 320)
        : 'Hand-drawn anime pencil sequence ready.',
    frames: normalizedFrames,
    recommendedPrinciples: Array.isArray(parsed.recommendedPrinciples)
      ? parsed.recommendedPrinciples
          .filter(
            (item: { id?: unknown }) =>
              typeof item?.id === 'string' && Boolean(ALLOWED_PRINCIPLES[item.id])
          )
          .slice(0, 4)
          .map((item: { id: string; weight?: unknown }) => ({
            id: item.id,
            weight: clamp(Number(item.weight ?? 0.78), 0.2, 1),
          }))
      : undefined,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json(buildPublicHealth());
  });

  // --- Admin Authentication & Multi-Provider API Management ---
  app.get('/api/admin/status', (req, res) => {
    const envConfigured = Boolean(getEnvPasscode());
    const needsSetup = !envConfigured && !claimedPasscodeHash;
    const authenticated = Boolean(verifyAdminRequest(req));
    res.json({
      envConfigured,
      needsSetup,
      authenticated,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (getEnvPasscode() || claimedPasscodeHash) {
      res.status(409).json({
        error: 'Admin passcode is already configured. Please unlock with your passcode.',
      });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 4 and 128 characters.' });
      return;
    }
    claimedPasscodeHash = hashPasscodeScrypt(passcode);
    const session = issueAdminSession();
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      config: buildMaskedAdminConfig(),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many failed attempts. Try again in a few minutes.' });
      return;
    }
    const envConfigured = Boolean(getEnvPasscode());
    if (!envConfigured && !claimedPasscodeHash) {
      res.status(400).json({ error: 'No admin passcode configured yet. Complete first-run setup.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!verifyPasscodeConstantTime(passcode)) {
      recordFailedLogin(ip);
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    clearLoginFailures(ip);
    const session = issueAdminSession();
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      config: buildMaskedAdminConfig(),
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const digest = verifyAdminRequest(req);
    if (digest) activeSessions.delete(digest);
    res.json({ ok: true });
  });

  app.post('/api/admin/change-passcode', requireAdmin, (req, res) => {
    if (getEnvPasscode()) {
      res.status(400).json({
        error: 'Passcode is managed via ADMIN_PANEL_PASSCODE secret in Settings > Secrets.',
      });
      return;
    }
    const nextPasscode =
      typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    if (nextPasscode.length < 4 || nextPasscode.length > 128) {
      res.status(400).json({ error: 'New passcode must be between 4 and 128 characters.' });
      return;
    }
    claimedPasscodeHash = hashPasscodeScrypt(nextPasscode);
    res.json({ ok: true });
  });

  app.get('/api/admin/config', requireAdmin, (_req, res) => {
    res.json(buildMaskedAdminConfig());
  });

  app.put('/api/admin/config', requireAdmin, async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (
        typeof body.activeProvider === 'string' &&
        VALID_PROVIDERS.includes(body.activeProvider as ProviderId)
      ) {
        runtimeConfig.activeProvider = body.activeProvider as ProviderId;
      }

      if (body.providers && typeof body.providers === 'object') {
        for (const id of VALID_PROVIDERS) {
          const patch = (body.providers as Record<string, unknown>)[id];
          if (!patch || typeof patch !== 'object') continue;
          const p = patch as {
            apiKey?: unknown;
            clearKey?: unknown;
            model?: unknown;
            baseUrl?: unknown;
          };
          if (p.clearKey === true) {
            runtimeConfig.providers[id].apiKey = '';
          } else if (typeof p.apiKey === 'string' && p.apiKey.trim()) {
            runtimeConfig.providers[id].apiKey = p.apiKey.trim().slice(0, 512);
          }
          if (typeof p.model === 'string') {
            runtimeConfig.providers[id].model = p.model.trim().slice(0, 160);
          }
          if (id === 'custom' && typeof p.baseUrl === 'string') {
            const rawUrl = p.baseUrl.trim();
            if (!rawUrl) {
              runtimeConfig.providers.custom.baseUrl = '';
            } else {
              const safeUrl = await validateExternalHttpsUrl(rawUrl);
              if (!safeUrl) {
                res.status(400).json({
                  error:
                    'Custom API Base URL must be a valid public https:// URL (localhost and private IPs are blocked).',
                });
                return;
              }
              runtimeConfig.providers.custom.baseUrl = safeUrl;
            }
          }
        }
      }

      if (Array.isArray(body.presets)) {
        const sanitized: CustomModelPreset[] = [];
        for (const item of body.presets.slice(0, 24)) {
          if (!item || typeof item !== 'object') continue;
          const p = item as { id?: unknown; label?: unknown; provider?: unknown; model?: unknown };
          const provider = typeof p.provider === 'string' ? p.provider : '';
          const model = typeof p.model === 'string' ? p.model.trim().slice(0, 160) : '';
          const label = typeof p.label === 'string' ? p.label.trim().slice(0, 80) : model;
          if (!VALID_PROVIDERS.includes(provider as ProviderId) || !model) continue;
          sanitized.push({
            id:
              typeof p.id === 'string' && p.id.trim()
                ? p.id.trim().slice(0, 64)
                : `preset-${crypto.randomBytes(4).toString('hex')}`,
            label: label || model,
            provider: provider as ProviderId,
            model,
          });
        }
        runtimeConfig.presets = sanitized;
      }

      res.json({ ok: true, config: buildMaskedAdminConfig(), health: buildPublicHealth() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/test', requireAdmin, async (req, res) => {
    const provider = resolveRequestedProvider(req.body?.provider);
    const modelOverride =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim().slice(0, 160)
        : undefined;
    const started = Date.now();
    try {
      let modelUsed = modelOverride || getEffectiveProvider(provider).model;
      if (provider === 'gemini') {
        const result = await callGeminiStructured({
          modelOverride,
          systemInstruction: 'Reply with JSON only.',
          promptText: 'Return {"status":"ok"}',
          images: [],
          schema: {
            type: 'object',
            properties: { status: { type: 'string' } },
            required: ['status'],
          },
        });
        modelUsed = result.modelUsed;
      } else {
        const result = await callNonGeminiProvider({
          provider,
          modelOverride,
          systemInstruction: 'Reply with JSON only.',
          promptText: 'Return {"status":"ok"}',
          images: [],
          jsonSchemaHint: '{"status":"ok"}',
        });
        modelUsed = result.modelUsed;
      }
      res.json({
        ok: true,
        provider,
        model: modelUsed,
        latencyMs: Date.now() - started,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection test failed.';
      res.status(502).json({ ok: false, provider, error: msg });
    }
  });

  app.get('/api/version', (req, res) => {
    try {
      const channelParam = typeof req.query.channel === 'string' ? req.query.channel : 'stable';
      const channel =
        channelParam === 'beta' || channelParam === 'canary' ? channelParam : 'stable';
      const manifestRaw = safeReadRepoFile('release-manifest.json');
      const manifest = JSON.parse(manifestRaw);
      const selected = manifest.channels?.[channel] ?? manifest.channels?.stable;
      res.json({
        appName: manifest.appName,
        latestVersion: manifest.latestVersion,
        minimumSupportedVersion: manifest.minimumSupportedVersion,
        releaseDate: manifest.releaseDate,
        channel,
        selected,
        updateAvailable: selected?.version !== '1.2.0',
      });
    } catch {
      res.status(500).json({ error: 'Failed to load release manifest.' });
    }
  });

  app.get('/api/build-files', (_req, res) => {
    const candidates = [
      { id: 'apk-workflow', path: '.github/workflows/build-apk.yml', label: 'APK Workflow (GitHub)', language: 'yaml' },
      { id: 'capacitor', path: 'capacitor.config.json', label: 'Capacitor Config', language: 'json' },
      { id: 'gradle', path: 'android/app/build.gradle.kts', label: 'Android Gradle', language: 'kotlin' },
      { id: 'podfile', path: 'ios/Podfile', label: 'iOS Podfile', language: 'ruby' },
      { id: 'spm', path: 'ios/Package.swift', label: 'Swift Package', language: 'swift' },
      { id: 'workflow', path: '.github/workflows/release.yml', label: 'GitHub Actions', language: 'yaml' },
      { id: 'manifest', path: 'release-manifest.json', label: 'Rollout Manifest', language: 'json' },
      { id: 'env', path: '.env.example', label: '.env.example', language: 'bash' },
    ];
    const files: Array<{
      id: string;
      path: string;
      label: string;
      language: string;
      content: string;
    }> = [];
    for (const c of candidates) {
      try {
        files.push({ ...c, content: safeReadRepoFile(c.path) });
      } catch {
        // Skip optional files absent in this workspace
      }
    }
    res.json({ files });
  });

  app.post('/api/inbetween/generate', async (req, res) => {
    const provider = resolveRequestedProvider(req.body?.provider);
    const modelOverride =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim().slice(0, 160)
        : undefined;
    const eff = getEffectiveProvider(provider);
    const hasRequested =
      provider === 'custom'
        ? Boolean(eff.apiKey && eff.baseUrl && eff.model)
        : Boolean(eff.apiKey);
    const effectiveProvider: ProviderId = hasRequested
      ? provider
      : getEffectiveProvider('gemini').apiKey
        ? 'gemini'
        : provider;

    if (!getEffectiveProvider(effectiveProvider).apiKey) {
      res.status(503).json({
        error:
          'No AI API key is configured. Add API keys in the Admin Panel or Settings > Secrets, or switch to Local Offline Engine.',
      });
      return;
    }

    const first = parseDataUrl(req.body?.firstFrame);
    const last = parseDataUrl(req.body?.lastFrame);
    if (!first || !last) {
      res.status(400).json({
        error: 'Both First Frame and Last Frame must be valid PNG, JPEG, or WebP images (under 5 MB each).',
      });
      return;
    }

    const frameCount = Math.round(clamp(Number(req.body?.frameCount ?? 12), 2, 24));
    const fps = Math.round(clamp(Number(req.body?.fps ?? 12), 4, 30));
    const preserveShape = Boolean(req.body?.preserveShape ?? true);
    const autoAnalyzePrinciples = Boolean(req.body?.autoAnalyzePrinciples ?? false);
    const motionNotes =
      typeof req.body?.motionNotes === 'string'
        ? req.body.motionNotes.slice(0, 300).trim()
        : '';

    const rawPrinciples = Array.isArray(req.body?.principles) ? req.body.principles : [];
    const activePrinciples: Array<{ id: string; weight: number; description: string }> = [];
    for (const item of rawPrinciples) {
      if (item && typeof item.id === 'string' && ALLOWED_PRINCIPLES[item.id]) {
        activePrinciples.push({
          id: item.id,
          weight: clamp(Number(item.weight ?? 0.75), 0.1, 1.0),
          description: ALLOWED_PRINCIPLES[item.id],
        });
      }
    }

    const principlePromptBlock = autoAnalyzePrinciples
      ? `AUTO-ANALYZE MODE ENABLED: Inspect Image 1 and Image 2 closely and AUTOMATICALLY choose the BEST 3 to 4 Disney Principles from this allowed list: ${Object.keys(ALLOWED_PRINCIPLES).join(', ')}. Return them in "recommendedPrinciples" with tuned weights (0.4..1.0) and apply them to the frame schedule!`
      : activePrinciples.length > 0
        ? activePrinciples
            .map((p) => `- ${p.id} (strength ${Math.round(p.weight * 100)}%): ${p.description}`)
            .join('\n')
        : '- solid_drawing (strength 100%): Keep crisp proportions and balanced spacing.';

    const systemInstruction = `You are a master 2D animation supervisor and keyframe in-betweening planner.
Analyze the provided FIRST FRAME and LAST FRAME images carefully.
Compute an exact, shape-preserving kinematic and silhouette-morph interpolation schedule for ${frameCount} in-between frames running at ${fps} fps.
Rules:
1. Preserve exact subject silhouette, ink line consistency, colors, and proportions between the First and Last frames.
2. Output strictly ${frameCount} items in the "frames" array, ordered index 1 through ${frameCount}.
3. Keep scaleX * scaleY close to 1.0 whenever applying squash & stretch so total drawing volume stays conserved.
4. Keep "t" progressing smoothly from just above 0 toward just below 1 (anticipation may dip slightly negative around frame 1-2; overshoot may peak slightly above 1 near the final frames).
5. Arc offsets (arcOffsetX, arcOffsetY) are normalized fractions of canvas size (-0.25 to 0.25) where negative arcOffsetY lifts upward in screen space.
6. Return concise, practical animator exposure notes in each frame's "note" field.
7. Include "recommendedPrinciples" with the 3-4 best Disney principle IDs and weights (0.4..1.0) for this specific motion.`;

    const promptText = `Target in-between count: ${frameCount} frames (played between Keyframe A and Keyframe B at ${fps} fps).
Exact shape preservation lock: ${preserveShape ? 'ENABLED — prioritize rigid silhouette integrity and volume conservation.' : 'RELAXED — allow expressive deformation.'}
${motionNotes ? `Animator direction: ${motionNotes}\n` : ''}
Active Disney's 12 Principles of Animation parameters:
${principlePromptBlock}

Compare Image 1 (First Frame / Key A) and Image 2 (Last Frame / Key B). Return the complete JSON kinematic in-between plan so the on-device GPU warp renderer generates crisp, exact shape-preserving frames.`;

    const schema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        detectedMotion: { type: 'string' },
        arcControlPoint: {
          type: 'object',
          properties: { x: { type: 'number' }, y: { type: 'number' } },
          required: ['x', 'y'],
        },
        frames: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              index: { type: 'integer' },
              t: { type: 'number' },
              morphWeight: { type: 'number' },
              arcOffsetX: { type: 'number' },
              arcOffsetY: { type: 'number' },
              scaleX: { type: 'number' },
              scaleY: { type: 'number' },
              rotationDeg: { type: 'number' },
              skewX: { type: 'number' },
              smear: { type: 'number' },
              secondaryLag: { type: 'number' },
              note: { type: 'string' },
            },
            required: [
              'index',
              't',
              'morphWeight',
              'arcOffsetX',
              'arcOffsetY',
              'scaleX',
              'scaleY',
              'rotationDeg',
              'skewX',
              'smear',
              'secondaryLag',
              'note',
            ],
          },
        },
        principleBreakdown: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: { type: 'string' }, application: { type: 'string' } },
            required: ['id', 'application'],
          },
        },
        recommendedPrinciples: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: { type: 'string' }, weight: { type: 'number' } },
            required: ['id', 'weight'],
          },
        },
      },
      required: ['summary', 'detectedMotion', 'arcControlPoint', 'frames', 'principleBreakdown'],
    };

    try {
      let rawText: string;
      let engineLabel: string;
      if (effectiveProvider === 'gemini') {
        const result = await callGeminiStructured({
          modelOverride: provider === 'gemini' ? modelOverride : undefined,
          systemInstruction,
          promptText,
          images: [first, last],
          schema,
        });
        rawText = result.text;
        engineLabel = result.modelUsed;
      } else {
        const result = await callNonGeminiProvider({
          provider: effectiveProvider,
          modelOverride,
          systemInstruction,
          promptText,
          images: [first, last],
          jsonSchemaHint:
            '{"summary":string,"detectedMotion":string,"arcControlPoint":{"x":number,"y":number},"frames":[{"index":1,"t":number,"morphWeight":number,"arcOffsetX":number,"arcOffsetY":number,"scaleX":number,"scaleY":number,"rotationDeg":number,"skewX":number,"smear":number,"secondaryLag":number,"note":string}],"principleBreakdown":[{"id":string,"application":string}],"recommendedPrinciples":[{"id":string,"weight":number}]}',
        });
        rawText = result.text;
        engineLabel = `${result.providerUsed}:${result.modelUsed}`;
      }
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json(normalizeInBetweenResult(parsed, frameCount, engineLabel));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error';
      res.status(502).json({ error: `AI in-betweening failed: ${msg}` });
    }
  });

  app.post('/api/inbetween/anime-pencil', async (req, res) => {
    const provider = resolveRequestedProvider(req.body?.provider);
    const modelOverride =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim().slice(0, 160)
        : undefined;
    const eff = getEffectiveProvider(provider);
    const hasRequested =
      provider === 'custom'
        ? Boolean(eff.apiKey && eff.baseUrl && eff.model)
        : Boolean(eff.apiKey);
    const effectiveProvider: ProviderId = hasRequested
      ? provider
      : getEffectiveProvider('gemini').apiKey
        ? 'gemini'
        : provider;

    if (!getEffectiveProvider(effectiveProvider).apiKey) {
      res.status(503).json({
        error:
          'No AI API key is configured. Add API keys in the Admin Panel or Settings > Secrets, or switch to Local Offline mode.',
      });
      return;
    }

    const first = parseDataUrl(req.body?.firstFrame);
    const last = parseDataUrl(req.body?.lastFrame);
    const mode = req.body?.mode === 'create' ? 'create' : 'inbetween';
    if (mode === 'inbetween' && (!first || !last)) {
      res.status(400).json({
        error: 'Both Keyframe A and Keyframe B must be valid images to draw anime pencil in-betweens.',
      });
      return;
    }

    const frameCount = Math.round(clamp(Number(req.body?.frameCount ?? 5), 2, 10));
    const pencilStyle =
      req.body?.pencilStyle === 'douga' || req.body?.pencilStyle === 'rough-pencil'
        ? req.body.pencilStyle
        : 'genga';
    const motionNotes =
      typeof req.body?.motionNotes === 'string'
        ? req.body.motionNotes.slice(0, 350).trim()
        : '';
    const rawPrinciples = Array.isArray(req.body?.principles) ? req.body.principles : [];
    const activePrinciples = rawPrinciples
      .filter((p: { id?: unknown }) => p && typeof p.id === 'string' && ALLOWED_PRINCIPLES[p.id])
      .slice(0, 4)
      .map((p: { id: string; weight?: unknown }) => `- ${p.id}: ${ALLOWED_PRINCIPLES[p.id]}`)
      .join('\n');

    const systemInstruction = `You are a veteran Japanese anime key animator (genga/douga master).
Instead of melting or cross-fading pixels, you plan EVERY SINGLE frame to be RE-DRAWN by hand with a pencil on animation paper!
For every frame (index 1..${frameCount}), you output:
1. "pose": Exact 2D articulated anime skeleton joints normalized in [0..1, 0..1]:
   - headCenter [x, y], headRadius (0.07..0.14)
   - head: { yaw (-1 left profile .. 0 front .. +1 right profile), pitch (-1 down .. +1 up), tiltDeg (-35..35), eyeOpen (0 blink .. 1 open), lookX (-1..1), lookY (-1..1), mouthOpen (0..1), expression ("neutral"|"happy"|"determined"|"surprised"|"sad"), hairLagX (-0.07..0.07), hairLagY (-0.07..0.07) }
   - neck, chest, pelvis, leftShoulder, leftElbow, leftWrist, rightShoulder, rightElbow, rightWrist, leftHip, leftKnee, leftAnkle, rightHip, rightKnee, rightAnkle (all [x, y] pairs!)
   - leftHand / rightHand: { wristAngleDeg (-90..90 bending wrist!), fingerCurl (0 open .. 1 fist), spread (0..1), gesture ("open"|"fist"|"point"|"wave"|"pinch"|"bend_back") }
   - coatLagX / coatLagY (-0.06..0.06)
2. "strokes" (optional): Extra hand-drawn pencil lines (role: "construction"|"rough"|"clean"|"shade"|"motion") for props, animals, flowing ribbons, close-up bent hands, or speed smear arcs!

Animator Craft Rules:
- ARTICULATE PARTS REALISTICALLY: bend elbows, rotate wrists (wristAngleDeg), curl/splay fingers, turn heads smoothly across yaw with a subtle blink mid-turn, and trail hair/coat slightly behind motion (follow-through)!
- Keep head & limb proportions consistent across all frames (Solid Drawing!).
- Move limbs along smooth curved Arcs with Ease-In/Ease-Out spacing — never rigid straight lines!
- Return concise Bengali or English exposure notes per frame in "note".`;

    const promptText =
      mode === 'create'
        ? `Draw a brand-new ${frameCount}-frame hand-drawn anime pencil animation sequence (${pencilStyle} style).
Action direction: ${motionNotes || 'Expressive anime character waving with bent wrist and turning head'}
${activePrinciples ? `Active Disney Principles:\n${activePrinciples}` : ''}
Output strictly ${frameCount} frames (index 1..${frameCount}) from start pose through articulated breakdown to end pose.`
        : `Inspect Image 1 (Keyframe A) and Image 2 (Keyframe B) like an anime supervisor on a lightbox!
Draw ${frameCount} IN-BETWEEN pencil frames (${pencilStyle} style) that bridge Keyframe A -> Keyframe B naturally by articulating head yaw/tilt, shoulders, elbows, bending wrists/fingers, hair lag, and body weight!
If the images show a non-humanoid subject (animal, hand close-up, sword, object), keep pose optional and emit crisp hand-drawn "strokes" matching the subject in each frame's interpolated pose!
${motionNotes ? `Animator direction: ${motionNotes}\n` : ''}${activePrinciples ? `Active Disney Principles:\n${activePrinciples}\n` : ''}
Output strictly ${frameCount} in-between frames (index 1..${frameCount}) progressing between A and B (do not copy A or B unchanged).`;

    const images: ImagePart[] = [];
    if (first) images.push(first);
    if (last) images.push(last);

    const jointSchema = { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 };
    const handSchema = {
      type: 'object',
      properties: {
        wristAngleDeg: { type: 'number' },
        fingerCurl: { type: 'number' },
        spread: { type: 'number' },
        gesture: { type: 'string' },
      },
      required: ['wristAngleDeg', 'fingerCurl', 'spread', 'gesture'],
    };
    const schema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        recommendedPrinciples: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: { type: 'string' }, weight: { type: 'number' } },
            required: ['id', 'weight'],
          },
        },
        frames: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              index: { type: 'integer' },
              t: { type: 'number' },
              note: { type: 'string' },
              pose: {
                type: 'object',
                properties: {
                  headCenter: jointSchema,
                  headRadius: { type: 'number' },
                  head: {
                    type: 'object',
                    properties: {
                      yaw: { type: 'number' },
                      pitch: { type: 'number' },
                      tiltDeg: { type: 'number' },
                      eyeOpen: { type: 'number' },
                      lookX: { type: 'number' },
                      lookY: { type: 'number' },
                      mouthOpen: { type: 'number' },
                      expression: { type: 'string' },
                      hairLagX: { type: 'number' },
                      hairLagY: { type: 'number' },
                    },
                    required: [
                      'yaw',
                      'pitch',
                      'tiltDeg',
                      'eyeOpen',
                      'lookX',
                      'lookY',
                      'mouthOpen',
                      'expression',
                      'hairLagX',
                      'hairLagY',
                    ],
                  },
                  neck: jointSchema,
                  chest: jointSchema,
                  pelvis: jointSchema,
                  leftShoulder: jointSchema,
                  leftElbow: jointSchema,
                  leftWrist: jointSchema,
                  leftHand: handSchema,
                  rightShoulder: jointSchema,
                  rightElbow: jointSchema,
                  rightWrist: jointSchema,
                  rightHand: handSchema,
                  leftHip: jointSchema,
                  leftKnee: jointSchema,
                  leftAnkle: jointSchema,
                  rightHip: jointSchema,
                  rightKnee: jointSchema,
                  rightAnkle: jointSchema,
                  coatLagX: { type: 'number' },
                  coatLagY: { type: 'number' },
                },
                required: [
                  'headCenter',
                  'headRadius',
                  'head',
                  'neck',
                  'chest',
                  'pelvis',
                  'leftShoulder',
                  'leftElbow',
                  'leftWrist',
                  'leftHand',
                  'rightShoulder',
                  'rightElbow',
                  'rightWrist',
                  'rightHand',
                  'leftHip',
                  'leftKnee',
                  'leftAnkle',
                  'rightHip',
                  'rightKnee',
                  'rightAnkle',
                ],
              },
              strokes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    points: { type: 'array', items: jointSchema },
                    role: { type: 'string' },
                    width: { type: 'number' },
                    closed: { type: 'boolean' },
                  },
                  required: ['points', 'role'],
                },
              },
            },
            required: ['index', 't', 'note'],
          },
        },
      },
      required: ['summary', 'frames'],
    };

    try {
      let rawText: string;
      let engineLabel: string;
      if (effectiveProvider === 'gemini') {
        const result = await callGeminiStructured({
          modelOverride: provider === 'gemini' ? modelOverride : undefined,
          systemInstruction,
          promptText,
          images,
          schema,
        });
        rawText = result.text;
        engineLabel = result.modelUsed;
      } else {
        const result = await callNonGeminiProvider({
          provider: effectiveProvider,
          modelOverride,
          systemInstruction,
          promptText,
          images,
          jsonSchemaHint:
            '{"summary":string,"recommendedPrinciples":[{"id":string,"weight":number}],"frames":[{"index":1,"t":number,"note":string,"pose":{"headCenter":[x,y],"headRadius":0.11,"head":{"yaw":0,"pitch":0,"tiltDeg":0,"eyeOpen":1,"lookX":0,"lookY":0,"mouthOpen":0.1,"expression":"neutral","hairLagX":0,"hairLagY":0},"neck":[x,y],"chest":[x,y],"pelvis":[x,y],"leftShoulder":[x,y],"leftElbow":[x,y],"leftWrist":[x,y],"leftHand":{"wristAngleDeg":0,"fingerCurl":0.2,"spread":0.4,"gesture":"open"},"rightShoulder":[x,y],"rightElbow":[x,y],"rightWrist":[x,y],"rightHand":{"wristAngleDeg":0,"fingerCurl":0.2,"spread":0.4,"gesture":"open"},"leftHip":[x,y],"leftKnee":[x,y],"leftAnkle":[x,y],"rightHip":[x,y],"rightKnee":[x,y],"rightAnkle":[x,y]},"strokes":[{"points":[[x,y]],"role":"clean","width":2.4,"closed":false}]}]}',
        });
        rawText = result.text;
        engineLabel = `${result.providerUsed}:${result.modelUsed}`;
      }
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json(sanitizeAnimePencilResult(parsed, frameCount, pencilStyle, engineLabel));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error';
      res.status(502).json({ error: `Anime pencil planning failed: ${msg}` });
    }
  });

  app.post('/api/assistant/direct', async (req, res) => {
    const provider = resolveRequestedProvider(req.body?.provider);
    const modelOverride =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim().slice(0, 160)
        : undefined;
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 800) : '';
    if (!prompt) {
      res.status(400).json({ error: 'Please provide an instruction for the assistant.' });
      return;
    }

    const autoPrinciples = Boolean(req.body?.autoPrinciples ?? true);
    const drawStyle =
      req.body?.drawStyle === 'clean-ink' || req.body?.drawStyle === 'sketch'
        ? req.body.drawStyle
        : 'cel-shaded';
    const rawPrinciples = Array.isArray(req.body?.principles) ? req.body.principles : [];
    const activePrincipleLines = rawPrinciples
      .filter((p: { id?: unknown }) => p && typeof p.id === 'string' && ALLOWED_PRINCIPLES[p.id])
      .slice(0, 4)
      .map((p: { id: string; weight?: unknown }) => `- ${p.id}: ${ALLOWED_PRINCIPLES[p.id]}`)
      .join('\n');

    const state = req.body?.state && typeof req.body.state === 'object' ? req.body.state : {};
    const image = parseDataUrl(req.body?.currentFrame);

    const systemInstruction = `You are KomaFlow AI Director — an expert 2D animator and vector illustrator built inside the studio canvas.
The user can talk to you in Bengali (বাংলা), Banglish, or English. Always reply concisely in the SAME language the user used.
Your job is to:
A) ${autoPrinciples ? `AUTOMATICALLY ANALYZE the user's direction and select the BEST 3–4 Disney Principles from: ${Object.keys(ALLOWED_PRINCIPLES).join(', ')}. Return them in "recommendedPrinciples" with weights (0.4..1.0) and a brief explanation in "principleReason"!` : `Follow the user's active Disney Principles below.`}
B) TRANSLATE every user direction into clean, rich, well-composed JSON actions on a DEDICATED AI layer (never overwriting existing user layers)!
C) Produce HIGH-QUALITY, polished artwork — NEVER ugly primitive single dots!
${!autoPrinciples && activePrincipleLines ? `\nActive Disney Principles:\n${activePrincipleLines}\n` : ''}
Preferred art style: ${drawStyle}.

Available action types:
1. High-Quality Drawing & Vector Illustration:
   - "draw_shape": { shape: "circle"|"rect"|"triangle"|"star"|"line"|"heart"|"arrow"|"cloud"|"ground"|"sun"|"tree"|"house"|"cat"|"dog"|"bird"|"car"|"character", x (0.08..0.92), y (0.08..0.92), size (0.14..0.52), color (hex), fill (true|false) }
   - "draw_vector": { paths: Array<{ points: Array<[x,y]> (normalized 0..1, 3–12 smooth curve points), fill?: hex, stroke?: hex, width?: number (2..8), closed?: boolean, smooth?: boolean }> }
   - "draw_anime_sequence": { animeMotion: "wave_turn"|"head_turn"|"wrist_bend"|"punch"|"jump"|"walk"|"dance", count (4..10), pencilStyle: "genga"|"douga"|"rough-pencil" }
   - "draw_text": { text, bubbleStyle: "none"|"speech"|"thought"|"burst"|"banner", x (0.1..0.9), y (0.1..0.9), color (hex), size (24..120 px) }
2. Frame-by-frame blocking & timing:
   - "block_poses": { steps: Array<{ frameIndex (1-based), note, duration (1..6), dx (-0.45..0.45), dy (-0.45..0.45), scale (0.6..1.5), flipX?, clear? }> }
   - "add_frames": { count (1..12) }
   - "duplicate_frame": { count (1..6) }
   - "delete_frame": { frameIndex? }
   - "goto_frame": { frameIndex (1-based) }
   - "set_frame_duration": { frameIndex?, duration (1..12) }
   - "set_fps": { fps (4..30) }
   - "play_animation": { playing: true|false }
   - "toggle_onion_skin": { enabled: true|false }
   - "toggle_motion_arc": { enabled: true|false }
   - "generate_inbetweens": { count (2..16), notes? }
3. Studio controls:
   - "set_brush": { brushKind, color?, size?, opacity?, stabilizer? }
   - "set_paper_color": { color (hex) }
   - "transform_layer": { dx, dy }
   - "add_layer", "clear_layer", "flip_layer_x", "flip_layer_y", "invert_layer"
   - "set_color_grade": { gradePreset: "warm"|"cool"|"noir"|"cinematic"|"vivid"|"reset" }
   - "open_mode": { mode: "studio"|"gallery"|"inbetween"|"principles"|"grade"|"engine"|"build"|"admin" }
   - "export_modal": { enabled: true }

Rules:
- NEVER refuse a creative command or reply with only text! For ANY subject or action the user types or speaks (even unusual ones), invent clean multi-layered "draw_vector" paths + 6–8 frame "block_poses" animation (or "draw_anime_sequence" with custom articulated keyframes) so the canvas animates immediately.
- For scenes, compose multiple layered elements harmoniously (e.g., ground at y=0.82, sun at x=0.82 y=0.18, cloud at x=0.25 y=0.22, tree/house/character balanced with staging!).
- Never include markdown or code fences; return strict valid JSON matching the schema.`;

    const contextText = `Current Studio State:
- Frames total: ${Number(state.frameCount) || 2}
- Active frame: ${(Number(state.activeFrameIndex) || 0) + 1}
- FPS: ${Number(state.fps) || 12}
- Canvas: ${Number(state.canvasWidth) || 960}x${Number(state.canvasHeight) || 640}
- Brush: ${state.brushKind || 'pen'}, color ${state.brushColor || '#000000'}, size ${Number(state.brushSize) || 14}
- Layers: ${Number(state.layersCount) || 2}
- Playing: ${Boolean(state.isPlaying)}
- Onion Skin: ${Boolean(state.showOnionSkin)}

User Direction:
${prompt}`;

    const formatDirectorResponse = (parsed: Record<string, unknown>, note?: string) => {
      const actions = Array.isArray(parsed.actions) ? parsed.actions.slice(0, 20) : [];
      const baseReply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim().slice(0, 400)
          : 'Done.';
      return {
        reply: note ? `${baseReply}\n${note}` : baseReply,
        actions,
        recommendedPrinciples: Array.isArray(parsed.recommendedPrinciples)
          ? parsed.recommendedPrinciples
              .filter(
                (item: { id?: unknown }) =>
                  typeof item?.id === 'string' && Boolean(ALLOWED_PRINCIPLES[item.id])
              )
              .slice(0, 4)
              .map((item: { id: string; weight?: unknown }) => ({
                id: item.id,
                weight: clamp(Number(item.weight ?? 0.78), 0.2, 1),
              }))
          : undefined,
        principleReason:
          typeof parsed.principleReason === 'string'
            ? parsed.principleReason.slice(0, 260)
            : undefined,
      };
    };

    const images: ImagePart[] = image ? [image] : [];

    // Try requested non-Gemini provider first if configured
    let fallbackNote: string | undefined;
    if (provider !== 'gemini') {
      const eff = getEffectiveProvider(provider);
      const isReady =
        provider === 'custom'
          ? Boolean(eff.apiKey && eff.baseUrl && eff.model)
          : Boolean(eff.apiKey);
      if (isReady) {
        try {
          const result = await callNonGeminiProvider({
            provider,
            modelOverride,
            systemInstruction,
            promptText: contextText,
            images,
            jsonSchemaHint:
              '{ "reply": string, "principleReason"?: string, "recommendedPrinciples"?: Array<{ "id": string, "weight": number }>, "actions": Array<{ "type": string, ... }> }',
          });
          const parsed = JSON.parse(result.text) as Record<string, unknown>;
          res.json(formatDirectorResponse(parsed));
          return;
        } catch {
          fallbackNote = `(${provider.toUpperCase()} API ব্যর্থ হওয়ায় অটোমেটিক Gemini দিয়ে করা হয়েছে)`;
        }
      } else {
        fallbackNote = `(${provider.toUpperCase()} API কী সেট না থাকায় অটোমেটিক Gemini দিয়ে করা হয়েছে)`;
      }
    }

    if (!getEffectiveProvider('gemini').apiKey) {
      res.status(503).json({
        error:
          'No AI API key is configured. Add keys in Admin Panel or Settings > Secrets, or switch to Offline mode.',
      });
      return;
    }

    const schema = {
      type: 'object',
      properties: {
        reply: { type: 'string' },
        principleReason: { type: 'string' },
        recommendedPrinciples: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: { type: 'string' }, weight: { type: 'number' } },
            required: ['id', 'weight'],
          },
        },
        actions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              count: { type: 'integer' },
              frameIndex: { type: 'integer' },
              duration: { type: 'integer' },
              fps: { type: 'integer' },
              playing: { type: 'boolean' },
              enabled: { type: 'boolean' },
              notes: { type: 'string' },
              brushKind: { type: 'string' },
              color: { type: 'string' },
              size: { type: 'number' },
              opacity: { type: 'number' },
              stabilizer: { type: 'number' },
              shape: { type: 'string' },
              paths: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    points: {
                      type: 'array',
                      items: { type: 'array', items: { type: 'number' } },
                    },
                    fill: { type: 'string' },
                    stroke: { type: 'string' },
                    width: { type: 'number' },
                    closed: { type: 'boolean' },
                    smooth: { type: 'boolean' },
                  },
                  required: ['points'],
                },
              },
              x: { type: 'number' },
              y: { type: 'number' },
              fill: { type: 'boolean' },
              text: { type: 'string' },
              bubbleStyle: { type: 'string' },
              dx: { type: 'number' },
              dy: { type: 'number' },
              mode: { type: 'string' },
              gradePreset: { type: 'string' },
              animeMotion: { type: 'string' },
              pencilStyle: { type: 'string' },
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    frameIndex: { type: 'integer' },
                    note: { type: 'string' },
                    duration: { type: 'integer' },
                    dx: { type: 'number' },
                    dy: { type: 'number' },
                    scale: { type: 'number' },
                    flipX: { type: 'boolean' },
                    clear: { type: 'boolean' },
                  },
                  required: ['frameIndex', 'note'],
                },
              },
            },
            required: ['type'],
          },
        },
      },
      required: ['reply', 'actions'],
    };

    try {
      const result = await callGeminiStructured({
        modelOverride: provider === 'gemini' ? modelOverride : undefined,
        systemInstruction,
        promptText: contextText,
        images,
        schema,
      });
      const parsed = JSON.parse(result.text) as Record<string, unknown>;
      res.json(formatDirectorResponse(parsed, fallbackNote));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error';
      res.status(502).json({ error: `Assistant failed: ${msg}` });
    }
  });

  app.post('/api/agents/frame-studio', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 600) : '';
    if (!prompt) {
      res.status(400).json({ error: 'Animation prompt is required.' });
      return;
    }

    const frameCount = clamp(Math.round(Number(body.frameCount ?? 9)), 7, 12);
    const pencilStyle =
      body.pencilStyle === 'douga' || body.pencilStyle === 'rough-pencil'
        ? body.pencilStyle
        : 'genga';
    const canvasNote = typeof body.canvasNote === 'string' ? body.canvasNote.slice(0, 300) : '';
    const provider: ProviderId =
      body.provider === 'claude' ||
      body.provider === 'openai' ||
      body.provider === 'custom' ||
      body.provider === 'gemini'
        ? body.provider
        : runtimeConfig.activeProvider || 'gemini';
    const modelOverride =
      typeof body.model === 'string' && body.model.trim() ? body.model.trim().slice(0, 140) : undefined;

    const image =
      typeof body.canvasDataUrl === 'string' ? parseDataUrl(body.canvasDataUrl) : null;
    const images: ImagePart[] = image ? [image] : [];

    const systemInstruction = `You are the Lead Animation Supervisor running a 12-agent hand-drawn 2D anime studio ("KomaFlow Studio").
Instead of sliding one static frame around, you MUST design 3 genuinely DIFFERENT articulated Genga Keyframes (keyA = start/anticipation, keyB = extreme/peak action, keyC = follow-through/settle) so intermediate agents can draw every single in-between frame freshly between neighbors!

Rules:
- Reply with STRICT JSON ONLY matching the schema below.
- Write sceneSummary, characterNote, notes, and agentNotes in natural Bengali (matching user language) with concise clarity.
- Normalized canvas coordinates are [x, y] in 0..1 (head ~ y:0.20..0.32, chest ~ y:0.38..0.48, pelvis ~ y:0.52..0.60, ankles ~ y:0.78..0.88).
- Make keyA, keyB, keyC DRASTICALLY DIFFERENT dynamic poses (distinct head yaw/pitch/tilt/eyeOpen/expression/hairLag, elbows/wrists/hands bending naturally, hips/knees/ankles shifting weight, coatLag).
- Draw custom scene props & action FX using extraStrokes per keyframe (different positions/curves in keyA, keyB, keyC!) and layoutStrokes for ground/environment so ANY prompt (sword slash, magic spell, flying, cat, dancing, punching, running, umbrella in rain, fire, rocket, soccer kick) looks genuinely hand-drawn frame-by-frame.
- Stroke roles: "construction" | "rough" | "clean" | "shade" | "motion".

JSON Schema:
{
  "sceneSummary": string,
  "characterNote": string,
  "layoutStrokes": Array<{ "points": Array<[number, number]>, "role": "construction"|"rough"|"clean"|"shade"|"motion", "width"?: number, "closed"?: boolean, "color"?: string }>,
  "agentNotes": {
    "director": string, "model": string, "layout": string,
    "keyA": string, "keyB": string, "keyC": string,
    "ib1": string, "ib2": string, "ib3": string, "ib4": string,
    "cleanup": string, "qa": string
  },
  "keyframes": [
    {
      "role": "keyA" | "keyB" | "keyC",
      "note": string,
      "smearIntensity": number,
      "extraStrokes": Array<{ "points": Array<[number, number]>, "role": "construction"|"rough"|"clean"|"shade"|"motion", "width"?: number, "closed"?: boolean, "color"?: string }>,
      "pose": {
        "headCenter": [number, number],
        "headRadius": number,
        "head": { "yaw": number, "pitch": number, "tiltDeg": number, "eyeOpen": number, "lookX": number, "lookY": number, "mouthOpen": number, "expression": "neutral"|"happy"|"determined"|"surprised"|"sad", "hairLagX": number, "hairLagY": number },
        "neck": [number, number],
        "chest": [number, number],
        "pelvis": [number, number],
        "leftShoulder": [number, number], "leftElbow": [number, number], "leftWrist": [number, number],
        "leftHand": { "wristAngleDeg": number, "fingerCurl": number, "spread": number, "gesture": "open"|"fist"|"point"|"wave"|"pinch"|"bend_back" },
        "rightShoulder": [number, number], "rightElbow": [number, number], "rightWrist": [number, number],
        "rightHand": { "wristAngleDeg": number, "fingerCurl": number, "spread": number, "gesture": "open"|"fist"|"point"|"wave"|"pinch"|"bend_back" },
        "leftHip": [number, number], "leftKnee": [number, number], "leftAnkle": [number, number],
        "rightHip": [number, number], "rightKnee": [number, number], "rightAnkle": [number, number],
        "coatLagX": number, "coatLagY": number
      }
    }
  ]
}`;

    const promptText = `User animation command: ${prompt}
Target frames: ${frameCount}
Pencil style: ${pencilStyle}
Existing canvas inspection: ${canvasNote || 'Blank or unknown canvas.'}
Produce 3 rich, distinct keyframes (keyA, keyB, keyC) plus custom layoutStrokes and per-keyframe extraStrokes so every single frame in the ${frameCount}-frame sequence feels hand-drawn.`;

    try {
      if (provider !== 'gemini') {
        const eff = getEffectiveProvider(provider);
        const isReady =
          provider === 'custom'
            ? Boolean(eff.apiKey && eff.baseUrl && eff.model)
            : Boolean(eff.apiKey);
        if (isReady) {
          try {
            const result = await callNonGeminiProvider({
              provider,
              modelOverride,
              systemInstruction,
              promptText,
              images,
              jsonSchemaHint: 'Strict JSON matching the 12-agent animation schema.',
            });
            const parsed = JSON.parse(result.text) as Record<string, unknown>;
            res.json({ ...parsed, engine: `${provider}:${eff.model}` });
            return;
          } catch {
            // Fall through to Gemini if configured
          }
        }
      }

      if (!getEffectiveProvider('gemini').apiKey) {
        res.status(503).json({
          error: 'No server AI API key configured. Using local 12-agent engine instead.',
        });
        return;
      }

      const result = await callGeminiStructured({
        modelOverride: provider === 'gemini' ? modelOverride : undefined,
        systemInstruction,
        promptText,
        images,
      });
      const parsed = JSON.parse(result.text) as Record<string, unknown>;
      res.json({ ...parsed, engine: `gemini:${result.modelUsed}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error';
      res.status(502).json({ error: `Multi-agent planner failed: ${msg}` });
    }
  });

  // Server-side Gemini proxy so all Gemini calls use process.env.GEMINI_API_KEY
  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const body = req.body as {
        modelOverride?: unknown;
        systemInstruction?: unknown;
        promptText?: unknown;
        imageDataUrls?: unknown;
        schema?: unknown;
      };
      const promptText =
        typeof body?.promptText === 'string' ? body.promptText.trim().slice(0, 40_000) : '';
      const systemInstruction =
        typeof body?.systemInstruction === 'string'
          ? body.systemInstruction.trim().slice(0, 20_000)
          : 'Reply with strict valid JSON only.';
      if (!promptText) {
        res.status(400).json({ error: 'promptText is required.' });
        return;
      }
      const modelOverride =
        typeof body?.modelOverride === 'string' && body.modelOverride.trim()
          ? body.modelOverride.trim().slice(0, 120)
          : undefined;
      const rawImages = Array.isArray(body?.imageDataUrls) ? body.imageDataUrls.slice(0, 6) : [];
      const images = rawImages
        .map((url) => parseDataUrl(url))
        .filter((x): x is ImagePart => Boolean(x));
      const schema =
        body?.schema && typeof body.schema === 'object' && !Array.isArray(body.schema)
          ? (body.schema as Record<string, unknown>)
          : undefined;

      const result = await callGeminiStructured({
        modelOverride,
        systemInstruction,
        promptText,
        images,
        schema,
      });
      res.json({ text: result.text, provider: 'gemini', model: result.modelUsed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      const status = msg.includes('GEMINI_API_KEY is not configured') ? 503 : 502;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/gemini/test', async (req, res) => {
    const start = Date.now();
    try {
      const body = req.body as { modelOverride?: unknown };
      const modelOverride =
        typeof body?.modelOverride === 'string' && body.modelOverride.trim()
          ? body.modelOverride.trim().slice(0, 120)
          : undefined;
      const result = await callGeminiStructured({
        modelOverride,
        systemInstruction: 'Reply with JSON only.',
        promptText: 'Return {"status":"ok"}',
        images: [],
      });
      res.json({ ok: true, latencyMs: Date.now() - start, model: result.modelUsed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini connection test failed.';
      const status = msg.includes('GEMINI_API_KEY is not configured') ? 503 : 502;
      res.status(status).json({ error: msg });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KomaFlow Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
