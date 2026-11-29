import type { ModuleId, SceneId } from './types';
export { ACTION_COPY } from './action-copy';
export { TEMPLE_COPY, TEMPLE_LAYERS } from './temple-copy';
export {
  UI_COPY,
  FILTERS,
  FAVORITE_TABS,
  FEEDBACK_KINDS,
  WEEKDAYS,
  PREFERENCE_OPTIONS,
  SETTINGS_COPY,
} from './ui-copy';

export function formatCopy(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) =>
    String(values[key] ?? match),
  );
}
export const HINTS = [
  '写代码',
  '读论文',
  '午睡',
  '哄宝宝睡',
  '有点累',
  '想放空',
] as const;
export const GOALS = [
  ['focus', '专注工作'],
  ['deep', '写代码、读论文'],
  ['relax', '放松一下'],
  ['sleep', '入睡'],
  ['recovery', '运动后恢复'],
  ['temple', '听山寺的清晨'],
  ['cradle', '哄宝宝睡'],
  ['wobble', '陪孩子玩'],
] as const;
export const PHASES = [
  ['晨间', '05–11', '渐渐醒来', '节奏稍快，音色更亮'],
  ['午后', '11–17', '平稳输出', '标准速度和亮度'],
  ['傍晚', '17–22', '慢慢放下', '节奏放慢，高频收一点'],
  ['深夜', '22–05', '沉入安静', '最慢最暗，适合入睡'],
] as const;
export const LAYERS = [
  ['amb', '环境', '雨声、海浪、风'],
  ['harm', '和声', '长音和和弦'],
  ['mel', '旋律', '拨弦、八音盒、风铃'],
  ['bass', '低音', '根音和弹跳低音'],
] as const;
/** Soundscapes with nothing on the ambient layer: their mixer leaves that slider out. */
export const NO_AMBIENT: readonly ModuleId[] = ['focus', 'deep', 'cradle'];
export const FB_REASONS = [
  ['loud', '太吵'],
  ['plain', '太单调'],
  ['busy', '音符太多'],
  ['fast', '节奏太快'],
  ['dark', '太闷'],
  ['good', '正合适'],
] as const;
export const INTENT_RULES: readonly (readonly [ModuleId, RegExp])[] = [
  ['cradle', /哄|宝宝|孩子睡|婴儿|摇篮|lullaby|baby/i],
  ['wobble', /玩|开心|无聊|小孩|画画|涂鸦|fun|play/i],
  ['sleep', /睡|失眠|躺|sleep|bed/i],
  ['deep', /代码|编程|写|论文|debug|考试|复习|作业|code|deep/i],
  ['temple', /寺|晨钟|钟声|敲钟|早课|诵经|念经|念佛|心经|禅|temple|monk/i],
  ['recovery', /累|恢复|运动|跑步|健身|午休|疲|recover/i],
  ['relax', /休息|放松|冥想|散步|茶|放空|发呆|焦虑|紧张|relax/i],
  ['focus', /读|学习|工作|看书|阅读|背|focus|study|work/i],
];
export const SCENE_RULES: readonly (readonly [SceneId, RegExp])[] = [
  ['nap', /午睡/],
  ['pomo', /番茄/],
  ['bed', /睡前/],
  ['calm', /冥想/],
  ['baby', /哄睡/],
];
export const COPY = {
  'splash.tagline': '按你此刻在做的事，实时合成 / 帮你专注、放松和入睡的声音',
  'home.lead':
    '声音在浏览器里实时合成，会跟着一天的时间变化：早上更亮，夜里更沉。',
  'home.ask.placeholder': '此刻在做什么？',
  'ask.matched': '为「{q}」选了：{name}',
  'ask.fallback': '没认出「{q}」，先用「专注」',
  'player.meta.cradle': '第 {no} 首 · {key} · {bpm} BPM',
  'player.meta': '#{no} · {key} · {bpm} BPM',
  'player.meta.empty': '点播放后实时生成',
  'status.timer': '{state} · 定时剩 {mm:ss}',
  'status.scene': '{state} · {scene} 第 {i}/{n} 段 · 剩 {mm:ss}',
  'toast.regen.cradle': '写好了第 {no} 首',
  'toast.regen': '换了一段新的变奏',
  'toast.fav.add.cradle': '收藏了第 {no} 首',
  'toast.fav.add': '收藏了 {name} #{no}',
  'toast.fav.remove': '已取消收藏',
  'toast.wisdom.saved': '收进了小道理',
  'toast.wisdom.dup': '这句已经收藏过了',
  'toast.timer.set': '播放 {n} 分钟后淡出',
  'toast.timer.off': '已关闭定时',
  'toast.timer.end': '定时到了，声音正在淡出',
  'toast.wake.start': '快到点了，换成明亮一点的声音',
  'toast.scene.start': '开始「{scene}」，共 {n} 分钟',
  'toast.scene.step': '{scene}：换到「{name}」',
  'toast.scene.end': '「{scene}」结束了',
  'toast.scene.exit': '已退出场景',
  'toast.scene.exitTimer': '已退出场景，改为定时',
  'toast.feedback': '记下了，下一段会参考',
  'toast.interrupted': '声音被系统打断了，点播放继续',
  'toast.noAudio': '这个浏览器不支持网页音频',
  'toast.export.ok': '已复制到剪贴板',
  'toast.export.fail': '浏览器不允许访问剪贴板',
  'toast.cleared': '本地数据已清除',
  'toast.undo': '已移除 · 撤销',
};
export const PHASE_DATA = {
  morning: {
    id: 'morning',
    i: 0,
    zh: '晨间',
    line: '渐渐醒来',
    greet: '早上好',
    tempo: 1.06,
    bright: 1.25,
  },
  afternoon: {
    id: 'afternoon',
    i: 1,
    zh: '午后',
    line: '平稳输出',
    greet: '下午好',
    tempo: 1,
    bright: 1.1,
  },
  evening: {
    id: 'evening',
    i: 2,
    zh: '傍晚',
    line: '慢慢放下',
    greet: '晚上好',
    tempo: 0.92,
    bright: 0.9,
  },
  night: {
    id: 'night',
    i: 3,
    zh: '深夜',
    line: '沉入安静',
    greet: '夜深了',
    tempo: 0.84,
    bright: 0.75,
  },
} as const;
