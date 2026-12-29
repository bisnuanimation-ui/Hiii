import React, { useEffect, useRef, useState } from 'react';
import { DirectorAction, EngineMode, OnlineProvider } from '../types/studio';
import {
  Clapperboard,
  Cloud,
  Cpu,
  Loader2,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  actions?: DirectorAction[];
}

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface AssistantSheetProps {
  messages: AssistantMessage[];
  busy: boolean;
  engineMode: EngineMode;
  onlineProvider: OnlineProvider;
  principlesCount: number;
  onToggleEngineMode: () => void;
  onOpenPrinciples: () => void;
  onOpenEngine: () => void;
  onSendCommand: (text: string) => void;
  onClose: () => void;
}

const QUICK_DIRECTIONS: Array<{
  id: string;
  title: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'anime',
    title: 'Anime Pencil Wave & Turn',
    prompt: 'অ্যানিমে পেন্সিল স্টাইলে হাত মচকে ওয়েভ আর মাথা ঘোরাও ৭ ফ্রেমে',
    icon: Sparkles,
  },
  {
    id: 'bounce',
    title: 'Block 6f Bounce',
    prompt: 'একটা লাল বল আঁকো আর ফ্রেম ১ থেকে ৬ পর্যন্ত বাউন্স করে ফ্রেম বাই ফ্রেম ব্লক করো',
    icon: Clapperboard,
  },
  {
    id: 'frames',
    title: '+4 Frames',
    prompt: '৪টা নতুন ফ্রেম অ্যাড করো আর অনিয়ন স্কিন চালু করো',
    icon: Plus,
  },
  {
    id: 'sun',
    title: 'Draw Sun + Cloud',
    prompt: 'উপরে ডান পাশে একটা হলুদ সূর্য আর বামে একটা সাদা মেঘ আঁকো',
    icon: Sun,
  },
  {
    id: 'play',
    title: 'Play 12fps',
    prompt: 'fps 12 করে এনিমেশন প্লে করো',
    icon: Play,
  },
];

export function AssistantSheet({
  messages,
  busy,
  engineMode,
  onlineProvider,
  principlesCount,
  onToggleEngineMode,
  onOpenPrinciples,
  onOpenEngine,
  onSendCommand,
  onClose,
}: AssistantSheetProps) {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [lang, setLang] = useState<'bn-BD' | 'en-US'>('bn-BD');
  const recRef = useRef<SpeechRecInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore teardown errors
      }
    };
  }, []);

  const toggleVoice = () => {
    setVoiceNote(null);
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setVoiceNote('এই ব্রাউজারে ভয়েস ইনপুট সাপোর্টেড নয় — লিখে কমান্ড দিন।');
      return;
    }

    const rec = new RecCtor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalSent = false;
    rec.onresult = (ev) => {
      const idx = ev.results.length - 1;
      const res = ev.results?.[idx];
      const transcript = res?.[0]?.transcript?.trim();
      if (!transcript) return;
      const isFinal = (res as unknown as { isFinal?: boolean })?.isFinal !== false;
      if (isFinal && !finalSent) {
        finalSent = true;
        setInput('');
        setVoiceNote(null);
        onSendCommand(transcript);
      } else {
        setInput(transcript);
      }
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (ev?.error === 'not-allowed') {
        setVoiceNote('মাইক্রোফোন পারমিশন দিন (Settings → Permissions)।');
      } else if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setVoiceNote('ভয়েস শোনা যায়নি — আবার চেষ্টা করুন।');
      }
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('মাইক্রোফোন চালু করা যায়নি — আবার চেষ্টা করুন।');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    onSendCommand(trimmed);
  };

  const formatActionBadge = (a: DirectorAction) => {
    if (a.type === 'block_poses') return `Block ${a.steps?.length || 0}f`;
    if (a.type === 'draw_anime_sequence') return `Anime ${a.animeMotion || 'pencil'} ${a.count || 7}f`;
    if (a.type === 'draw_shape') return `Draw ${a.shape || 'shape'}`;
    if (a.type === 'draw_vector') return `Vector Art`;
    if (a.type === 'draw_text') return `Text`;
    if (a.type === 'add_frames') return `+${a.count || 1}f`;
    if (a.type === 'set_fps') return `${a.fps}fps`;
    if (a.type === 'play_animation') return a.playing ? 'Play' : 'Pause';
    if (a.type === 'generate_inbetweens') return `Tween ${a.count || 12}f`;
    if (a.type === 'toggle_onion_skin') return a.enabled ? 'Onion ON' : 'Onion OFF';
    if (a.type === 'set_brush') return a.brushKind || 'Brush';
    if (a.type === 'set_color_grade') return a.gradePreset || 'Grade';
    return a.type.replace(/_/g, ' ');
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="ibis-sheet rounded-2xl w-[336px] max-w-[95vw] max-h-[68vh] flex flex-col text-white overflow-hidden select-none"
    >
      {/* Header */}
      <div className="px-3 py-2 flex items-center justify-between gap-1.5 border-b border-white/10">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-6 h-6 rounded-full bg-[#2B7FF7] flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <button
            type="button"
            onClick={onToggleEngineMode}
            title="Switch Gemini / ChatGPT / Offline"
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              engineMode === 'offline'
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                : 'bg-[#2B7FF7]/30 text-sky-200 border border-[#60A5FA]/40'
            }`}
          >
            {engineMode === 'offline' ? (
              <>
                <Cpu className="w-3 h-3" />
                Offline
              </>
            ) : (
              <>
                <Cloud className="w-3 h-3" />
                {onlineProvider === 'openai'
                  ? 'ChatGPT'
                  : onlineProvider === 'claude'
                    ? 'Claude'
                    : onlineProvider === 'custom'
                      ? 'Plot/Custom'
                      : 'Gemini'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenPrinciples}
            title="Active Principles (3–4)"
            className="px-1.5 py-0.5 rounded-full bg-white/12 hover:bg-white/20 text-[10px] font-mono text-white/85"
          >
            P:{principlesCount}
          </button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenEngine}
            title="Models & Engine"
            className="px-1.5 py-0.5 rounded-full bg-white/12 hover:bg-white/20 text-[10px]"
          >
            ⚙
          </button>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'bn-BD' ? 'en-US' : 'bn-BD'))}
            title="Switch voice language"
            className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-semibold"
          >
            {lang === 'bn-BD' ? 'বাং' : 'EN'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Director"
            className="w-6 h-6 flex items-center justify-center text-white/70 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick one-tap direction buttons */}
      <div className="px-2.5 py-2 border-b border-white/10 bg-black/20 flex items-center gap-1.5 overflow-x-auto">
        {QUICK_DIRECTIONS.map((q) => {
          const Icon = q.icon;
          return (
            <button
              key={q.id}
              type="button"
              disabled={busy}
              title={q.title}
              aria-label={q.title}
              onClick={() => onSendCommand(q.prompt)}
              className="shrink-0 w-9 h-9 rounded-xl bg-white/10 hover:bg-[#2B7FF7] disabled:opacity-40 flex items-center justify-center transition-colors"
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>

      {/* Conversation Feed */}
      <div ref={scrollRef} className="flex-1 min-h-[120px] overflow-y-auto studio-scroll p-3 space-y-2.5">
        {messages.length === 0 && (
          <div className="text-center text-xs text-white/55 py-4 space-y-1">
            <p className="text-white/80 font-medium">যে কোনো নির্দেশ লিখুন বা মুখে বলুন</p>
            <p className="text-[11px]">“অ্যানিমে পেন্সিলে হাত মচকে ওয়েভ আর মাথা ঘোরাও”</p>
            <p className="text-[11px]">“একটা বল আঁকো আর ৬ ফ্রেমে বাউন্স করাও”</p>
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] min-w-0 rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                m.role === 'user'
                  ? 'bg-[#2B7FF7] text-white'
                  : m.role === 'error'
                    ? 'bg-rose-500/25 border border-rose-400/40 text-rose-200'
                    : 'bg-white/12 text-white/95'
              }`}
            >
              {m.text}
            </div>
            {m.actions && m.actions.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1 max-w-[92%]">
                {m.actions.map((a, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-[#34C759]/25 border border-[#34C759]/40 text-[#86EFAC] text-[9px] font-mono"
                  >
                    {formatActionBadge(a)}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-xs text-white/75">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#60A5FA]" />
            <span>Working on frames…</span>
          </div>
        )}
      </div>

      {/* Voice status banner */}
      {voiceNote && (
        <div className="px-3 py-1.5 bg-amber-500/20 border-t border-amber-400/30 text-[11px] text-amber-200 flex items-center justify-between gap-2">
          <span className="min-w-0 break-words">{voiceNote}</span>
          <button
            type="button"
            onClick={() => setVoiceNote(null)}
            className="text-amber-100 hover:text-white shrink-0"
            aria-label="Dismiss voice note"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Voice + Text Command Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 bg-black/35 border-t border-white/10 flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={toggleVoice}
          title={listening ? 'Stop listening' : 'Speak direction'}
          aria-label={listening ? 'Stop listening' : 'Speak direction'}
          className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center transition-colors ${
            listening
              ? 'bg-rose-500 text-white animate-pulse'
              : 'bg-white/15 hover:bg-white/25 text-white'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={listening ? 'Listening…' : 'বলুন বা লিখুন…'}
          className="flex-1 min-w-0 h-9 px-3 rounded-full bg-white/12 text-xs text-white placeholder-white/50 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send direction"
          className="w-9 h-9 rounded-full bg-[#2B7FF7] hover:bg-[#1D6FE0] disabled:opacity-40 text-white shrink-0 flex items-center justify-center"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
