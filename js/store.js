/* ============ 数据层：localStorage 结构化数据 + 业务规则 ============ */
import { uid, todayStr, addDays, diffDays } from './utils.js';
import { clearImages, putImage } from './db.js';

const KEY = 'kyb:data:v1';

export const INTERVAL_STAGES = [3, 5, 7, 10, 14, 21, 30];
export const WRONG_REASONS = ['概念不清', '计算失误', '审题漏条件', '记错公式/定义', '思路卡壳', '时间不够', '其他'];
export const STATUS_OPTIONS = ['未掌握', '模糊', '已掌握'];
export const PRIORITY_LABEL = { P0: '紧急', P1: '重要', P2: '常规' };

export function defaultState() {
  return {
    meta: { version: 1, createdAt: new Date().toISOString() },
    profile: {
      school: '目标院校',
      major: '机械工程',
      examDate: '2027-12-18',
      startDate: todayStr(),
      dailyGoalMinutes: 360,
      subjects: ['数学二', '英语二', '政治', '机械原理'],
      wallpaper: { type: 'preset', id: 'dawn' },
      flex: { highScore: 4, triggerDays: 3 }
    },
    tasks: [],
    wrongs: [],
    knowledge: [],
    logs: {},
    restDays: {},
    snoozed: {}
  };
}

function mergeDefaults(parsed) {
  const base = defaultState();
  const p = parsed && typeof parsed === 'object' ? parsed : {};
  const profile = p.profile && typeof p.profile === 'object' ? p.profile : {};
  return {
    ...base,
    ...p,
    meta: { ...base.meta, ...(p.meta || {}) },
    profile: {
      ...base.profile,
      ...profile,
      subjects: Array.isArray(profile.subjects) && profile.subjects.length ? profile.subjects : base.profile.subjects,
      wallpaper: { ...base.profile.wallpaper, ...(profile.wallpaper || {}) },
      flex: { ...base.profile.flex, ...(profile.flex || {}) }
    },
    tasks: Array.isArray(p.tasks) ? p.tasks : [],
    wrongs: Array.isArray(p.wrongs) ? p.wrongs : [],
    knowledge: Array.isArray(p.knowledge) ? p.knowledge : [],
    logs: p.logs && typeof p.logs === 'object' ? p.logs : {},
    restDays: p.restDays && typeof p.restDays === 'object' ? p.restDays : {},
    snoozed: p.snoozed && typeof p.snoozed === 'object' ? p.snoozed : {}
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return mergeDefaults(JSON.parse(raw));
  } catch (err) {
    console.warn('读取本地数据失败，使用默认数据', err);
    return defaultState();
  }
}

let state = load();

export function getState() {
  return state;
}

export function save() {
  state.meta.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('保存本地数据失败', err);
  }
}

export function replaceState(next) {
  state = mergeDefaults(next);
  save();
}

export function resetAll() {
  state = defaultState();
  save();
}

/* 科目选项：预置科目 + 历史记录里出现过的科目 */
export function allSubjects() {
  const set = new Set(state.profile.subjects);
  state.tasks.forEach((t) => t.subject && set.add(t.subject));
  state.wrongs.forEach((w) => w.subject && set.add(w.subject));
  state.knowledge.forEach((k) => k.subject && set.add(k.subject));
  return [...set];
}

/* ============ 灵活学习：连续高强度检测 ============ */
export function getFlexStatus(s = state, today = todayStr()) {
  const { highScore, triggerDays } = s.profile.flex;
  let d = today;
  let streak = 0;
  if (!s.logs[today]) d = addDays(today, -1);
  // 最多向前回看 60 天，防止异常数据死循环
  for (let i = 0; i < 60; i++) {
    const log = s.logs[d];
    if (log && Number(log.intensity) >= highScore) {
      streak++;
      d = addDays(d, -1);
    } else {
      break;
    }
  }
  const isRestDay = !!s.restDays[today];
  const snoozed = !!s.snoozed[today];
  const suggest = streak >= triggerDays && !isRestDay && !snoozed;
  const backoff = Math.max(1, Math.min(3, streak - triggerDays + 1));
  return {
    streak,
    highScore,
    triggerDays,
    isRestDay,
    snoozed,
    suggest,
    backoff,
    restInfo: s.restDays[today] || null
  };
}

export function effectiveGoalMinutes(s = state, today = todayStr()) {
  const base = Number(s.profile.dailyGoalMinutes) || 360;
  return s.restDays[today] ? Math.round(base * 0.6) : base;
}

/* 启用归纳复习日：生成复盘任务 + 顺延逾期/今日未完成任务 */
export function applyRestDay() {
  const today = todayStr();
  const status = getFlexStatus(state, today);
  const backoff = status.backoff;
  let postponed = 0;
  state.tasks.forEach((t) => {
    if (!t.done && t.due && t.due <= today) {
      t.due = addDays(t.due, backoff);
      postponed++;
    }
  });
  const hasReview = state.tasks.some((t) => t.flexReview && t.due === today);
  if (!hasReview) {
    state.tasks.push({
      id: uid('task'),
      title: '归纳复习：回看错题本与知识点框架',
      subject: '综合',
      priority: 'P1',
      due: today,
      done: false,
      note: '灵活学习日自动生成：降低强度，重在归纳',
      flexReview: true,
      createdAt: new Date().toISOString()
    });
  }
  state.restDays[today] = { backoff, postponed, createdAt: new Date().toISOString() };
  delete state.snoozed[today];
  save();
  return { backoff, postponed, streak: status.streak };
}

export function snoozeFlex() {
  const today = todayStr();
  state.snoozed[today] = true;
  save();
}

/* ============ 错题复习规则 ============ */
export function reviewWrong(id, ok) {
  const w = state.wrongs.find((x) => x.id === id);
  if (!w) return null;
  const today = todayStr();
  w.reviewCount = (w.reviewCount || 0) + 1;
  w.lastReviewedAt = today;
  if (ok) {
    w.streak = (w.streak || 0) + 1;
    const idx = Math.min(w.streak, INTERVAL_STAGES.length - 1);
    w.nextReview = addDays(today, INTERVAL_STAGES[idx]);
    w.status = w.streak >= 3 ? '已掌握' : '模糊';
  } else {
    w.recurrence = (w.recurrence || 0) + 1;
    w.streak = 0;
    w.status = '未掌握';
    w.nextReview = addDays(today, INTERVAL_STAGES[0]);
    if (w.recurrence >= 3) w.permanent = true;
  }
  save();
  return w;
}

/* ============ 备份导出 / 导入 ============ */
export function buildBackupPayload(images = {}) {
  return {
    app: 'kaoyan-workbench',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
    images
  };
}

export async function restoreBackupPayload(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'kaoyan-workbench' || !obj.data) {
    throw new Error('备份文件格式不正确');
  }
  state = mergeDefaults(obj.data);
  save();
  await clearImages();
  const images = obj.images && typeof obj.images === 'object' ? obj.images : {};
  for (const [key, dataUrl] of Object.entries(images)) {
    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
      await putImage(key, dataUrl);
    }
  }
}

/* ============ 示例数据（方便快速体验完整功能） ============ */
export function loadDemoData() {
  const today = todayStr();
  const now = new Date().toISOString();
  const subjects = state.profile.subjects.length ? state.profile.subjects : ['数学二', '英语二', '政治', '机械原理'];
  const pick = (i) => subjects[i % subjects.length];

  const tasks = [
    { id: uid('task'), title: '高数·多元函数微分错题重做', subject: pick(0), priority: 'P0', due: addDays(today, -1), done: false, note: '', createdAt: now },
    { id: uid('task'), title: '英语真题阅读 2 篇 + 精读生词', subject: pick(1), priority: 'P1', due: today, done: false, note: '', createdAt: now },
    { id: uid('task'), title: '机械原理·机构自由度计算专项', subject: pick(3), priority: 'P1', due: today, done: false, note: '', createdAt: now },
    { id: uid('task'), title: '政治·马原唯物辩证法框架梳理', subject: pick(2), priority: 'P2', due: addDays(today, 1), done: false, note: '', createdAt: now },
    { id: uid('task'), title: '线代·特征值与相似对角化复习', subject: pick(0), priority: 'P2', due: addDays(today, 2), done: false, note: '', createdAt: now },
    { id: uid('task'), title: '英语小作文模板默写 1 篇', subject: pick(1), priority: 'P2', due: addDays(today, 3), done: true, completedAt: now, note: '', createdAt: now }
  ];

  const wrongs = [
    {
      id: uid('wrong'), subject: pick(0), chapter: '高数-中值定理', question: '证明题：设 f(x) 在 [0,1] 上连续，(0,1) 内可导，f(0)=0，f(1)=1，证明存在 ξ 使 f\'(ξ)=1。',
      reasons: ['思路卡壳', '概念不清'], keyStep: '构造辅助函数 g(x)=f(x)-x，验证 g(0)=g(1)=0 后用罗尔定理。',
      imageKey: null, status: '未掌握', recurrence: 0, streak: 0, reviewCount: 0,
      nextReview: today, permanent: false, createdAt: now, lastReviewedAt: null
    },
    {
      id: uid('wrong'), subject: pick(3), chapter: '机械原理-机构自由度', question: '计算平面机构自由度时，局部自由度与虚约束各怎么判断？',
      reasons: ['计算失误'], keyStep: '先找复合铰链，再剔除局部自由度，最后把虚约束构件去掉后再代公式 F=3n-2PL-PH。',
      imageKey: null, status: '模糊', recurrence: 1, streak: 1, reviewCount: 2,
      nextReview: addDays(today, 2), permanent: false, createdAt: now, lastReviewedAt: addDays(today, -2)
    },
    {
      id: uid('wrong'), subject: pick(1), chapter: '英语-长难句', question: '阅读推理题：定语从句嵌套后置定语，题干定位句读不懂导致选错。',
      reasons: ['审题漏条件', '时间不够'], keyStep: '先找主谓宾骨架，从句用括号括起来，再判断作者态度词。',
      imageKey: null, status: '已掌握', recurrence: 2, streak: 3, reviewCount: 5,
      nextReview: addDays(today, 7), permanent: false, createdAt: now, lastReviewedAt: today
    },
    {
      id: uid('wrong'), subject: pick(0), chapter: '线代-矩阵相似', question: '矩阵相似与合同的判定条件容易混：什么时候只看特征值？',
      reasons: ['记错公式/定义'], keyStep: '相似看特征值/迹/行列式/秩；实对称矩阵合同看正负惯性指数，别把两者条件串了。',
      imageKey: null, status: '未掌握', recurrence: 3, streak: 0, reviewCount: 6,
      nextReview: addDays(today, 3), permanent: true, createdAt: now, lastReviewedAt: addDays(today, -1)
    }
  ];

  const knowledge = [
    { id: uid('k'), subject: pick(0), chapter: '高数-微分中值定理', title: '罗尔定理的三大使用信号', content: '1. 题目出现 f(a)=f(b)，先想罗尔；\n2. 结论含 f\'(ξ)=0 或 f\'(ξ)+g\'(ξ)f(ξ)=0，构造 e^{g(x)}f(x)；\n3. 要出现 f\'(ξ)=k，先构造 f(x)-kx。', starred: true, createdAt: now, updatedAt: now },
    { id: uid('k'), subject: pick(3), chapter: '机械原理-平面机构自由度', title: '自由度计算三步避坑', content: '① 找复合铰链：m 个构件汇交 → m-1 个转动副；\n② 局部自由度（滚子）不计入 F；\n③ 虚约束先剔除再代 F=3n-2PL-PH。', starred: true, createdAt: now, updatedAt: now },
    { id: uid('k'), subject: pick(1), chapter: '英语-作文', title: '图画作文第二段衔接句', content: 'The picture vividly conveys a thought-provoking message that...\nWhat lies behind the phenomenon deserves our careful reflection.', starred: false, createdAt: now, updatedAt: now },
    { id: uid('k'), subject: pick(2), chapter: '马原-辩证法', title: '矛盾的普遍性与特殊性', content: '共性寓于个性之中，个性是共性的具体表现；方法论：具体问题具体分析。', starred: false, createdAt: now, updatedAt: now }
  ];

  const logs = {};
  logs[addDays(today, -4)] = { minutes: 380, intensity: 3, note: '正常节奏' };
  logs[addDays(today, -3)] = { minutes: 480, intensity: 4, note: '高数强化' };
  logs[addDays(today, -2)] = { minutes: 520, intensity: 5, note: '赶专业课进度，有点硬撑' };
  logs[addDays(today, -1)] = { minutes: 500, intensity: 4, note: '做完两套阅读' };

  state.tasks = tasks;
  state.wrongs = wrongs;
  state.knowledge = knowledge;
  state.logs = logs;
  state.restDays = {};
  state.snoozed = {};
  // 让示例中的科目都在科目列表里可见
  const merged = new Set([...state.profile.subjects, ...subjects]);
  state.profile.subjects = [...merged];
  save();
}

/* 便捷：距离考试的参考天数（供其他模块复用） */
export function daysUntilExam(s = state) {
  return diffDays(todayStr(), s.profile.examDate);
}
