/* ============ 通用工具：日期、DOM、图标、弹层、提示、图片压缩 ============ */

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-7h6v7"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z"/><path d="M4 17a2 2 0 0 1 2-2h13"/><path d="M8 7h7M8 11h5"/>',
  knowledge: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.6 1 1.4 1 2.5h6c0-1.1.3-1.9 1-2.5A6 6 0 0 0 12 3z"/>',
  flex: '<path d="M3 12h4l2-7 4 14 2-7h6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v5M14 11v5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="6" y="13" width="12" height="8"/><path d="M6 17H3v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6h-3"/>',
  download: '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 16V4"/><path d="m7 8 5-5 5 5"/><path d="M4 20h16"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  camera: '<path d="M4 8a2 2 0 0 1 2-2h1.5l1.2-2h6.6l1.2 2H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 2-2 5 5"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  sparkles: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  school: '<path d="m3 10 9-6 9 6-9 6z"/><path d="M7 12.5V18c2 1.5 8 1.5 10 0v-5.5"/><path d="M21 10v6"/>',
  fire: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-1.5.6-2.8 1.5-3.8.3 1.6 1.3 2.3 2 2.3-.6-3 .5-6 1.5-8.5z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H13a1 1 0 0 1-1-1V9.5A2.5 2.5 0 0 1 14.5 7H18a9 9 0 0 0-6-4z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="6.5" r="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>'
};

export function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* 壁纸预设（与设置页、首页共用） */
export const WALLPAPERS = [
  { id: 'dawn', name: '晨雾蓝', css: 'radial-gradient(circle at 82% 12%, rgba(255,255,255,.42), transparent 42%), linear-gradient(135deg,#3358f4 0%,#2ea7ff 55%,#7ce0ff 100%)' },
  { id: 'aurora', name: '极光夜', css: 'radial-gradient(circle at 15% 15%, rgba(94,234,212,.55), transparent 46%), linear-gradient(135deg,#1e3a8a 0%,#4338ca 48%,#0e7490 100%)' },
  { id: 'dusk', name: '落日橙', css: 'radial-gradient(circle at 80% 15%, rgba(255,230,170,.55), transparent 45%), linear-gradient(135deg,#f97316 0%,#db2777 58%,#4c1d95 100%)' },
  { id: 'forest', name: '森野绿', css: 'radial-gradient(circle at 80% 10%, rgba(190,242,100,.4), transparent 45%), linear-gradient(135deg,#064e3b 0%,#0f766e 55%,#0ea5e9 100%)' },
  { id: 'ink', name: '墨黑金', css: 'radial-gradient(circle at 20% 10%, rgba(250,204,21,.3), transparent 42%), linear-gradient(135deg,#0f172a 0%,#1e293b 55%,#334155 100%)' },
  { id: 'peach', name: '蜜桃粉', css: 'radial-gradient(circle at 80% 12%, rgba(255,255,255,.5), transparent 45%), linear-gradient(135deg,#fb7185 0%,#f97316 100%)' }
];

export function wallpaperCss(id) {
  return (WALLPAPERS.find((w) => w.id === id) || WALLPAPERS[0]).css;
}

/* ---------- 基础 ---------- */
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/* ---------- 日期（全部按本地时区，格式 YYYY-MM-DD） ---------- */
export function dateToStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function todayStr() {
  return dateToStr(new Date());
}
export function parseDate(str) {
  const [y, m, d] = String(str || '').split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}
export function addDays(str, n) {
  const d = parseDate(str);
  d.setDate(d.getDate() + Number(n));
  return dateToStr(d);
}
export function diffDays(from, to) {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86400000);
}
export function isValidDateStr(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return false;
  const d = parseDate(str);
  return dateToStr(d) === str;
}
export function normalizeDateStr(v) {
  if (!v) return '';
  const m = String(v).trim().match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/);
  if (!m) return '';
  const s = `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
  return isValidDateStr(s) ? s : '';
}
const WEEK = '日一二三四五六';
export function fmtDateCN(str) {
  const d = parseDate(str);
  return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}`;
}
export function fmtFullCN(str) {
  const d = parseDate(str);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/* ---------- 刷新 / 导航 ---------- */
export function refresh() {
  document.dispatchEvent(new Event('kyb:refresh'));
}
export function go(route) {
  location.hash = '#/' + route;
}

/* ---------- 提示 ---------- */
export function toast(msg, type = '') {
  const host = document.getElementById('toast-host');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s, transform .25s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 280);
  }, 2300);
}

/* ---------- 弹层 ---------- */
let activeModal = null;

export function openModal({ title, body = '', footer = '', onMount }) {
  closeModal();
  const mask = document.createElement('div');
  mask.className = 'modal-mask';
  mask.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
    <div class="modal-head"><h3>${title}</h3><button class="icon-btn sm plain" type="button" data-close aria-label="关闭">${icon('close')}</button></div>
    <div class="modal-body">${body}</div>
    ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
  </div>`;
  document.getElementById('modal-host').appendChild(mask);

  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    if (mask.parentNode) mask.remove();
    document.removeEventListener('keydown', onKey);
    if (activeModal && activeModal.root === mask) activeModal = null;
  }
  mask.addEventListener('mousedown', (e) => { if (e.target === mask) close(); });
  mask.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  document.addEventListener('keydown', onKey);
  activeModal = { close, root: mask };
  if (onMount) onMount(mask, close);
  return activeModal;
}

export function closeModal() {
  if (activeModal) activeModal.close();
}

export function confirmDialog({ title = '请确认', message = '', okText = '确定', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(v);
    };
    openModal({
      title,
      body: `<p class="modal-text">${message}</p>`,
      footer: `<button class="btn ghost" type="button" data-act="cancel">${cancelText}</button><button class="btn ${danger ? 'danger' : ''}" type="button" data-act="ok">${okText}</button>`,
      onMount(root) {
        root.querySelector('[data-act="cancel"]').addEventListener('click', () => done(false));
        root.querySelector('[data-act="ok"]').addEventListener('click', () => done(true));
        root.addEventListener('mousedown', (e) => {
          if (e.target === root || e.target.closest('[data-close]')) done(false);
        });
      }
    });
  });
}

/* ---------- 图片压缩 ---------- */
export function compressImage(file, maxSize = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) {
      reject(new Error('请选择图片文件'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解析失败'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const scale = Math.min(maxSize / width, maxSize / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- 文件导出 / 复制 ---------- */
export function downloadFile(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/* ---------- 页头（统一带设置入口） ---------- */
export function pageHead({ title, sub = '', actions = '', showSettings = true }) {
  return `<div class="page-head">
    <div>
      <div class="page-title">${title}</div>
      ${sub ? `<div class="page-sub">${sub}</div>` : ''}
    </div>
    <div class="page-head-actions">
      ${actions}
      ${showSettings ? `<a class="icon-btn" href="#/settings" aria-label="设置" title="设置">${icon('settings')}</a>` : ''}
    </div>
  </div>`;
}

/* ---------- 灵活学习提示卡（首页与节奏页共用） ---------- */
export function flexBannerHTML(status, profile) {
  const restGoal = Math.round(profile.dailyGoalMinutes * 0.6);
  if (status.isRestDay) {
    const info = status.restInfo || {};
    return `<div class="flex-banner">
      <div class="fb-icon">${icon('sparkles')}</div>
      <div class="fb-body">
        <div class="fb-title">今日是归纳复习日</div>
        <div class="fb-desc">今天的目标时长降到 ${restGoal} 分钟（平时的 60%）。${info.backoff ? `逾期与今日未完成任务已顺延 ${info.backoff} 天${info.postponed ? `（共 ${info.postponed} 条）` : ''}。` : ''}把错题和知识点框架过一遍，比硬撑更划算。</div>
      </div>
    </div>`;
  }
  if (status.suggest) {
    return `<div class="flex-banner">
      <div class="fb-icon">${icon('sparkles')}</div>
      <div class="fb-body">
        <div class="fb-title">已连续 ${status.streak} 天高强度学习，该降降档了</div>
        <div class="fb-desc">建议今天改成归纳复习日：目标时长降到 ${restGoal} 分钟，逾期和今天未完成的任务自动顺延 ${status.backoff} 天，给大脑留出消化时间。</div>
        <div class="fb-actions">
          <button class="btn sm" type="button" data-act="apply-flex">启用归纳复习日 · 顺延 ${status.backoff} 天</button>
          <button class="btn sm ghost" type="button" data-act="snooze-flex">今天先不用</button>
        </div>
      </div>
    </div>`;
  }
  return '';
}

export function bindFlexBanner(root, storeFns) {
  const applyBtn = root.querySelector('[data-act="apply-flex"]');
  const snoozeBtn = root.querySelector('[data-act="snooze-flex"]');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      const r = storeFns.applyRestDay();
      const extra = r.postponed ? `，顺延 ${r.postponed} 条任务` : '';
      toast(`已切换为归纳复习日${extra}`, 'success');
      refresh();
    });
  }
  if (snoozeBtn) {
    snoozeBtn.addEventListener('click', () => {
      storeFns.snoozeFlex();
      toast('今天不再提示，按自己节奏来');
      refresh();
    });
  }
}
