/* ============ 首页仪表盘 ============ */
import {
  getState, save, getFlexStatus, effectiveGoalMinutes, applyRestDay, snoozeFlex
} from '../store.js';
import {
  icon, esc, todayStr, diffDays, addDays, fmtFullCN, wallpaperCss,
  flexBannerHTML, bindFlexBanner, refresh, go
} from '../utils.js';
import { getImage } from '../db.js';

const PRI_WEIGHT = { P0: 0, P1: 1, P2: 2 };
const PRI_BADGE = { P0: 'red', P1: 'amber', P2: 'gray' };
const PRI_LABEL = { P0: '紧急', P1: '重要', P2: '常规' };

function toggleTask(id) {
  const s = getState();
  const t = s.tasks.find((x) => x.id === id);
  if (!t) return;
  t.done = !t.done;
  t.completedAt = t.done ? new Date().toISOString() : null;
  save();
  refresh();
}

function studyStreak(s, today) {
  let streak = 0;
  const todayLog = s.logs[today];
  let d = todayLog && Number(todayLog.minutes) > 0 ? today : addDays(today, -1);
  for (let i = 0; i < 180; i++) {
    const log = s.logs[d];
    if (log && Number(log.minutes) > 0) {
      streak++;
      d = addDays(d, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function render(root) {
  const s = getState();
  const p = s.profile;
  const today = todayStr();

  const daysLeft = diffDays(today, p.examDate);
  const totalDays = Math.max(1, diffDays(p.startDate, p.examDate));
  const passed = Math.max(0, Math.min(totalDays, diffDays(p.startDate, today)));
  const pct = Math.max(0, Math.min(100, Math.round((passed / totalDays) * 100)));
  const phase = daysLeft > 240 ? '基础巩固期' : daysLeft > 120 ? '强化提升期' : daysLeft > 45 ? '真题冲刺期' : daysLeft > 0 ? '考前冲刺期' : '考后调整';
  const heroBg = p.wallpaper.type === 'custom' ? '' : wallpaperCss(p.wallpaper.id);

  const openTasks = s.tasks
    .filter((t) => !t.done && t.due && t.due <= today)
    .sort((a, b) => (PRI_WEIGHT[a.priority] ?? 9) - (PRI_WEIGHT[b.priority] ?? 9) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const todayDone = s.tasks.filter((t) => t.due === today && t.done).length;
  const todayTotal = openTasks.filter((t) => t.due === today).length + todayDone;

  const log = s.logs[today];
  const minutes = log ? Number(log.minutes) || 0 : 0;
  const goal = effectiveGoalMinutes(s, today);
  const streak = studyStreak(s, today);

  const dueWrongs = s.wrongs
    .filter((w) => w.nextReview && w.nextReview <= today)
    .sort((a, b) => (a.nextReview < b.nextReview ? -1 : 1));

  const flex = getFlexStatus(s, today);
  const flexHTML = flexBannerHTML(flex, p);
  const recentK = [...s.knowledge]
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    .slice(0, 3);

  const heroHtml = `
    <section class="hero" id="hero" style="${heroBg ? `background-image:${heroBg};` : ''}">
      <div class="hero-top">
        <div class="hero-school">${icon('school')}<span>${esc(p.school)} · ${esc(p.major)}</span></div>
        <button class="hero-edit" type="button" data-go="settings" aria-label="修改学校与壁纸" title="修改学校与壁纸">${icon('edit')}</button>
      </div>
      <div class="hero-main">
        <div class="hero-days">
          <span class="hero-num">${daysLeft > 0 ? daysLeft : daysLeft === 0 ? '0' : '—'}</span>
          <span class="hero-unit">${daysLeft > 0 ? '天后考研' : daysLeft === 0 ? '今天考研，稳住！' : '考研已结束'}</span>
          <span class="hero-phase">${phase}</span>
        </div>
        <div class="hero-major">考试日期 ${fmtFullCN(p.examDate)} · 倒计时按本机日期计算</div>
      </div>
      <div class="hero-bottom">
        <div class="hero-progress"><div class="hero-progress-fill" style="width:${pct}%"></div></div>
        <div class="hero-progress-meta"><span>备考进度 ${pct}%</span><span>已备考 ${passed} 天 / 共 ${totalDays} 天</span></div>
      </div>
    </section>`;

  const statsHtml = `
    <div class="stat-grid section">
      <div class="stat">
        <div class="stat-label">今日任务</div>
        <div class="stat-value">${todayDone}<small>/${todayTotal}</small></div>
      </div>
      <div class="stat primary">
        <div class="stat-label">今日学习</div>
        <div class="stat-value">${minutes}<small>/${goal}分</small></div>
      </div>
      <div class="stat success">
        <div class="stat-label">连续学习</div>
        <div class="stat-value">${streak}<small>天</small></div>
      </div>
      <div class="stat ${dueWrongs.length ? 'danger' : ''}">
        <div class="stat-label">待复习错题</div>
        <div class="stat-value">${dueWrongs.length}<small>题</small></div>
      </div>
    </div>`;

  const flexSection = flexHTML ? `<div class="section">${flexHTML}</div>` : '';

  const taskRows = openTasks.slice(0, 5).map((t) => `
    <div class="task-item">
      <button class="task-check" type="button" data-task-done="${esc(t.id)}" aria-label="完成任务">${icon('check')}</button>
      <div class="task-body">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-meta">
          <span class="badge blue">${esc(t.subject)}</span>
          <span class="badge ${PRI_BADGE[t.priority] || 'gray'}">${PRI_LABEL[t.priority] || t.priority}</span>
          ${t.due < today ? `<span class="badge red">逾期 ${diffDays(t.due, today)} 天</span>` : `<span class="badge amber">今天截止</span>`}
        </div>
      </div>
    </div>`).join('');

  const tasksHtml = `
    <section class="card section">
      <div class="card-title">
        <h2>${icon('plan')}今日任务</h2>
        <button class="link-btn" type="button" data-go="plan">全部任务${icon('chevronRight')}</button>
      </div>
      ${openTasks.length ? `<div class="task-list">${taskRows}</div>` : `<div class="empty-inline">今天没有待办任务，去计划页添加，或者给自己放个小假。</div>`}
      ${openTasks.length > 5 ? `<div class="empty-inline">还有 ${openTasks.length - 5} 条未完成，去计划页查看全部</div>` : ''}
    </section>`;

  const wrongRows = dueWrongs.slice(0, 3).map((w) => `
    <div class="task-item">
      <div class="task-body">
        <div class="task-title">${esc(w.question)}</div>
        <div class="task-meta">
          <span class="badge blue">${esc(w.subject)}</span>
          ${w.chapter ? `<span class="badge gray">${esc(w.chapter)}</span>` : ''}
          <span class="badge red">${w.nextReview === today ? '今天到期' : `已逾期 ${diffDays(w.nextReview, today)} 天`}</span>
        </div>
      </div>
    </div>`).join('');

  const wrongHtml = `
    <section class="card section">
      <div class="card-title">
        <h2>${icon('book')}今日该重做的错题</h2>
        <button class="link-btn" type="button" data-go="wrong">去错题本${icon('chevronRight')}</button>
      </div>
      ${dueWrongs.length ? `<div class="task-list">${wrongRows}</div>` : `<div class="empty-inline">今天没有到期错题，保持节奏。</div>`}
    </section>`;

  const kRows = recentK.map((k) => `
    <div class="task-item">
      <div class="task-body">
        <div class="task-title">${k.starred ? '★ ' : ''}${esc(k.title)}</div>
        <div class="task-meta">
          <span class="badge blue">${esc(k.subject)}</span>
          ${k.chapter ? `<span class="badge gray">${esc(k.chapter)}</span>` : ''}
        </div>
      </div>
    </div>`).join('');

  const knowledgeHtml = `
    <section class="card section">
      <div class="card-title">
        <h2>${icon('knowledge')}最近知识点</h2>
        <button class="link-btn" type="button" data-go="knowledge">全部知识点${icon('chevronRight')}</button>
      </div>
      ${recentK.length ? `<div class="task-list">${kRows}</div>` : `<div class="empty-inline">还没有知识点，去记下今天最有价值的一条。</div>`}
    </section>`;

  root.innerHTML = `${heroHtml}${statsHtml}${flexSection}${tasksHtml}${wrongHtml}${knowledgeHtml}`;

  // 自定义壁纸
  if (p.wallpaper.type === 'custom') {
    getImage('wallpaper').then((src) => {
      const hero = root.querySelector('#hero');
      if (src && hero) hero.style.backgroundImage = `url("${src}")`;
    });
  }

  root.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => go(el.dataset.go));
  });
  root.querySelectorAll('[data-task-done]').forEach((el) => {
    el.addEventListener('click', () => toggleTask(el.dataset.taskDone));
  });
  bindFlexBanner(root, { applyRestDay, snoozeFlex });
}
