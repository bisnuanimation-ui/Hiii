import {
  ActivePrinciple,
  DirectorAction,
  DirectorBlockStep,
  DirectorResponse,
  DirectorShapeType,
  DirectorVectorPath,
} from '../types/studio';
import { analyzePromptForPrinciples } from './principleAnalyzer';

function buildCustomVectorProp(text: string, color?: string): DirectorVectorPath[] | null {
  // Rocket
  if (/রকেট|rocket|spaceship|মহাকাশ/.test(text)) {
    const body = color || '#E2E8F0';
    return [
      { points: [[0.44, 0.56], [0.5, 0.24], [0.56, 0.56]], fill: body, stroke: '#1E293B', width: 4, closed: true, smooth: true },
      { points: [[0.44, 0.48], [0.36, 0.62], [0.44, 0.58]], fill: '#EF4444', stroke: '#1E293B', width: 3.5, closed: true },
      { points: [[0.56, 0.48], [0.64, 0.62], [0.56, 0.58]], fill: '#EF4444', stroke: '#1E293B', width: 3.5, closed: true },
      { points: [[0.47, 0.57], [0.5, 0.72], [0.53, 0.57]], fill: '#F97316', stroke: '#FACC15', width: 3, closed: true, smooth: true },
      { points: [[0.475, 0.41], [0.5, 0.37], [0.525, 0.41], [0.5, 0.45]], fill: '#38BDF8', stroke: '#1E293B', width: 3, closed: true, smooth: true },
    ];
  }
  // Fish
  if (/মাছ|fish|shark|তিমি|whale/.test(text)) {
    const body = color || '#38BDF8';
    return [
      { points: [[0.3, 0.52], [0.48, 0.38], [0.66, 0.52], [0.48, 0.66]], fill: body, stroke: '#0F172A', width: 4, closed: true, smooth: true },
      { points: [[0.64, 0.52], [0.76, 0.4], [0.73, 0.52], [0.76, 0.64]], fill: '#0284C7', stroke: '#0F172A', width: 3.5, closed: true },
      { points: [[0.46, 0.4], [0.52, 0.31], [0.58, 0.42]], fill: '#FACC15', stroke: '#0F172A', width: 3, closed: true },
      { points: [[0.36, 0.49], [0.38, 0.49]], stroke: '#0F172A', width: 7, closed: false },
    ];
  }
  // Boat / ship
  if (/নৌকা|boat|ship|জাহাজ/.test(text)) {
    return [
      { points: [[0.24, 0.62], [0.76, 0.62], [0.66, 0.74], [0.34, 0.74]], fill: color || '#92400E', stroke: '#1C1917', width: 4, closed: true },
      { points: [[0.5, 0.62], [0.5, 0.3]], stroke: '#1C1917', width: 6, closed: false },
      { points: [[0.5, 0.32], [0.72, 0.56], [0.5, 0.56]], fill: '#FFFFFF', stroke: '#334155', width: 3.5, closed: true, smooth: true },
      { points: [[0.1, 0.76], [0.35, 0.73], [0.6, 0.77], [0.9, 0.74], [0.9, 0.88], [0.1, 0.88]], fill: '#0EA5E9', stroke: '#0284C7', width: 3, closed: true, smooth: true },
    ];
  }
  // Flower
  if (/ফুল|flower|rose|পদ্ম/.test(text)) {
    const petal = color || '#EC4899';
    return [
      { points: [[0.5, 0.5], [0.5, 0.82]], stroke: '#16A34A', width: 6, closed: false },
      { points: [[0.5, 0.66], [0.4, 0.6], [0.42, 0.7]], fill: '#22C55E', stroke: '#14532D', width: 3, closed: true, smooth: true },
      { points: [[0.5, 0.3], [0.58, 0.38], [0.62, 0.48], [0.54, 0.56], [0.46, 0.56], [0.38, 0.48], [0.42, 0.38]], fill: petal, stroke: '#831843', width: 3.5, closed: true, smooth: true },
      { points: [[0.47, 0.44], [0.53, 0.44], [0.53, 0.5], [0.47, 0.5]], fill: '#FACC15', stroke: '#92400E', width: 3, closed: true, smooth: true },
    ];
  }
  // Butterfly
  if (/প্রজাপতি|butterfly/.test(text)) {
    const wing = color || '#A855F7';
    return [
      { points: [[0.5, 0.5], [0.32, 0.34], [0.28, 0.5], [0.4, 0.56]], fill: wing, stroke: '#1E1B4B', width: 3.5, closed: true, smooth: true },
      { points: [[0.5, 0.5], [0.68, 0.34], [0.72, 0.5], [0.6, 0.56]], fill: wing, stroke: '#1E1B4B', width: 3.5, closed: true, smooth: true },
      { points: [[0.5, 0.52], [0.36, 0.6], [0.39, 0.72], [0.48, 0.64]], fill: '#F472B6', stroke: '#1E1B4B', width: 3, closed: true, smooth: true },
      { points: [[0.5, 0.52], [0.64, 0.6], [0.61, 0.72], [0.52, 0.64]], fill: '#F472B6', stroke: '#1E1B4B', width: 3, closed: true, smooth: true },
      { points: [[0.5, 0.38], [0.5, 0.66]], stroke: '#0F172A', width: 6, closed: false },
    ];
  }
  // Moon & stars night sky
  if (/চাঁদ|moon|রাত|night/.test(text)) {
    return [
      { points: [[0.62, 0.22], [0.5, 0.28], [0.5, 0.42], [0.62, 0.48], [0.56, 0.4], [0.56, 0.3]], fill: '#FDE047', stroke: '#A16207', width: 3.5, closed: true, smooth: true },
    ];
  }
  // Mountain
  if (/পাহাড়|পাহাড়|mountain|hill/.test(text)) {
    return [
      { points: [[0.08, 0.82], [0.34, 0.34], [0.6, 0.82]], fill: '#475569', stroke: '#0F172A', width: 4, closed: true },
      { points: [[0.38, 0.82], [0.68, 0.28], [0.94, 0.82]], fill: '#334155', stroke: '#0F172A', width: 4, closed: true },
      { points: [[0.6, 0.42], [0.68, 0.28], [0.76, 0.42], [0.7, 0.39], [0.65, 0.43]], fill: '#F8FAFC', stroke: '#94A3B8', width: 2.5, closed: true },
    ];
  }
  // Fire / flame
  if (/আগুন|fire|flame/.test(text)) {
    return [
      { points: [[0.5, 0.76], [0.34, 0.6], [0.42, 0.4], [0.5, 0.22], [0.6, 0.42], [0.66, 0.6]], fill: '#F97316', stroke: '#9A3412', width: 3.5, closed: true, smooth: true },
      { points: [[0.5, 0.72], [0.42, 0.6], [0.5, 0.38], [0.58, 0.6]], fill: '#FACC15', stroke: '#EA580C', width: 2.5, closed: true, smooth: true },
    ];
  }
  // Robot
  if (/রোবট|robot|mech/.test(text)) {
    const body = color || '#64748B';
    return [
      { points: [[0.4, 0.26], [0.6, 0.26], [0.6, 0.42], [0.4, 0.42]], fill: body, stroke: '#0F172A', width: 4, closed: true },
      { points: [[0.43, 0.33], [0.47, 0.33]], stroke: '#38BDF8', width: 8, closed: false },
      { points: [[0.53, 0.33], [0.57, 0.33]], stroke: '#38BDF8', width: 8, closed: false },
      { points: [[0.37, 0.44], [0.63, 0.44], [0.63, 0.68], [0.37, 0.68]], fill: body, stroke: '#0F172A', width: 4, closed: true },
      { points: [[0.42, 0.68], [0.42, 0.84]], stroke: '#0F172A', width: 10, closed: false },
      { points: [[0.58, 0.68], [0.58, 0.84]], stroke: '#0F172A', width: 10, closed: false },
    ];
  }
  // Sword / katana
  if (/তলোয়ার|তলোয়ার|sword|katana|blade/.test(text)) {
    return [
      { points: [[0.24, 0.72], [0.74, 0.26], [0.78, 0.22], [0.7, 0.32], [0.28, 0.76]], fill: '#E2E8F0', stroke: '#0F172A', width: 3.5, closed: true },
      { points: [[0.24, 0.64], [0.36, 0.76]], stroke: '#F59E0B', width: 9, closed: false },
      { points: [[0.14, 0.84], [0.26, 0.72]], stroke: '#7F1D1D', width: 10, closed: false },
    ];
  }
  return null;
}

/**
 * Enhanced Offline Bengali / Banglish / English AI Director.
 * Always builds real artwork + multi-frame animations for open-ended commands,
 * never dead-ending on preset actions only!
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

  const bnToEn = text.replace(/[০-৯]/g, (d) =>
    String('০১২৩৪৫৬৭৮৯'.indexOf(d))
  );
  const numMatch = bnToEn.match(/\d+/);
  const num = numMatch ? Math.max(1, Math.min(24, Number(numMatch[0]))) : undefined;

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

  const wantsAnime =
    /অ্যানিমে|এনিমে|anime|পেন্সিল|pencil|genga|douga|হাত মচ|মচকে|বাঁকা|কব্জি|wrist|ওয়েভ|wave|মাথা ঘোর|head turn|ঘুষি|punch|নাচ|dance|ফাইট|fight|লড়াই|লড়াই/.test(
      text
    );
  if (wantsAnime) {
    let animeMotion: 'wave_turn' | 'head_turn' | 'wrist_bend' | 'punch' | 'jump' | 'walk' | 'dance' =
      'wave_turn';
    if (/ঘুষি|punch|hit|fight|লড়াই|লড়াই/.test(text)) animeMotion = 'punch';
    else if (/মচ|বাঁকা|কব্জি|wrist|bend/.test(text)) animeMotion = 'wrist_bend';
    else if (/মাথা|head/.test(text) && !/হাত|ওয়েভ|wave/.test(text)) animeMotion = 'head_turn';
    else if (/লাফ|জাম্প|jump/.test(text)) animeMotion = 'jump';
    else if (/নাচ|dance/.test(text)) animeMotion = 'dance';
    else if (/হাঁট|walk|দৌড়|দৌড়|run/.test(text)) animeMotion = 'walk';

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

  // Custom vector subjects (rocket, fish, boat, flower, butterfly, moon, mountain, fire, robot, sword)
  const customPaths = buildCustomVectorProp(text, color);
  if (customPaths && !wantsAnime) {
    actions.push({ type: 'draw_vector', paths: customPaths });
  }

  // Rich cel-shaded studio illustration shapes
  const shapes: Array<[RegExp, DirectorShapeType, number, number, number, string]> = [
    [/মাটি|ground|floor|ঘাস|grass/, 'ground', 0.5, 0.82, 0.34, '#22C55E'],
    [/সূর্য|sun/, 'sun', 0.8, 0.2, 0.22, '#FACC15'],
    [/মেঘ|cloud/, 'cloud', 0.25, 0.22, 0.28, '#FFFFFF'],
    [/গাছ|tree/, 'tree', 0.22, 0.62, 0.38, '#16A34A'],
    [/ঘর|বাড়ি|বাড়ি|house|home/, 'house', 0.54, 0.64, 0.42, '#F97316'],
    [/বিড়াল|বিড়াল|cat|বিলাই|kitty/, 'cat', 0.5, 0.56, 0.36, '#F59E0B'],
    [/ডগ|ডোগ|কুকুর|dog|puppy|ছানা/, 'dog', 0.5, 0.56, 0.38, '#D97706'],
    [/পাখি|bird/, 'bird', 0.45, 0.34, 0.26, '#38BDF8'],
    [/গাড়ি|গাড়ি|car/, 'car', 0.5, 0.68, 0.42, '#EF4444'],
    [/মানুষ|ছেলে|মেয়ে|মেয়ে|character|hero|বয়|বয়|গার্ল|পোজ/, 'character', 0.5, 0.56, 0.44, '#3B82F6'],
    [/বল|circle|বৃত্ত|ball/, 'circle', 0.5, 0.5, 0.22, '#EF4444'],
    [/তারা|star/, 'star', 0.5, 0.34, 0.2, '#FACC15'],
    [/হার্ট|heart|ভালোবাসা/, 'heart', 0.5, 0.45, 0.24, '#EC4899'],
    [/বাক্স|rect|box|square/, 'rect', 0.5, 0.55, 0.24, '#6366F1'],
    [/ত্রিভুজ|triangle/, 'triangle', 0.5, 0.52, 0.22, '#8B5CF6'],
    [/তীর|arrow/, 'arrow', 0.5, 0.5, 0.26, '#2B7FF7'],
    [/লাইন|line|দাগ/, 'line', 0.5, 0.65, 0.35, '#18181B'],
  ];

  for (const [re, shape, x, y, size, defaultColor] of shapes) {
    if (re.test(text) && !(wantsAnime && shape === 'character')) {
      actions.push({
        type: 'draw_shape',
        shape,
        x,
        y,
        size,
        color: shape === 'cloud' ? defaultColor : color || defaultColor,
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

  const wantsMotion =
    /বাউন্স|bounce|ব্লক|block|জাম্প|jump|লাফ|ডানে|বামে|slide|move|হাঁট|উড়|উড়|fly|সাঁতার|swim|দৌড়|দৌড়|run|ঘোর|spin|অ্যানিমেট|animate|অ্যানিমেশন|animation|চল/.test(
      text
    ) || Boolean(customPaths);

  if (!wantsAnime && wantsMotion) {
    const total = Math.max(4, Math.min(12, num && num >= 4 && num <= 12 ? num : 7));
    const isBounce = /বাউন্স|bounce|জাম্প|jump|লাফ/.test(text);
    const isFly = /উড়|উড়|fly|রকেট|rocket|প্রজাপতি|butterfly|পাখি|bird/.test(text);
    const isSwim = /সাঁতার|swim|মাছ|fish|নৌকা|boat/.test(text);
    const isLeft = /বামে|left/.test(text);
    const isUp = /রকেট|rocket|উপরে|up|চাঁদ|moon/.test(text);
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
      const dx = isUp
        ? Math.sin(t * Math.PI * 2) * 0.04
        : (isLeft ? 1 : -1) * (0.28 - t * 0.56);

      let dy = 0;
      if (isUp) {
        dy = 0.16 - t * 0.36;
      } else if (isBounce) {
        const arcHeight = useArcs ? 0.26 : 0.18;
        dy = -Math.sin(t * Math.PI) * arcHeight + 0.08;
        if (useAnticipation && i === 0) dy = 0.12;
      } else if (isFly || isSwim) {
        dy = -Math.sin(t * Math.PI * 2) * 0.09 - (isFly ? t * 0.06 : 0);
      }

      const scale =
        useSquash && (i === 0 || i === total - 1)
          ? 0.92
          : useSquash && i === Math.floor(total / 2)
            ? 1.08
            : 1;

      steps.push({
        frameIndex: i + 1,
        note: `Frame ${i + 1}`,
        duration: useEase && (i === 0 || i === total - 1) ? 2 : 1,
        dx: Number(dx.toFixed(3)),
        dy: Number(dy.toFixed(3)),
        scale,
      });
    }

    actions.push({ type: 'block_poses', steps });
    actions.push({ type: 'toggle_onion_skin', enabled: true });
    actions.push({ type: 'play_animation', playing: true });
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

  if (/অনিয়ন|অনিয়ন|onion/.test(text)) {
    actions.push({ type: 'toggle_onion_skin', enabled: !/বন্ধ|off/.test(text) });
  }

  if (color && actions.every((a) => a.type !== 'draw_shape' && a.type !== 'draw_vector')) {
    actions.push({ type: 'set_brush', color, size: num && /সাইজ|size/.test(text) ? num : undefined });
  } else if (/সাইজ|size/.test(text) && num) {
    actions.push({ type: 'set_brush', size: Math.min(120, num) });
  }

  if (/নতুন লেয়ার|নতুন লেয়ার|add layer|new layer/.test(text)) actions.push({ type: 'add_layer' });
  if (/ক্লিয়ার|ক্লিয়ার|মুছে ফেলো|clear/.test(text)) actions.push({ type: 'clear_layer' });
  if (/ফ্লিপ|flip/.test(text)) actions.push({ type: 'flip_layer_x' });
  if (/প্রিন্সিপাল|principle/.test(text)) actions.push({ type: 'open_mode', mode: 'principles' });
  if (/গ্রেড|কালার গ্রেড|grade|fx/.test(text)) actions.push({ type: 'open_mode', mode: 'grade' });
  if (/এক্সপোর্ট|export|সেভ|save/.test(text)) actions.push({ type: 'export_modal', enabled: true });

  if (/নয়ার|নয়ার|noir|সাদাকালো/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'noir' });
  else if (/সিনেমা|cinematic/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'cinematic' });
  else if (/ওয়ার্ম|ওয়ার্ম|warm|উষ্ণ/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'warm' });
  else if (/কুল|cool|ঠাণ্ডা/.test(text)) actions.push({ type: 'set_color_grade', gradePreset: 'cool' });

  // Open-ended fallback: NEVER give up with empty actions!
  // Build a clean storyboard banner + smooth multi-frame animated motion so ANY command animates!
  if (actions.length === 0 && rawPrompt.trim().length > 0) {
    const shortLabel = rawPrompt.trim().slice(0, 32);
    const total = Math.max(5, Math.min(10, num && num >= 4 && num <= 10 ? num : 6));
    actions.push({
      type: 'draw_shape',
      shape: 'character',
      x: 0.5,
      y: 0.56,
      size: 0.38,
      color: color || '#3B82F6',
      fill: true,
    });
    actions.push({
      type: 'draw_text',
      text: shortLabel,
      bubbleStyle: 'banner',
      x: 0.5,
      y: 0.16,
      color: '#111827',
      size: 32,
    });
    const steps: DirectorBlockStep[] = Array.from({ length: total }, (_, i) => {
      const t = i / (total - 1);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      return {
        frameIndex: i + 1,
        note: shortLabel,
        duration: i === 0 || i === total - 1 ? 2 : 1,
        dx: Number((-0.18 + ease * 0.36).toFixed(3)),
        dy: Number((-Math.sin(t * Math.PI) * 0.12).toFixed(3)),
        scale: i === Math.floor(total / 2) ? 1.06 : 1,
      };
    });
    actions.push({ type: 'block_poses', steps });
    actions.push({ type: 'toggle_onion_skin', enabled: true });
    actions.push({ type: 'play_animation', playing: true });

    return {
      reply: `অফলাইন ইঞ্জিন “${shortLabel}”-এর জন্য ${total} ফ্রেমের একটি অ্যানিমেশন তৈরি করেছে। আরও নিখুঁত কাস্টম ড্রয়িংয়ের জন্য Admin Panel-এ যেকোনো AI API Key (Gemini/Claude/OpenAI/Plot) অন করে নিন!`,
      actions,
      recommendedPrinciples: analyzed?.principles,
      principleReason: analyzed?.reason,
    };
  }

  return {
    reply: `অফলাইন ইঞ্জিন ${actions.length}টি কাজ আলাদা লেয়ারে করেছে! ${analyzed ? `(${analyzed.reason})` : ''}`,
    actions,
    recommendedPrinciples: analyzed?.principles,
    principleReason: analyzed?.reason,
  };
}
