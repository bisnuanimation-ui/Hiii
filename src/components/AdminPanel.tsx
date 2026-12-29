import React, { useEffect, useState } from 'react';
import { CustomModelPreset, OnlineProvider, StudioHealthInfo } from '../types/studio';
import {
  ApiRoutingMode,
  clearDirectVault,
  DEFAULT_DIRECT_CONFIG,
  DirectVaultConfig,
  hasDirectVault,
  maskLocalKey,
  saveDirectVault,
  testDirectProvider,
  unlockDirectVault,
} from '../lib/directApiVault';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Unlock,
  XCircle,
  Zap,
} from 'lucide-react';

interface MaskedProviderConfig {
  configured: boolean;
  maskedKey: string;
  source: 'admin' | 'env' | 'none';
  model: string;
  baseUrl: string;
}

interface AdminConfigPayload {
  activeProvider: OnlineProvider;
  envPasscodeActive: boolean;
  providers: Record<OnlineProvider, MaskedProviderConfig>;
  presets: CustomModelPreset[];
}

interface AdminPanelProps {
  routingMode: ApiRoutingMode;
  onChangeRoutingMode: (mode: ApiRoutingMode) => void;
  token: string | null;
  onChangeToken: (next: string | null) => void;
  directConfig: DirectVaultConfig | null;
  directPasscode: string | null;
  onDirectUnlocked: (config: DirectVaultConfig, passcode: string) => void;
  onDirectLocked: () => void;
  onHealthUpdated: (health: StudioHealthInfo) => void;
  onSelectActiveProvider: (provider: OnlineProvider) => void;
  embedded?: boolean;
}

const PROVIDER_META: Array<{
  id: OnlineProvider;
  title: string;
  subtitle: string;
  keyPlaceholder: string;
  suggestedModels: string[];
}> = [
  {
    id: 'gemini',
    title: 'Google Gemini',
    subtitle: 'মাল্টিমোডাল ছবি দেখা, ইন-বিটুইন ও অ্যানিমে পেন্সিল প্ল্যানিং',
    keyPlaceholder: 'AIza...',
    suggestedModels: ['gemini-2.5-flash', 'gemini-helium', 'gemini-2.5-pro'],
  },
  {
    id: 'claude',
    title: 'Anthropic Claude',
    subtitle: 'Claude API — স্মার্ট বাংলা ডিরেকশন, ভিশন ও ফ্রেম-বাই-ফ্রেম ব্লকিং',
    keyPlaceholder: 'sk-ant-...',
    suggestedModels: [
      'claude-sonnet-4-20250514',
      'claude-3-7-sonnet-latest',
      'claude-3-5-haiku-latest',
    ],
  },
  {
    id: 'openai',
    title: 'OpenAI / ChatGPT',
    subtitle: 'GPT মডেল দিয়ে JSON অ্যাকশন ও ভেক্টর ড্রয়িং ডিরেকশন',
    keyPlaceholder: 'sk-...',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'o4-mini'],
  },
  {
    id: 'custom',
    title: 'Plot / OpenRouter / Custom API',
    subtitle: 'যেকোনো OpenAI-compatible এন্ডপয়েন্ট ও সব মডেল (DeepSeek, Groq, Plot, OpenRouter)',
    keyPlaceholder: 'sk-or-... / API key',
    suggestedModels: [
      'anthropic/claude-3.7-sonnet',
      'openai/gpt-4o-mini',
      'deepseek/deepseek-chat',
      'meta-llama/llama-3.3-70b-instruct',
    ],
  },
];

const CUSTOM_BASE_PRESETS = [
  { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1' },
  { label: 'DeepSeek', url: 'https://api.deepseek.com/v1' },
  { label: 'Groq', url: 'https://api.groq.com/openai/v1' },
  { label: 'Together', url: 'https://api.together.xyz/v1' },
];

export function AdminPanel({
  routingMode,
  onChangeRoutingMode,
  token,
  onChangeToken,
  directConfig,
  directPasscode,
  onDirectUnlocked,
  onDirectLocked,
  onHealthUpdated,
  onSelectActiveProvider,
  embedded = false,
}: AdminPanelProps) {
  const isDirectPane = routingMode === 'direct';
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [serverNeedsSetup, setServerNeedsSetup] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [vaultExists, setVaultExists] = useState<boolean>(() => hasDirectVault());

  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [serverConfig, setServerConfig] = useState<AdminConfigPayload | null>(null);
  const [draftActiveProvider, setDraftActiveProvider] = useState<OnlineProvider>('gemini');
  const [draftKeys, setDraftKeys] = useState<Record<OnlineProvider, string>>({
    gemini: '',
    claude: '',
    openai: '',
    custom: '',
  });
  const [draftModels, setDraftModels] = useState<Record<OnlineProvider, string>>({
    gemini: 'gemini-2.5-flash',
    claude: 'claude-sonnet-4-20250514',
    openai: 'gpt-4o-mini',
    custom: '',
  });
  const [draftCustomBaseUrl, setDraftCustomBaseUrl] = useState('');
  const [draftPresets, setDraftPresets] = useState<CustomModelPreset[]>([]);
  const [showKey, setShowKey] = useState<Record<OnlineProvider, boolean>>({
    gemini: false,
    claude: false,
    openai: false,
    custom: false,
  });

  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetProvider, setNewPresetProvider] = useState<OnlineProvider>('custom');
  const [newPresetModel, setNewPresetModel] = useState('');

  const [newAdminPass, setNewAdminPass] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [testState, setTestState] = useState<
    Record<OnlineProvider, { busy: boolean; ok?: boolean; text?: string }>
  >({
    gemini: { busy: false },
    claude: { busy: false },
    openai: { busy: false },
    custom: { busy: false },
  });

  const hydrateFromServer = (cfg: AdminConfigPayload) => {
    setServerConfig(cfg);
    setDraftActiveProvider(cfg.activeProvider);
    setDraftModels({
      gemini: cfg.providers.gemini.model,
      claude: cfg.providers.claude.model,
      openai: cfg.providers.openai.model,
      custom: cfg.providers.custom.model,
    });
    setDraftCustomBaseUrl(cfg.providers.custom.baseUrl || '');
    setDraftPresets(cfg.presets || []);
    setDraftKeys({ gemini: '', claude: '', openai: '', custom: '' });
  };

  const hydrateFromDirect = (cfg: DirectVaultConfig) => {
    setDraftActiveProvider(cfg.activeProvider);
    setDraftModels({
      gemini: cfg.providers.gemini.model,
      claude: cfg.providers.claude.model,
      openai: cfg.providers.openai.model,
      custom: cfg.providers.custom.model,
    });
    setDraftCustomBaseUrl(cfg.providers.custom.baseUrl || '');
    setDraftPresets(cfg.presets || []);
    setDraftKeys({ gemini: '', claude: '', openai: '', custom: '' });
  };

  useEffect(() => {
    setVaultExists(hasDirectVault());
    setAuthError(null);
    setSaveMsg(null);
    setPasscodeInput('');
    setConfirmPasscodeInput('');
    if (isDirectPane && directConfig) {
      hydrateFromDirect(directConfig);
      setCheckingStatus(false);
      return;
    }
    if (isDirectPane) {
      setCheckingStatus(false);
      return;
    }
    let active = true;
    const loadServerStatus = async () => {
      setCheckingStatus(true);
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch('/api/admin/status', { headers });
        const data = (await res.json()) as {
          envConfigured?: boolean;
          needsSetup?: boolean;
          authenticated?: boolean;
        };
        if (!active) return;
        setEnvConfigured(Boolean(data.envConfigured));
        setServerNeedsSetup(Boolean(data.needsSetup));
        if (token && data.authenticated) {
          const cfgRes = await fetch('/api/admin/config', { headers });
          if (cfgRes.ok) {
            const cfg = (await cfgRes.json()) as AdminConfigPayload;
            if (active) hydrateFromServer(cfg);
          } else {
            onChangeToken(null);
          }
        } else if (token && !data.authenticated) {
          onChangeToken(null);
        }
      } catch {
        if (active) setAuthError('সার্ভার পাওয়া যাচ্ছে না — চাইলে Direct মোড ব্যবহার করুন।');
      } finally {
        if (active) setCheckingStatus(false);
      }
    };
    void loadServerStatus();
    return () => {
      active = false;
    };
  }, [isDirectPane, token, directConfig, onChangeToken]);

  const isUnlocked = isDirectPane
    ? Boolean(directConfig && directPasscode)
    : Boolean(token && serverConfig);
  const needsSetup = isDirectPane ? !vaultExists : serverNeedsSetup;

  const handleModeSwitch = (nextMode: ApiRoutingMode) => {
    setAuthError(null);
    setSaveMsg(null);
    onChangeRoutingMode(nextMode);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = passcodeInput.trim();
    if (!trimmed) {
      setAuthError('অ্যাডমিন পাসওয়ার্ড লিখুন।');
      return;
    }
    if (needsSetup) {
      if (trimmed.length < 4) {
        setAuthError('পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
        return;
      }
      if (confirmPasscodeInput && trimmed !== confirmPasscodeInput.trim()) {
        setAuthError('দুটি পাসওয়ার্ড মেলেনি।');
        return;
      }
    }

    setAuthBusy(true);
    try {
      if (isDirectPane) {
        if (!vaultExists) {
          await saveDirectVault(trimmed, DEFAULT_DIRECT_CONFIG);
          setVaultExists(true);
          setPasscodeInput('');
          setConfirmPasscodeInput('');
          hydrateFromDirect(DEFAULT_DIRECT_CONFIG);
          onDirectUnlocked(DEFAULT_DIRECT_CONFIG, trimmed);
        } else {
          const unlocked = await unlockDirectVault(trimmed);
          setPasscodeInput('');
          hydrateFromDirect(unlocked);
          onDirectUnlocked(unlocked, trimmed);
        }
        return;
      }

      const url = serverNeedsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = (await res.json()) as {
        token?: string;
        config?: AdminConfigPayload;
        error?: string;
      };
      if (!res.ok || !data.token || !data.config) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setServerNeedsSetup(false);
      hydrateFromServer(data.config);
      onChangeToken(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLock = async () => {
    if (isDirectPane) {
      onDirectLocked();
      return;
    }
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network error
      }
    }
    setServerConfig(null);
    onChangeToken(null);
  };

  const handleResetDirectVault = () => {
    clearDirectVault();
    setVaultExists(false);
    onDirectLocked();
    setSaveMsg(null);
    setAuthError(null);
  };

  const buildNextDirectConfig = (override?: {
    clearProvider?: OnlineProvider;
  }): DirectVaultConfig => {
    const base = directConfig || DEFAULT_DIRECT_CONFIG;
    const nextProviders = { ...base.providers };
    for (const pm of PROVIDER_META) {
      const id = pm.id;
      const typed = draftKeys[id].trim();
      nextProviders[id] = {
        apiKey:
          override?.clearProvider === id
            ? ''
            : typed || base.providers[id].apiKey,
        model: draftModels[id].trim() || base.providers[id].model,
        baseUrl:
          id === 'custom'
            ? draftCustomBaseUrl.trim()
            : base.providers[id].baseUrl,
      };
    }
    return {
      activeProvider: draftActiveProvider,
      providers: nextProviders,
      presets: draftPresets,
    };
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      if (isDirectPane) {
        if (!directPasscode) return;
        const nextCfg = buildNextDirectConfig();
        await saveDirectVault(directPasscode, nextCfg);
        setVaultExists(true);
        onDirectUnlocked(nextCfg, directPasscode);
        onSelectActiveProvider(draftActiveProvider);
        setDraftKeys({ gemini: '', claude: '', openai: '', custom: '' });
        setSaveMsg({
          type: 'ok',
          text: 'Direct ভল্টে (AES-GCM এনক্রিপ্টেড) API কী ও মডেল স্থায়ীভাবে সেভ হয়েছে!',
        });
        return;
      }
      if (!token) return;
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          activeProvider: draftActiveProvider,
          providers: {
            gemini: { apiKey: draftKeys.gemini, model: draftModels.gemini },
            claude: { apiKey: draftKeys.claude, model: draftModels.claude },
            openai: { apiKey: draftKeys.openai, model: draftModels.openai },
            custom: {
              apiKey: draftKeys.custom,
              model: draftModels.custom,
              baseUrl: draftCustomBaseUrl,
            },
          },
          presets: draftPresets,
        }),
      });
      const data = (await res.json()) as {
        config?: AdminConfigPayload;
        health?: StudioHealthInfo;
        error?: string;
      };
      if (!res.ok || !data.config) {
        setSaveMsg({ type: 'err', text: data.error || 'Save failed.' });
        return;
      }
      hydrateFromServer(data.config);
      if (data.health) onHealthUpdated(data.health);
      onSelectActiveProvider(draftActiveProvider);
      setSaveMsg({ type: 'ok', text: 'সব API কনফিগারেশন ও মডেল সার্ভারে সেভ হয়েছে।' });
    } catch {
      setSaveMsg({ type: 'err', text: 'সেভ করা যায়নি।' });
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async (providerId: OnlineProvider) => {
    setSaving(true);
    setSaveMsg(null);
    try {
      if (isDirectPane) {
        if (!directPasscode) return;
        const nextCfg = buildNextDirectConfig({ clearProvider: providerId });
        await saveDirectVault(directPasscode, nextCfg);
        onDirectUnlocked(nextCfg, directPasscode);
        setSaveMsg({ type: 'ok', text: `${providerId.toUpperCase()} কী মুছে ফেলা হয়েছে।` });
        return;
      }
      if (!token) return;
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          providers: { [providerId]: { clearKey: true } },
        }),
      });
      const data = (await res.json()) as {
        config?: AdminConfigPayload;
        health?: StudioHealthInfo;
        error?: string;
      };
      if (!res.ok || !data.config) {
        setSaveMsg({ type: 'err', text: data.error || 'Clear failed.' });
        return;
      }
      hydrateFromServer(data.config);
      if (data.health) onHealthUpdated(data.health);
      setSaveMsg({ type: 'ok', text: `${providerId.toUpperCase()} অ্যাডমিন API কী মুছে ফেলা হয়েছে।` });
    } finally {
      setSaving(false);
    }
  };

  const handleTestProvider = async (providerId: OnlineProvider) => {
    setTestState((prev) => ({ ...prev, [providerId]: { busy: true } }));
    try {
      if (isDirectPane) {
        const nextCfg = buildNextDirectConfig();
        if (directPasscode) {
          await saveDirectVault(directPasscode, nextCfg);
          onDirectUnlocked(nextCfg, directPasscode);
          setDraftKeys((prev) => ({ ...prev, [providerId]: '' }));
        }
        const res = await testDirectProvider(nextCfg, providerId, draftModels[providerId]);
        setTestState((prev) => ({
          ...prev,
          [providerId]: {
            busy: false,
            ok: true,
            text: `Direct OK (${res.model}) · ${res.latencyMs}ms`,
          },
        }));
        return;
      }
      if (!token) return;
      if (
        draftKeys[providerId].trim() ||
        (providerId === 'custom' && draftCustomBaseUrl.trim())
      ) {
        await fetch('/api/admin/config', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            providers: {
              [providerId]: {
                apiKey: draftKeys[providerId],
                model: draftModels[providerId],
                ...(providerId === 'custom' ? { baseUrl: draftCustomBaseUrl } : {}),
              },
            },
          }),
        });
      }
      const res = await fetch('/api/admin/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: providerId,
          model: draftModels[providerId],
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        model?: string;
        error?: string;
      };
      if (res.ok && data.ok) {
        setTestState((prev) => ({
          ...prev,
          [providerId]: {
            busy: false,
            ok: true,
            text: `Connected (${data.model}) · ${data.latencyMs}ms`,
          },
        }));
      } else {
        setTestState((prev) => ({
          ...prev,
          [providerId]: {
            busy: false,
            ok: false,
            text: data.error || 'Connection failed',
          },
        }));
      }
      const cfgRes = await fetch('/api/admin/config', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as AdminConfigPayload;
        hydrateFromServer(cfg);
      }
    } catch (err) {
      setTestState((prev) => ({
        ...prev,
        [providerId]: {
          busy: false,
          ok: false,
          text: err instanceof Error ? err.message : 'Network error',
        },
      }));
    }
  };

  const handleAddPreset = () => {
    const model = newPresetModel.trim();
    if (!model) return;
    const label = newPresetLabel.trim() || model;
    setDraftPresets((prev) => [
      ...prev,
      {
        id: `preset-${Date.now()}`,
        label,
        provider: newPresetProvider,
        model,
      },
    ]);
    setNewPresetLabel('');
    setNewPresetModel('');
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    const trimmed = newAdminPass.trim();
    if (trimmed.length < 4) {
      setPassMsg('কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।');
      return;
    }
    if (isDirectPane) {
      if (!directConfig) return;
      await saveDirectVault(trimmed, directConfig);
      onDirectUnlocked(directConfig, trimmed);
      setNewAdminPass('');
      setPassMsg('Direct ভল্ট পাসওয়ার্ড আপডেট হয়েছে।');
      return;
    }
    if (!token) return;
    const res = await fetch('/api/admin/change-passcode', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newPasscode: trimmed }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      setNewAdminPass('');
      setPassMsg('সার্ভার পাসওয়ার্ড আপডেট হয়েছে।');
    } else {
      setPassMsg(data.error || 'Failed to update passcode.');
    }
  };

  const getProviderStatus = (id: OnlineProvider): MaskedProviderConfig => {
    if (isDirectPane) {
      const entry = directConfig?.providers[id];
      const hasKey = Boolean(entry?.apiKey?.trim());
      const configured =
        id === 'custom'
          ? Boolean(hasKey && entry?.baseUrl?.trim() && entry?.model?.trim())
          : hasKey;
      return {
        configured,
        maskedKey: hasKey ? maskLocalKey(entry!.apiKey) : '',
        source: hasKey ? 'admin' : 'none',
        model: entry?.model || DEFAULT_DIRECT_CONFIG.providers[id].model,
        baseUrl: entry?.baseUrl || '',
      };
    }
    return (
      serverConfig?.providers[id] || {
        configured: false,
        maskedKey: '',
        source: 'none',
        model: '',
        baseUrl: '',
      }
    );
  };

  const modeDescription =
    routingMode === 'direct'
      ? 'Running Direct inside App (No Server)'
      : routingMode === 'server'
        ? 'Using Backend Server API Keys (/api/*)'
        : 'Auto Mode — Server first, else Direct inside App';

  const outerClass = embedded
    ? 'space-y-4'
    : 'flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#141519] text-white p-4 sm:p-6';

  const innerClass = embedded ? 'space-y-3.5' : 'max-w-4xl mx-auto space-y-4';

  return (
    <div className={outerClass}>
      <div className={innerClass}>
        {/* Header + Auto | Direct | Server Segmented Switcher (matches screenshot!) */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold leading-tight">
                  Admin Panel (API Settings)
                </h2>
                <div className="text-[11px] text-white/60 flex items-center gap-1.5 mt-0.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>{modeDescription}</span>
                </div>
              </div>
            </div>

            {isUnlocked && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-xl bg-[#2B7FF7] hover:bg-[#3b8bff] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Save All
                </button>
                <button
                  type="button"
                  onClick={() => void handleLock()}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 hover:text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Lock
                </button>
              </div>
            )}
          </div>

          {/* 3-Way Segmented Toggle: Auto | Direct | Server */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/35 border border-white/10">
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'direct', label: 'Direct' },
                { id: 'server', label: 'Server' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeSwitch(opt.id)}
                className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                  routingMode === opt.id
                    ? 'bg-white text-[#141519] shadow-sm'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Locked Card (matches screenshot!) */}
        {checkingStatus ? (
          <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-6 flex items-center justify-center gap-2 text-xs text-white/70">
            <Loader2 className="w-4 h-4 animate-spin text-[#60A5FA]" />
            Checking admin status…
          </div>
        ) : !isUnlocked ? (
          <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white/90">
                {isDirectPane
                  ? needsSetup
                    ? 'Create your local device passcode to save encrypted API keys inside the app.'
                    : 'Enter your local device passcode to manage direct API keys.'
                  : needsSetup
                    ? 'Create your admin passcode to manage server API keys.'
                    : 'Enter your admin passcode to manage server API keys.'}
              </p>
              <p className="text-[11px] text-white/50">
                {isDirectPane
                  ? 'Direct মোডে API Key এই ডিভাইসে AES-GCM দিয়ে এনক্রিপ্ট হয়ে সেভ থাকবে—সার্ভার ছাড়াও (APK) স্থায়ীভাবে কাজ করবে।'
                  : envConfigured
                    ? 'সার্ভারের ADMIN_PANEL_PASSCODE সিক্রেট থেকে ভেরিফাই করা হবে।'
                    : 'সব API Key সার্ভারের মেমোরিতে সুরক্ষিত থাকবে।'}
              </p>
            </div>

            <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="off"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder={needsSetup ? 'Set admin password' : 'Enter admin password'}
                  className="w-full pl-10 pr-10 py-3 rounded-xl bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#2B7FF7]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {needsSetup && (
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="off"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Confirm admin password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#2B7FF7]"
                />
              )}

              {authError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-[11px] text-rose-200 flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] border border-white/15 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {authBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                {needsSetup ? 'Set Password & Unlock' : 'Unlock'}
              </button>
            </form>

            {isDirectPane && vaultExists && (
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={handleResetDirectVault}
                  className="text-[11px] text-rose-300/80 hover:text-rose-200 underline underline-offset-2"
                >
                  Forgot passcode? Reset local vault
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Unlocked Multi-Provider Configuration */
          <div className="space-y-4">
            {saveMsg && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                  saveMsg.type === 'ok'
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                }`}
              >
                {saveMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{saveMsg.text}</span>
              </div>
            )}

            {/* Unlocked badge */}
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/25 flex items-center justify-between text-[11px] text-emerald-200">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Unlock className="w-3.5 h-3.5" />
                {isDirectPane
                  ? 'Direct Vault Unlocked (Encrypted on Device)'
                  : 'Server Admin Unlocked'}
              </span>
              <span className="font-mono text-emerald-300/80 uppercase">{routingMode}</span>
            </div>

            {/* Active Default Provider Selector */}
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-white/90">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Active Default Provider (সব AI ফিচার এতে চলবে)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PROVIDER_META.map((pm) => {
                  const st = getProviderStatus(pm.id);
                  const isSelected = draftActiveProvider === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setDraftActiveProvider(pm.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'bg-[#2B7FF7]/20 border-[#2B7FF7] ring-1 ring-[#2B7FF7]/50'
                          : 'bg-black/25 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{pm.title.split(' ')[0]}</span>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            st.configured ? 'bg-emerald-400' : 'bg-white/25'
                          }`}
                        />
                      </div>
                      <div className="text-[10px] font-mono text-white/55 truncate mt-0.5">
                        {draftModels[pm.id] || 'No model'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Provider API Key & Model Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PROVIDER_META.map((pm) => {
                const st = getProviderStatus(pm.id);
                const tState = testState[pm.id];
                return (
                  <div
                    key={pm.id}
                    className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3 flex flex-col"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold">{pm.title}</h3>
                        <p className="text-[11px] text-white/55 leading-snug mt-0.5">{pm.subtitle}</p>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                          st.configured
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                            : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                        }`}
                      >
                        {st.configured
                          ? isDirectPane
                            ? 'Saved'
                            : `Ready (${st.source})`
                          : 'Not set'}
                      </span>
                    </div>

                    {pm.id === 'custom' && (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold uppercase tracking-wide text-white/60">
                          Base URL (HTTPS)
                        </label>
                        <input
                          type="url"
                          value={draftCustomBaseUrl}
                          onChange={(e) => setDraftCustomBaseUrl(e.target.value)}
                          placeholder="https://openrouter.ai/api/v1"
                          className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                        />
                        <div className="flex flex-wrap gap-1">
                          {CUSTOM_BASE_PRESETS.map((bp) => (
                            <button
                              key={bp.label}
                              type="button"
                              onClick={() => setDraftCustomBaseUrl(bp.url)}
                              className="px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/18 text-[10px] text-sky-200 border border-white/10"
                            >
                              {bp.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-semibold uppercase tracking-wide text-white/60">
                          API Key
                        </label>
                        {st.maskedKey && (
                          <span className="text-[10px] font-mono text-emerald-300/90">
                            Current: {st.maskedKey}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <input
                            type={showKey[pm.id] ? 'text' : 'password'}
                            autoComplete="off"
                            value={draftKeys[pm.id]}
                            onChange={(e) =>
                              setDraftKeys((prev) => ({ ...prev, [pm.id]: e.target.value }))
                            }
                            placeholder={
                              st.configured ? 'নতুন কী দিলে আপডেট হবে…' : pm.keyPlaceholder
                            }
                            className="w-full pl-3 pr-9 py-2 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowKey((prev) => ({ ...prev, [pm.id]: !prev[pm.id] }))
                            }
                            aria-label="Toggle API key visibility"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                          >
                            {showKey[pm.id] ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {st.source === 'admin' && (
                          <button
                            type="button"
                            onClick={() => void handleClearKey(pm.id)}
                            title="Clear saved key"
                            className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-400/25"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-white/60">
                        Model ID
                      </label>
                      <input
                        type="text"
                        value={draftModels[pm.id]}
                        onChange={(e) =>
                          setDraftModels((prev) => ({ ...prev, [pm.id]: e.target.value }))
                        }
                        placeholder="যেকোনো মডেল আইডি লিখুন…"
                        className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                      />
                      <div className="flex flex-wrap gap-1">
                        {pm.suggestedModels.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setDraftModels((prev) => ({ ...prev, [pm.id]: m }))}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors ${
                              draftModels[pm.id] === m
                                ? 'bg-[#2B7FF7]/25 border-[#2B7FF7] text-sky-200'
                                : 'bg-white/5 border-white/10 text-white/65 hover:text-white'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-1 mt-auto flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={tState.busy}
                        onClick={() => void handleTestProvider(pm.id)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-50 text-[11px] font-semibold inline-flex items-center gap-1.5"
                      >
                        {tState.busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-amber-300" />
                        )}
                        Test Connection
                      </button>
                      {tState.text && (
                        <span
                          className={`text-[10px] font-mono truncate max-w-[180px] ${
                            tState.ok ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                          title={tState.text}
                        >
                          {tState.text}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Custom Model Presets */}
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Saved Model Presets</span>
                <span className="text-[11px] font-mono text-white/50">
                  {draftPresets.length} models
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newPresetLabel}
                  onChange={(e) => setNewPresetLabel(e.target.value)}
                  placeholder="নাম (যেমন: Plot Claude)"
                  className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                />
                <select
                  value={newPresetProvider}
                  onChange={(e) => setNewPresetProvider(e.target.value as OnlineProvider)}
                  className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                >
                  <option value="gemini">Gemini</option>
                  <option value="claude">Claude</option>
                  <option value="openai">OpenAI</option>
                  <option value="custom">Plot / Custom</option>
                </select>
                <input
                  type="text"
                  value={newPresetModel}
                  onChange={(e) => setNewPresetModel(e.target.value)}
                  placeholder="Model ID"
                  className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white placeholder:text-white/35 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                />
                <button
                  type="button"
                  onClick={handleAddPreset}
                  className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-xs font-bold inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Model
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {draftPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="p-2.5 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{preset.label}</div>
                      <div className="text-[10px] font-mono text-white/50 truncate">
                        {preset.provider} · {preset.model}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftActiveProvider(preset.provider);
                          setDraftModels((prev) => ({
                            ...prev,
                            [preset.provider]: preset.model,
                          }));
                        }}
                        className="px-2 py-1 rounded-lg bg-[#2B7FF7]/25 hover:bg-[#2B7FF7]/40 text-[10px] text-sky-200 font-semibold"
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftPresets((prev) => prev.filter((p) => p.id !== preset.id))
                        }
                        className="p-1 rounded-lg text-white/45 hover:text-rose-300"
                        aria-label={`Remove ${preset.label}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Passcode Management */}
            {(isDirectPane || !serverConfig?.envPasscodeActive) && (
              <form
                onSubmit={(e) => void handleChangePasscode(e)}
                className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 flex flex-wrap items-center gap-2.5"
              >
                <div className="text-xs font-semibold text-white/80 inline-flex items-center gap-1.5 mr-auto">
                  <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
                  {isDirectPane ? 'Change Local Vault Passcode' : 'Change Server Admin Passcode'}
                </div>
                <input
                  type="password"
                  autoComplete="off"
                  value={newAdminPass}
                  onChange={(e) => setNewAdminPass(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড"
                  className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
                >
                  Update
                </button>
                {passMsg && (
                  <span className="text-[11px] text-emerald-300 w-full">{passMsg}</span>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
