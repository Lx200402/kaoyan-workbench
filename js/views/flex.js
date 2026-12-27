/* ============ 学习节奏：每日强度记录 + 连续高强度检测 + 归纳复习日 ============ */
import { getState, save, getFlexStatus, effectiveGoalMinutes, applyRestDay, snoozeFlex } from '../store.js';
import {
  icon, esc, todayStr, addDays, fmtDateCN, pageHead, flexBannerHTML, bindFlexBanner, toast, refresh, openModal, clamp
} from '../utils.js';

const INTENSITY_LABELS = { 1: '轻松', 2: '适中', 3: '正常', 4: '高强度', 5: '爆肝' };

function intensityPickerHtml(id, current) {
  return `<div class="intensity-picker" id="${id}">
    ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="intensity-opt ${n >= 4 ? 'high' : ''} ${n === 5 ? 'peak' : ''} ${n === current ? 'active' : ''}" data-score="${n}"><b>${n}</b><span>${INTENSITY_LABELS[n]}</span></button>`).join('')}
  </div>`;
}

function openLogModal(originalDate) {
  const s = getState();
  const today = todayStr();
  const initDate = originalDate || today;
  const cur = originalDate ? (s.logs[originalDate] || { minutes: 0, intensity: 3, note: '' }) : { minutes: '', intensity: 3, note: '' };
  let intensity = clamp(Number(cur.intensity) || 3, 1, 5);
  const body = `
    <form id="log-modal-form">
      <div class="field">
        <label>日期</label>
        <input type="date" id="lm-date" value="${esc(initDate)}" max="${today}">
      </div>
      <div class="field">
        <label>学习时长（分钟）</label>
        <input type="number" id="lm-minutes" min="0" max="1440" step="10" value="${cur.minutes === '' ? '' : Number(cur.minutes) || 0}" placeholder="如 360">
      </div>
      <div class="field">
        <label>强度自评</label>
        ${intensityPickerHtml('lm-intensity', intensity)}
      </div>
      <div class="field">
        <label>备注 <span class="hint">可选</span></label>
        <input type="text" id="lm-note" value="${esc(cur.note || '')}" placeholder="当天状态 / 主要任务" maxlength="80">
      </div>
    </form>`;
  const footer = `<button class="btn ghost" type="button" data-close>取消</button><button class="btn" type="submit" form="log-modal-form">保存记录</button>`;
  openModal({
    title: originalDate ? '编辑学习记录' : '补录学习记录',
    body,
    footer,
    onMount(root, close) {
      root.querySelector('#lm-intensity').addEventListener('click', (e) => {
        const b = e.target.closest('[data-score]');
        if (!b) return;
        intensity = Number(b.dataset.score);
        root.querySelectorAll('#lm-intensity .intensity-opt').forEach((x) => x.classList.toggle('active', x === b));
      });
      root.querySelector('#log-modal-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const date = root.querySelector('#lm-date').value;
        if (!date) { toast('请选择日期', 'error'); return; }
        const minutes = clamp(Number(root.querySelector('#lm-minutes').value) || 0, 0, 1440);
        const note = root.querySelector('#lm-note').value.trim();
        const st = getState();
        if (originalDate && originalDate !== date) delete st.logs[originalDate];
        st.logs[date] = { minutes, intensity, note };
        save();
        close();
        toast('已保存学习记录', 'success');
        refresh();
      });
    }
  });
}

export function render(root) {
  const s = getState();
  const p = s.profile;
  const today = todayStr();
  const status = getFlexStatus(s, today);
  const flexHTML = flexBannerHTML(status, p);

  const baseGoal = Number(p.dailyGoalMinutes) || 360;
  const goal = effectiveGoalMinutes(s, today);
  const curLog = s.logs[today] || { minutes: '', intensity: 3, note: '' };
  const minutes = Number(curLog.minutes) || 0;
  const pct = goal > 0 ? clamp(Math.round((minutes / goal) * 100), 0, 100) : 0;
  let todayIntensity = clamp(Number(curLog.intensity) || 3, 1, 5);

  // 近 14 天
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    const l = s.logs[d];
    days.push({ d, m: l ? Number(l.minutes) || 0 : 0, score: l ? Number(l.intensity) || 0 : 0 });
  }
  const maxM = Math.max(60, goal, ...days.map((x) => x.m));
  const barsHtml = days.map((x) => {
    const h = x.m > 0 ? Math.max(6, Math.round((x.m / maxM) * 100)) : 0;
    const cls = x.score >= 5 ? 'peak' : x.score >= 4 ? 'high' : x.score > 0 && x.score <= 2 ? 'low' : 'mid';
    const dot = x.score >= 5 ? 's5' : x.score >= 4 ? 's4' : x.score > 0 ? 'on' : '';
    const label = x.d === today ? '今' : String(Number(x.d.slice(8, 10)));
    return `<div class="bar-col ${x.d === today ? 'today' : ''}">
      <div class="bar-track">${h ? `<div class="bar-fill ${cls}" style="height:${h}%"></div>` : ''}</div>
      <div class="bar-dot ${dot}"></div>
      <div class="bar-label">${label}</div>
    </div>`;
  }).join('');

  const logDates = Object.keys(s.logs).sort().reverse();
  const historyHtml = logDates.length
    ? `<div class="log-list">${logDates.slice(0, 14).map((d) => {
        const l = s.logs[d] || {};
        const score = Number(l.intensity) || 0;
        const badge = score >= 5 ? 'red' : score >= 4 ? 'amber' : 'gray';
        return `<div class="log-item" data-date="${esc(d)}">
          <span class="log-date">${esc(d.slice(5))}${d === today ? ' · 今' : ''}</span>
          <span class="badge ${badge}">${score} ${INTENSITY_LABELS[score] || ''}</span>
          <span class="log-note">${Number(l.minutes) || 0} 分钟${l.note ? ' · ' + esc(l.note) : ''}</span>
          <button class="icon-btn sm plain" type="button" data-act="edit-log" aria-label="编辑记录" title="编辑">${icon('edit')}</button>
          <button class="icon-btn sm plain danger" type="button" data-act="del-log" aria-label="删除记录" title="删除">${icon('trash')}</button>
        </div>`;
      }).join('')}</div>`
    : '<div class="empty-inline">还没有学习记录，先完成今天的打卡。</div>';

  root.innerHTML = `
    ${pageHead({
      title: '学习节奏',
      sub: '灵活学习：连续高强度后主动降档归纳，并把计划顺延回调',
      actions: ''
    })}
    ${flexHTML ? `<div class="section" style="margin-top:0">${flexHTML}</div>` : ''}

    <section class="card section">
      <div class="card-title">
        <h2>${icon('clock')}今日学习打卡</h2>
        <span class="badge ${status.isRestDay ? 'purple' : 'blue'}">${status.isRestDay ? `归纳日 · 目标 ${goal} 分` : `目标 ${goal} 分`}</span>
      </div>
      <div class="progress-ring" style="margin-bottom:14px">
        <div class="progress-bar"><i style="width:${pct}%"></i></div>
        <span style="font-size:12px;color:var(--muted);white-space:nowrap">${minutes} / ${goal} 分钟</span>
      </div>
      <div class="field">
        <label>学习时长（分钟）</label>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <input type="number" id="today-minutes" min="0" max="1440" step="10" value="${curLog.minutes === '' ? '' : minutes}" placeholder="如 360" style="width:110px">
          <button class="btn sm ghost" type="button" data-quick="30">+30</button>
          <button class="btn sm ghost" type="button" data-quick="60">+60</button>
          <button class="btn sm ghost" type="button" data-quick="90">+90</button>
        </div>
      </div>
      <div class="field">
        <label>今日强度自评 <span class="hint">连续 ${status.triggerDays} 天 ≥ ${status.highScore} 会触发降档建议</span></label>
        ${intensityPickerHtml('today-intensity', todayIntensity)}
      </div>
      <div class="field">
        <label>一句话备注 <span class="hint">可选</span></label>
        <input type="text" id="today-note" placeholder="今天状态怎么样？" value="${esc(curLog.note || '')}" maxlength="80">
      </div>
      <button class="btn block" type="button" id="today-save">${icon('check')}保存今日记录</button>
    </section>

    <section class="card section">
      <div class="card-title">
        <h2>${icon('flex')}近 14 天学习节奏</h2>
        <span style="font-size:12px;color:var(--muted)">柱高 = 时长 · 圆点 = 强度</span>
      </div>
      <div class="bars">${barsHtml}</div>
      <div class="empty-inline" style="margin-top:10px">圆点颜色：蓝 = 正常及以下，黄 = 高强度（≥ ${status.highScore}），红 = 爆肝</div>
    </section>

    <section class="card section">
      <div class="card-title">
        <h2>${icon('sparkles')}灵活学习规则</h2>
        <span class="badge ${status.streak >= status.triggerDays ? 'amber' : 'gray'}">连续高强度 ${status.streak} 天</span>
      </div>
      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">自动识别高强度</div>
          <div class="setting-desc">连续 ${status.triggerDays} 天自评 ≥ ${status.highScore} 分即触发降档建议；今天是连续第 ${status.streak} 天${status.snoozed && !status.isRestDay ? '（今天已选择先不提示）' : ''}。</div>
        </div>
      </div>
      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">归纳复习日</div>
          <div class="setting-desc">目标时长自动降到平时的 60%（${baseGoal} → ${Math.round(baseGoal * 0.6)} 分钟），并生成一条「归纳复习」任务。</div>
        </div>
      </div>
      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">计划顺延（倒退强度）</div>
          <div class="setting-desc">逾期和今日未完成的任务自动顺延 1–3 天：连续高强度越久，顺延天数越多。</div>
        </div>
      </div>
      ${status.isRestDay
        ? `<div class="empty-inline" style="margin-top:10px">今日已启用归纳复习日：顺延 ${status.restInfo?.backoff || 0} 天，已调整 ${status.restInfo?.postponed || 0} 条任务。</div>`
        : `<button class="btn warn-soft block" type="button" id="manual-rest" style="margin-top:10px">${icon('sparkles')}今天主动设为归纳复习日 · 顺延 ${status.backoff} 天</button>`}
    </section>

    <section class="card section">
      <div class="card-title">
        <h2>${icon('calendar')}打卡记录</h2>
        <button class="link-btn" type="button" id="add-past-log">${icon('plus')}补录 / 修改其他日期</button>
      </div>
      ${historyHtml}
    </section>`;

  // 今日打卡交互
  const minutesInput = root.querySelector('#today-minutes');
  root.querySelectorAll('[data-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const add = Number(btn.dataset.quick) || 0;
      const next = clamp((Number(minutesInput.value) || 0) + add, 0, 1440);
      minutesInput.value = String(next);
    });
  });
  root.querySelector('#today-intensity').addEventListener('click', (e) => {
    const b = e.target.closest('[data-score]');
    if (!b) return;
    todayIntensity = Number(b.dataset.score);
    root.querySelectorAll('#today-intensity .intensity-opt').forEach((x) => x.classList.toggle('active', x === b));
  });
  root.querySelector('#today-save').addEventListener('click', () => {
    const minutesVal = clamp(Number(minutesInput.value) || 0, 0, 1440);
    const note = root.querySelector('#today-note').value.trim();
    const st = getState();
    st.logs[today] = { minutes: minutesVal, intensity: todayIntensity, note };
    save();
    toast('今日学习记录已保存', 'success');
    refresh();
  });

  // 归纳复习日按钮
  bindFlexBanner(root, { applyRestDay, snoozeFlex });
  const manualRest = root.querySelector('#manual-rest');
  if (manualRest) {
    manualRest.addEventListener('click', () => {
      const r = applyRestDay();
      toast(`已切换为归纳复习日，顺延 ${r.backoff} 天${r.postponed ? `，调整 ${r.postponed} 条任务` : ''}`, 'success');
      refresh();
    });
  }

  // 历史记录交互
  root.querySelector('#add-past-log').addEventListener('click', () => openLogModal(null));
  const logList = root.querySelector('.log-list');
  if (logList) {
    logList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const item = btn.closest('[data-date]');
      const date = item && item.dataset.date;
      if (!date) return;
      if (btn.dataset.act === 'edit-log') {
        openLogModal(date);
      } else if (btn.dataset.act === 'del-log') {
        const st = getState();
        delete st.logs[date];
        save();
        toast(`已删除 ${date} 的记录`);
        refresh();
      }
    });
  }
}
