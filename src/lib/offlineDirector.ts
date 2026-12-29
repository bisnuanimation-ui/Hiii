import {
  ActivePrinciple,
  DirectorAction,
  DirectorBlockStep,
  DirectorResponse,
  DirectorShapeType,
} from '../types/studio';
import { analyzePromptForPrinciples } from './principleAnalyzer';

/**
 * 100% Offline, on-device Bengali / Banglish / English command interpreter.
 * Optionally auto-analyzes the prompt to pick the best 3–4 Disney Principles!
 */
export function runOfflineDirector(
  rawPrompt: string,
  principles: ActivePrinciple[],
  autoPrinciples = true
): DirectorResponse {
  const text = rawPrompt.trim().toLowerCase();
  const actions: DirectorAction[] = [];

  const analyzed = autoPrinciples ? analyzePromptForPrinciples(rawPrompt) : null;
  const activePrinciples = analyzed ? analyzed.principles : principles;
  const hasPrinciple = (id: string) => activePrinciples.some((p) => p.id === id);

  // Extract first integer if mentioned (supports Bengali digits ০-৯ too)
  const bnToEn = text.replace(/[০-৯]/g, (d) =>
    String('০১২৩৪৫৬৭৮৯'.indexOf(d))
  );
  const numMatch = bnToEn.match(/\d+/);
  const num = numMatch ? Math.max(1, Math.min(24, Number(numMatch[0]))) : undefined;

  // Color detection (Bengali + English)
  let color: string | undefined;
  if (/লাল|red/.test(text)) color = '#EF4444';
  else if (/নীল|blue/.test(text)) color = '#2B7FF7';
  else if (/সবুজ|green/.test(text)) color = '#22C55E';
  else if (/হলুদ|yellow/.test(text)) color = '#FACC15';
  else if (/কমলা|orange/.test(text)) color = '#F97316';
  else if (/গোলাপি|pink|magenta/.test(text)) color = '#EC4899';
  else if (/বেগুনি|purple/.test(text)) color = '#A855F7';
  else if (/কালো|black/.test(text)) color = '#18181B';
  else if (/সাদা|white/.test(text)) color = '#FFFFFF';
  else if (/বাদামি|brown/.test(text)) color = '#92400E';

  // Detect articulated hand-drawn anime pencil sequences (bending hands, wrists, head turns, wave, punch, jump, walk, dance)
  const wantsAnime =
    /অ্যানিমে|এনিমে|anime|পেন্সিল|pencil|genga|douga|হাত মচ|মচকে|বাঁকা|কব্জি|wrist|ওয়েভ|wave|মাথা ঘোর|head turn|ঘুষি|punch|নাচ|dance/.test(
      text
    );
  if (wantsAnime) {
    let animeMotion: 'wave_turn' | 'head_turn' | 'wrist_bend' | 'punch' | 'jump' | 'walk' | 'dance' =
      'wave_turn';
    if (/ঘুষি|punch|hit|fight/.test(text)) animeMotion = 'punch';
    else if (/মচ|বাঁকা|কব্জি|wrist|bend/.test(text)) animeMotion = 'wrist_bend';
    else if (/মাথা|head/.test(text) && !/হাত|ওয়েভ|wave/.test(text)) animeMotion = 'head_turn';
    else if (/লাফ|জাম্প|jump/.test(text)) animeMotion = 'jump';
    else if (/নাচ|dance/.test(text)) animeMotion = 'dance';
    else if (/হাঁট|walk/.test(text)) animeMotion = 'walk';

    const pencilStyle = /douga|ক্লিন|clean/.test(text)
      ? 'douga'
      : /rough|রাফ|খসড়া/.test(text)
        ? 'rough-pencil'
        : 'genga';
    const seqCount = num && num >= 4 && num <= 12 ? num : 7;
    actions.push({
      type: 'draw_anime_sequence',
      animeMotion,
      count: seqCount,
      pencilStyle,
    });
    actions.push({ type: 'toggle_onion_skin', enabled: true });
    actions.push({ type: 'play_animation', playing: true });
  }

  // Rich cel-shaded studio illustration shapes (skip if anime sequence already handles character)
  const shapes: Array<[RegExp, DirectorShapeType, number, number, number, string]> = [
    [/মাটি|ground|floor|ঘাস|grass/, 'ground', 0.5, 0.82, 0.34, '#22C55E'],
    [/সূর্য|sun/, 'sun', 0.8, 0.2, 0.22, '#FACC15'],
    [/মেঘ|cloud/, 'cloud', 0.25, 0.22, 0.28, '#FFFFFF'],
    [/গাছ|tree/, 'tree', 0.22, 0.62, 0.38, '#16A34A'],
    [/ঘর|বাড়ি|house|home/, 'house', 0.54, 0.64, 0.42, '#F97316'],
    [/বিড়াল|cat|বিলাই|kitty/, 'cat', 0.5, 0.56, 0.36, '#F59E0B'],
    [/ডগ|ডোগ|কুকুর|dog|puppy|ছানা/, 'dog', 0.5, 0.56, 0.38, '#D97706'],
    [/পাখি|bird/, 'bird', 0.45, 0.34, 0.26, '#38BDF8'],
    [/গাড়ি|car/, 'car', 0.5, 0.68, 0.42, '#EF4444'],
    [/মানুষ|ছেলে|মেয়ে|character|hero|বয়|গার্ল|পোজ/, 'character', 0.5, 0.56, 0.44, '#3B82F6'],
    [/বল|circle|বৃত্ত|ball/, 'circle', 0.5, 0.5, 0.22, '#EF4444'],
    [/তারা|star/, 'star', 0.5, 0.34, 0.2, '#FACC15'],
    [/হার্ট|heart|ভালোবাসা/, 'heart', 0.5, 0.45, 0.24, '#EC4899'],
    [/বাক্স|rect|box|square/, 'rect', 0.5, 0.55, 0.24, '#6366F1'],
    [/ত্রিভুজ|triangle/, 'triangle', 0.5, 0.52, 0.22, '#8B5CF6'],
    [/তীর|arrow/, 'arrow', 0.5, 0.5, 0.26, '#2B7FF7'],
    [/লাইন|line|দাগ/, 'line', 0.5, 0.65, 0.35, '#18181B'],
  ];

  for (const [re, shape, x, y, size, defaultColor] of shapes) {
    if (re.test(text)) {
      actions.push({
        type: 'draw_shape',
        shape,
        x,
        y,
        size,
        color:
          shape === 'sun'
            ? color || defaultColor
            : shape === 'cloud'
              ? defaultColor
              : color || defaultColor,
        fill: true,
      });
    }
  }

  // Speech / text command
  if (/লেখো|লেখ|text|bubble|বাবল|বলো/.test(text)) {
    const quoted = rawPrompt.match(/["'“”]([^"'“”]+)["'“”]/);
    const content = quoted
      ? quoted[1]
      : rawPrompt
          .replace(/স্পিচ|বাবলে|বাবল|লেখো|লেখ|বলে|speech|bubble|text/gi, '')
          .trim()
          .slice(0, 40) || 'Hello!';
    actions.push({
      type: 'draw_text',
      text: content,
      bubbleStyle: /চিন্তা|thought/.test(text)
        ? 'thought'
        : /বার্স্ট|burst/.test(text)
          ? 'burst'
          : 'speech',
      x: 0.5,
      y: 0.24,
      color: color || '#18181B',
      size: 42,
    });
  }

  // Frame-by-frame blocking (bounce / jump / walk / fly / slide / block) — skip if draw_anime_sequence already created real articulated frames
  if (!wantsAnime && /বাউন্স|bounce|ব্লক|block|জাম্প|jump|লাফ|ডানে|বামে|slide|move|হাঁট|উড়|fly/.test(text)) {
    const total = Math.max(4, Math.min(12, num && num >= 4 && num <= 12 ? num : 6));
    const isBounce = /বাউন্স|bounce|জাম্প|jump|লাফ/.test(text);
    const isFly = /উড়|fly/.test(text);
    const isLeft = /বামে|left/.test(text);
    const useSquash = hasPrinciple('squash_stretch');
    const useAnticipation = hasPrinciple('anticipation');
    const useArcs = hasPrinciple('arcs');
    const useEase = hasPrinciple('slow_in_out');

    const steps: DirectorBlockStep[] = [];
    for (let i = 0; i < total; i++) {
      let t = total > 1 ? i / (total - 1) : 0;
      if (useEase) {
        t = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      }
      const dx = (isLeft ? 1 : -1) * (0.28 - t * 0.56);

      let dy = 0;
      if (isBounce) {
        const arcHeight = useArcs ? 0.26 : 0.18;
        dy = -Math.sin(t * Math.PI) * arcHeight + 0.08;
        if (useAnticipation && i === 0) dy = 0.12;
      } else if (isFly) {
        dy = -Math.sin(t * Math.PI * 2) * 0.1 - t * 0.08;
      }

      const scale =
        useSquash && (i === 0 || i === total - 1)
          ? 0.9
          : useSquash && i === Math.floor(total / 2)
            ? 1.09
            : 1;

      steps.push({
        frameIndex: i + 1,
        note: `Block ${i + 1}`,
        duration: useEase && (i === 0 || i === total - 1) ? 2 : 1,
        dx: Number(dx.toFixed(3)),
        dy: Number(dy.toFixed(3)),
        scale,
      });
    }

    actions.push({ type: 'block_poses', steps });
    actions.push({ type: 'toggle_onion_skin', enabled: true });
    if (/প্লে|play|চালাও/.test(text) || isBounce || isFly) {
      actions.push({ type: 'play_animation', playing: true });
    }
  } else {
    if (/ফ্রেম.*(অ্যাড|যোগ|বানাও|দাও|নতুন)|add.*frame|new.*frame/.test(text)) {
      actions.push({ type: 'add_frames', count: Math.min(12, num ?? 4) });
    }
    if (/ডুপ্লিকেট|কপি|duplicate|copy/.test(text)) {
      actions.push({ type: 'duplicate_frame' });
    }
    if (/ডিলিট|মুছ|delete/.test(text)) {
      actions.push({ type: 'delete_frame' });
    }
  }

  if (/fps|স্পিড|speed/.test(text) && num) {
    actions.push({ type: 'set_fps', fps: Math.max(4, Math.min(30, num)) });
  }

  if (/প্লে|play|চালাও/.test(text) && !actions.some((a) => a.type === 'play_animation')) {
    actions.push({ type: 'play_animation', playing: true });
  } else if (/পজ|pause|থামাও|stop/.test(text)) {
    actions.push({ type: 'play_animation', playing: false });
  }

  if (/অনিয়ন|onion/.test(text)) {
    actions.push({
      type: 'toggle_onion_skin',
      enabled: !/বন্ধ|off/.test(text),
    });
  }

  if (color && actions.every((a) => a.type !== 'draw_shape')) {
    actions.push({ type: 'set_brush', color, size: num && /সাইজ|size/.test(text) ? num : undefined });
  } else if (/সাইজ|size/.test(text) && num) {
    actions.push({ type: 'set_brush', size: Math.min(120, num) });
  }

  if (/নতুন লেয়ার|add layer|new layer/.test(text)) actions.push({ type: 'add_layer' });
  if (/ক্লিয়ার|মুছে ফেলো|clear/.test(text)) actions.push({ type: 'clear_layer' });
  if (/ফ্লিপ|flip/.test(text)) actions.push({ type: 'flip_layer_x' });
  if (/প্রিন্সিপাল|principle/.test(text)) actions.push({ type: 'open_mode', mode: 'principles' });
  if (/গ্রেড|কালার গ্রেড|grade|fx/.test(text)) actions.push({ type: 'open_mode', mode: 'grade' });
  if (/এক্সপোর্ট|export|সেভ|save/.test(text)) actions.push({ type: 'export_modal', enabled: true });

  if (/নয়ার|noir|সাদাকালো/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'noir' });
  else if (/সিনেমা|cinematic/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'cinematic' });
  else if (/ওয়ার্ম|warm|উষ্ণ/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'warm' });
  else if (/কুল|cool|ঠাণ্ডা/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'cool' });

  if (actions.length === 0) {
    return {
      reply:
        'বলুন যেমন: “অ্যানিমে স্টাইলে হাত মচকে ওয়েভ আর মাথা ঘোরাও”, “একটা বিড়াল আঁকো”, “গাছ আর ঘর আঁকো”, “লাল বল ৬ ফ্রেমে বাউন্স করাও”, বা “৪টা ফ্রেম অ্যাড করো”।',
      actions: [],
      recommendedPrinciples: analyzed?.principles,
      principleReason: analyzed?.reason,
    };
  }

  return {
    reply: `অফলাইন ইঞ্জিন ${actions.length}টি নিখুঁত কাজ আলাদা লেয়ারে করেছে! ${analyzed ? `(${analyzed.reason})` : ''}`,
    actions,
    recommendedPrinciples: analyzed?.principles,
    principleReason: analyzed?.reason,
  };
}
