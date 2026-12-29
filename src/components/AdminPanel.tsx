import React, { useEffect, useState } from 'react';
import { CustomModelPreset, OnlineProvider, StudioHealthInfo } from '../types/studio';
import {
  ApiRoutingMode,
  clearOpenDirectConfig,
  DEFAULT_DIRECT_CONFIG,
  DirectVaultConfig,
  loadOpenDirectConfig,
  maskLocalKey,
  saveOpenDirectConfig,
  testDirectProvider,
} from '../lib/directApiVault';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';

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
    subtitle: 'ছবি দেখে ইন-বিটুইন, অ্যানিমে পেন্সিল ও ১২-এজেন্ট স্টুডিও',
    keyPlaceholder: 'AIza...',
    suggestedModels: ['gemini-2.5-flash', 'gemini-helium', 'gemini-2.5-pro'],
  },
  {
    id: 'claude',
    title: 'Anthropic Claude',
    subtitle: 'স্মার্ট বাংলা ডিরেকশন, ভিশন ও ফ্রেম-বাই-ফ্রেম ব্লকিং',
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
    keyPlaceholder: 'sk-or-... / আপনার API key',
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
  directConfig,
  onDirectUnlocked,
  onSelectActiveProvider,
  embedded = false,
}: AdminPanelProps) {
  const initialCfg = directConfig || loadOpenDirectConfig();
  const [draftActiveProvider, setDraftActiveProvider] = useState<OnlineProvider>(
    initialCfg.activeProvider
  );
  const [draftKeys, setDraftKeys] = useState<Record<OnlineProvider, string>>({
    gemini: '',
    claude: '',
    openai: '',
    custom: '',
  });
  const [draftModels, setDraftModels] = useState<Record<OnlineProvider, string>>({
    gemini: initialCfg.providers.gemini.model,
    claude: initialCfg.providers.claude.model,
    openai: initialCfg.providers.openai.model,
    custom: initialCfg.providers.custom.model,
  });
  const [draftCustomBaseUrl, setDraftCustomBaseUrl] = useState(
    initialCfg.providers.custom.baseUrl || ''
  );
  const [draftPresets, setDraftPresets] = useState<CustomModelPreset[]>(
    initialCfg.presets || []
  );
  const [showKey, setShowKey] = useState<Record<OnlineProvider, boolean>>({
    gemini: false,
    claude: false,
    openai: false,
    custom: false,
  });

  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetProvider, setNewPresetProvider] = useState<OnlineProvider>('custom');
  const [newPresetModel, setNewPresetModel] = useState('');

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

  // Always keep direct mode active and hydrate directly without any password!
  useEffect(() => {
    const cfg = directConfig || loadOpenDirectConfig();
    if (!directConfig) {
      onDirectUnlocked(cfg, 'open-byok');
    }
    setDraftActiveProvider(cfg.activeProvider);
    setDraftModels({
      gemini: cfg.providers.gemini.model,
      claude: cfg.providers.claude.model,
      openai: cfg.providers.openai.model,
      custom: cfg.providers.custom.model,
    });
    setDraftCustomBaseUrl(cfg.providers.custom.baseUrl || '');
    setDraftPresets(cfg.presets || []);
    if (routingMode !== 'direct') {
      onChangeRoutingMode('direct');
    }
  }, []);

  const currentCfg = directConfig || loadOpenDirectConfig();

  const buildNextConfig = (clearProvider?: OnlineProvider): DirectVaultConfig => {
    const base = directConfig || loadOpenDirectConfig();
    const nextProviders = { ...base.providers };
    for (const pm of PROVIDER_META) {
      const id = pm.id;
      const typed = draftKeys[id].trim();
      nextProviders[id] = {
        apiKey: clearProvider === id ? '' : typed || base.providers[id].apiKey,
        model: draftModels[id].trim() || base.providers[id].model,
        baseUrl: id === 'custom' ? draftCustomBaseUrl.trim() : base.providers[id].baseUrl,
      };
    }
    return {
      activeProvider: draftActiveProvider,
      providers: nextProviders,
      presets: draftPresets,
    };
  };

  const handleSave = () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      const nextCfg = buildNextConfig();
      saveOpenDirectConfig(nextCfg);
      onDirectUnlocked(nextCfg, 'open-byok');
      onSelectActiveProvider(draftActiveProvider);
      onChangeRoutingMode('direct');
      setDraftKeys({ gemini: '', claude: '', openai: '', custom: '' });
      setSaveMsg({
        type: 'ok',
        text: 'আপনার API কী ও মডেল সরাসরি এই ডিভাইসে সেভ হয়েছে — কোনো সার্ভার ছাড়াই কাজ করবে!',
      });
    } catch {
      setSaveMsg({ type: 'err', text: 'সেভ করা যায়নি।' });
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = (providerId: OnlineProvider) => {
    const nextCfg = buildNextConfig(providerId);
    saveOpenDirectConfig(nextCfg);
    onDirectUnlocked(nextCfg, 'open-byok');
    setDraftKeys((prev) => ({ ...prev, [providerId]: '' }));
    setSaveMsg({ type: 'ok', text: `${providerId.toUpperCase()} কী মুছে ফেলা হয়েছে।` });
  };

  const handleResetAll = () => {
    clearOpenDirectConfig();
    const fresh = loadOpenDirectConfig();
    onDirectUnlocked(fresh, 'open-byok');
    setDraftActiveProvider(fresh.activeProvider);
    setDraftKeys({ gemini: '', claude: '', openai: '', custom: '' });
    setDraftModels({
      gemini: fresh.providers.gemini.model,
      claude: fresh.providers.claude.model,
      openai: fresh.providers.openai.model,
      custom: fresh.providers.custom.model,
    });
    setDraftCustomBaseUrl('');
    setDraftPresets(fresh.presets);
    setSaveMsg({ type: 'ok', text: 'এই ডিভাইসের সব API কী রিসেট করা হয়েছে।' });
  };

  const handleTestProvider = async (providerId: OnlineProvider) => {
    setTestState((prev) => ({ ...prev, [providerId]: { busy: true } }));
    try {
      const nextCfg = buildNextConfig();
      saveOpenDirectConfig(nextCfg);
      onDirectUnlocked(nextCfg, 'open-byok');
      setDraftKeys((prev) => ({ ...prev, [providerId]: '' }));
      const res = await testDirectProvider(nextCfg, providerId, draftModels[providerId]);
      setTestState((prev) => ({
        ...prev,
        [providerId]: {
          busy: false,
          ok: true,
          text: `Connected (${res.model}) · ${res.latencyMs}ms`,
        },
      }));
    } catch (err) {
      setTestState((prev) => ({
        ...prev,
        [providerId]: {
          busy: false,
          ok: false,
          text: err instanceof Error ? err.message : 'Connection failed',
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

  const getProviderStatus = (id: OnlineProvider) => {
    const entry = currentCfg.providers[id];
    const hasKey = Boolean(entry?.apiKey?.trim());
    const configured =
      id === 'custom'
        ? Boolean(hasKey && entry?.baseUrl?.trim() && entry?.model?.trim())
        : hasKey;
    return {
      configured,
      maskedKey: hasKey ? maskLocalKey(entry.apiKey) : '',
      model: entry?.model || DEFAULT_DIRECT_CONFIG.providers[id].model,
    };
  };

  const outerClass = embedded
    ? 'space-y-4'
    : 'flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#141519] text-white p-4 sm:p-6';

  const innerClass = embedded ? 'space-y-3.5' : 'max-w-4xl mx-auto space-y-4';

  return (
    <div className={outerClass}>
      <div className={innerClass}>
        {/* Header — Direct Open BYOK (NO PASSWORD, NO SERVER!) */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold leading-tight">
                  API Settings (Personal Key · No Password)
                </h2>
                <div className="text-[11px] text-white/60 flex items-center gap-1.5 mt-0.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>যার যার ডিভাইসে তার নিজের API কী দিয়ে সরাসরি চলবে — কোনো সার্ভার লাগবে না</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-3.5 py-1.5 rounded-xl bg-[#2B7FF7] hover:bg-[#3b8bff] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Keys
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 hover:text-rose-200 text-xs font-semibold transition-colors"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-[11px] text-emerald-100">
            কোনো পাসওয়ার্ড নেই এবং কোনো শেয়ার্ড সার্ভার API কী নেই। আপনি বা যে কেউ অ্যাপটি ব্যবহার করবেন, তিনি নিজের API কী বসিয়ে নিলেই সরাসরি এই ফোন/ব্রাউজার থেকেই চলবে।
          </div>
        </div>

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
                    {st.configured ? 'Saved' : 'Not set'}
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
                      Your API Key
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
                    {st.configured && (
                      <button
                        type="button"
                        onClick={() => handleClearKey(pm.id)}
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
            <span className="text-[11px] font-mono text-white/50">{draftPresets.length} models</span>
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
      </div>
    </div>
  );
}
