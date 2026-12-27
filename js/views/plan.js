/* ============ 学习计划：任务管理 + 规划导入/导出 ============ */
import { getState, save, allSubjects } from '../store.js';
import {
  icon, esc, todayStr, addDays, diffDays, isValidDateStr, normalizeDateStr, fmtDateCN,
  uid, pageHead, openModal, confirmDialog, toast, refresh, downloadFile
} from '../utils.js';

const PRI = { P0: '紧急', P1: '重要', P2: '常规' };
const PRI_BADGE = { P0: 'red', P1: 'amber', P2: 'gray' };
const PRI_WEIGHT = { P0: 0, P1: 1, P2: 2 };
const FILTERS = [
  ['all', '全部'],
  ['today', '今日'],
  ['overdue', '逾期'],
  ['open', '未完成'],
  ['done', '已完成']
];

let filter = 'all';
let subjectFilter = 'all';
let keyword = '';

function filteredTasks() {
  const s = getState();
  const today = todayStr();
  const kw = keyword.trim().toLowerCase();
  if (subjectFilter !== 'all' && !allSubjects().includes(subjectFilter)) subjectFilter = 'all';
  return s.tasks
    .filter((t) => {
      if (filter === 'today' && t.due !== today) return false;
      if (filter === 'overdue' && !(t.due && t.due < today && !t.done)) return false;
      if (filter === 'open' && t.done) return false;
      if (filter === 'done' && !t.done) return false;
      if (subjectFilter !== 'all' && t.subject !== subjectFilter) return false;
      if (kw && !(`${t.title} ${t.subject} ${t.note || ''}`.toLowerCase().includes(kw))) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pr = (PRI_WEIGHT[a.priority] ?? 9) - (PRI_WEIGHT[b.priority] ?? 9);
      if (pr !== 0) return pr;
      if (a.due !== b.due) return (a.due || '9999') < (b.due || '9999') ? -1 : 1;
      return 0;
    });
}

function taskRow(t, today) {
  const isOverdue = !t.done && t.due && t.due < today;
  let dueBadge = '';
  if (t.done) dueBadge = '<span class="badge green">已完成</span>';
  else if (t.due === today) dueBadge = '<span class="badge amber">今天</span>';
  else if (isOverdue) dueBadge = `<span class="badge red">逾期 ${diffDays(t.due, today)} 天</span>`;
  else if (t.due) dueBadge = `<span class="badge gray">${fmtDateCN(t.due)}</span>`;
  return `<div class="task-item ${t.done ? 'done' : ''}" data-id="${esc(t.id)}">
    <button class="task-check" type="button" data-act="toggle" aria-label="切换完成状态">${icon('check')}</button>
    <div class="task-body">
      <div class="task-title">${esc(t.title)}</div>
      <div class="task-meta">
        <span class="badge blue">${esc(t.subject || '综合')}</span>
        <span class="badge ${PRI_BADGE[t.priority] || 'gray'}">${esc(t.priority || 'P2')} ${PRI[t.priority] || ''}</span>
        ${dueBadge}
        ${t.flexReview ? '<span class="badge purple">归纳复习</span>' : ''}
        ${t.note ? `<span>${esc(t.note)}</span>` : ''}
      </div>
    </div>
    <div class="task-actions">
      <button class="icon-btn sm plain" type="button" data-act="edit" aria-label="编辑任务" title="编辑">${icon('edit')}</button>
      <button class="icon-btn sm plain danger" type="button" data-act="del" aria-label="删除任务" title="删除">${icon('trash')}</button>
    </div>
  </div>`;
}

function openTaskModal(task) {
  const isEdit = !!task;
  const subjects = allSubjects();
  const cur = task || { title: '', subject: subjects[0] || '综合', priority: 'P2', due: todayStr(), note: '' };
  if (!subjects.includes(cur.subject)) subjects.push(cur.subject);
  const body = `
    <form id="task-form">
      <div class="field">
        <label>任务内容</label>
        <input type="text" id="task-title" placeholder="例如：机械原理·机构自由度课后题 1-10" value="${esc(cur.title)}" maxlength="120" required>
      </div>
      <div class="field-row">
        <div class="field">
          <label>科目</label>
          <select id="task-subject">${subjects.map((x) => `<option value="${esc(x)}" ${x === cur.subject ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>优先级</label>
          <select id="task-priority">${['P0', 'P1', 'P2'].map((k) => `<option value="${k}" ${k === cur.priority ? 'selected' : ''}>${k} · ${PRI[k]}</option>`).join('')}</select>
        </div>
      </div>
      <div class="field">
        <label>截止日期</label>
        <input type="date" id="task-due" value="${esc(cur.due || todayStr())}">
      </div>
      <div class="field">
        <label>备注 <span class="hint">可选</span></label>
        <input type="text" id="task-note" placeholder="补充说明" value="${esc(cur.note || '')}" maxlength="160">
      </div>
    </form>`;
  const footer = `<button class="btn ghost" type="button" data-close>取消</button><button class="btn" type="submit" form="task-form">${isEdit ? '保存修改' : '添加任务'}</button>`;
  openModal({
    title: isEdit ? '编辑任务' : '新建任务',
    body,
    footer,
    onMount(root, close) {
      const form = root.querySelector('#task-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = root.querySelector('#task-title').value.trim();
        if (!title) { toast('请填写任务内容', 'error'); return; }
        const subject = root.querySelector('#task-subject').value;
        const priority = root.querySelector('#task-priority').value;
        let due = root.querySelector('#task-due').value;
        if (!isValidDateStr(due)) due = todayStr();
        const note = root.querySelector('#task-note').value.trim();
        const s = getState();
        if (isEdit) {
          Object.assign(task, { title, subject, priority, due, note });
        } else {
          s.tasks.push({ id: uid('task'), title, subject, priority, due, note, done: false, createdAt: new Date().toISOString() });
        }
        save();
        close();
        toast(isEdit ? '任务已更新' : '已添加任务', 'success');
        refresh();
      });
    }
  });
}

function normalizePriority(v) {
  const raw = String(v || '').trim();
  const upper = raw.toUpperCase();
  if (['P0', 'P1', 'P2'].includes(upper)) return upper;
  const map = { 紧急: 'P0', 高: 'P0', 重要: 'P1', 中: 'P1', 常规: 'P2', 低: 'P2', 普通: 'P2' };
  return map[raw] || 'P2';
}

function parsePlanText(text) {
  const subjects = allSubjects();
  const raw = String(text || '').trim();
  if (!raw) return [];
  if (raw.startsWith('[') || raw.startsWith('{')) {
    const json = JSON.parse(raw);
    const arr = Array.isArray(json) ? json : Array.isArray(json.tasks) ? json.tasks : [];
    return arr.map((item) => {
      const title = String(item.title ?? item.content ?? item['任务'] ?? item['内容'] ?? '').trim();
      const subject = String(item.subject ?? item['科目'] ?? '').trim() || '综合';
      const priority = normalizePriority(item.priority ?? item['优先级'] ?? 'P2');
      const due = normalizeDateStr(item.due ?? item.date ?? item['截止日期'] ?? item['日期'] ?? '') || todayStr();
      return { title, subject, priority, due };
    }).filter((t) => t.title);
  }
  const tasks = [];
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  for (const line of lines) {
    if (/^(日期|截止日期|date)/i.test(line) && /(任务|内容|title)/i.test(line) && !/\d{4}/.test(line)) continue;
    const cells = (line.includes('\t') ? line.split('\t') : line.split(/[,，]/)).map((c) => c.trim()).filter((c) => c !== '');
    if (!cells.length) continue;
    if (cells.length === 1) {
      tasks.push({ title: cells[0], subject: '综合', priority: 'P2', due: todayStr() });
      continue;
    }
    let due = '';
    let priority = '';
    let subject = '';
    const rest = [];
    for (const cell of cells) {
      const d = normalizeDateStr(cell);
      if (!due && d) { due = d; continue; }
      if (!priority && /^(p[0-2]|紧急|重要|常规|高|中|低|普通)$/i.test(cell)) { priority = normalizePriority(cell); continue; }
      if (!subject && subjects.includes(cell)) { subject = cell; continue; }
      rest.push(cell);
    }
    const title = rest.join(' ').trim() || cells[0];
    tasks.push({ title, subject: subject || '综合', priority: priority || 'P2', due: due || todayStr() });
  }
  return tasks;
}

function samplePlanText() {
  const today = todayStr();
  return [
    '# 每行一条：截止日期,科目,优先级,任务内容（日期/优先级/科目可省略，省略则默认今天/P2/综合）',
    `${today},数学二,P1,高数·极限与连续错题重做`,
    `${addDays(today, 1)},英语二,P2,真题阅读 2 篇 + 生词整理`,
    `${addDays(today, 1)},机械原理,P1,机构自由度与速度分析专项`,
    `${addDays(today, 2)},政治,P2,马原唯物辩证法框架梳理`,
    `${addDays(today, 3)},数学二,P1,线代·特征值与相似对角化复习`
  ].join('\n');
}

function openImportModal() {
  const body = `
    <p class="modal-text" style="margin-bottom:10px">
      支持两种格式，任选其一，导入后可在列表中继续修改：
    </p>
    <div class="card" style="padding:12px;box-shadow:none;background:var(--surface-2);margin-bottom:10px">
      <div style="font-size:13px;font-weight:650;margin-bottom:4px">① 每行一条（CSV/Tab，最适合从 Excel 复制）</div>
      <div style="font-size:12.5px;color:var(--muted);line-height:1.7">格式：<b>截止日期, 科目, 优先级, 任务内容</b><br>例：2027-01-05, 数学二, P1, 高数第一章错题重做<br>日期/优先级/科目可省略，默认今天 / P2 / 综合</div>
    </div>
    <div class="card" style="padding:12px;box-shadow:none;background:var(--surface-2);margin-bottom:12px">
      <div style="font-size:13px;font-weight:650;margin-bottom:4px">② JSON 数组</div>
      <div style="font-size:12.5px;color:var(--muted);line-height:1.7">[{"title":"复习机械原理","subject":"机械原理","priority":"P1","due":"2027-01-05"}]</div>
    </div>
    <div class="field">
      <label>粘贴规划内容
        <button class="link-btn" type="button" id="import-sample">填入示例</button>
      </label>
      <textarea id="import-text" style="min-height:150px" placeholder="在这里粘贴每行一条的规划，或 JSON 数组…"></textarea>
    </div>
    <input type="file" id="import-file" accept=".json,.txt,.csv,application/json,text/plain,text/csv" style="display:none">
    <button class="btn ghost sm" type="button" id="import-file-btn">${icon('upload')}选择 JSON / TXT / CSV 文件</button>`;
  const footer = `<button class="btn ghost" type="button" data-close>取消</button><button class="btn" type="button" id="import-go">导入</button>`;
  openModal({
    title: '导入规划',
    body,
    footer,
    onMount(root, close) {
      const ta = root.querySelector('#import-text');
      root.querySelector('#import-sample').addEventListener('click', () => { ta.value = samplePlanText(); });
      root.querySelector('#import-file-btn').addEventListener('click', () => root.querySelector('#import-file').click());
      root.querySelector('#import-file').addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          ta.value = await f.text();
          toast('已读取文件内容，点击「导入」确认');
        } catch {
          toast('读取文件失败', 'error');
        }
        e.target.value = '';
      });
      root.querySelector('#import-go').addEventListener('click', () => {
        let parsed;
        try {
          parsed = parsePlanText(ta.value);
        } catch (err) {
          toast('解析失败：请检查 JSON 格式', 'error');
          return;
        }
        if (!parsed.length) { toast('没有识别到任务，请检查格式', 'error'); return; }
        const s = getState();
        const now = new Date().toISOString();
        parsed.forEach((t) => {
          s.tasks.push({ id: uid('task'), title: t.title, subject: t.subject, priority: t.priority, due: t.due, note: '', done: false, createdAt: now });
        });
        save();
        close();
        toast(`成功导入 ${parsed.length} 条任务`, 'success');
        refresh();
      });
    }
  });
}

export function render(root) {
  const s = getState();
  const today = todayStr();
  const total = s.tasks.length;
  const openCount = s.tasks.filter((t) => !t.done).length;
  const overdueCount = s.tasks.filter((t) => !t.done && t.due && t.due < today).length;
  const subjects = allSubjects();
  if (subjectFilter !== 'all' && !subjects.includes(subjectFilter)) subjectFilter = 'all';

  root.innerHTML = `
    ${pageHead({
      title: '学习计划',
      sub: `共 ${total} 条 · 未完成 ${openCount} · 逾期 ${overdueCount}`,
      actions: `<button class="btn ghost sm" type="button" id="plan-import-btn">${icon('upload')}<span class="btn-label">导入</span></button>
                <button class="btn sm" type="button" id="plan-add-btn">${icon('plus')}<span>新建任务</span></button>`
    })}
    <div class="card">
      <div class="toolbar" style="margin-bottom:10px">
        <div class="chips" id="plan-filter">
          ${FILTERS.map(([k, label]) => `<button class="chip ${filter === k ? 'active' : ''}" type="button" data-filter="${k}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="toolbar" style="margin-bottom:0">
        <div class="search-box grow">
          ${icon('search')}
          <input type="search" id="plan-search" placeholder="搜索任务…" value="${esc(keyword)}" maxlength="60">
        </div>
        <select id="plan-subject" style="width:auto;min-width:108px" aria-label="按科目筛选">
          <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>全部科目</option>
          ${subjects.map((x) => `<option value="${esc(x)}" ${subjectFilter === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select>
        <button class="icon-btn" type="button" id="plan-export" aria-label="导出计划" title="导出计划 JSON">${icon('download')}</button>
      </div>
    </div>
    <div id="plan-list" class="section"></div>`;

  const listEl = root.querySelector('#plan-list');

  function renderList() {
    const list = filteredTasks();
    const hasAny = getState().tasks.length > 0;
    if (!list.length) {
      listEl.innerHTML = `<div class="card">
        <div class="empty">
          <div class="empty-icon">${icon('plan')}</div>
          <div class="empty-title">${hasAny ? '没有符合条件的任务' : '还没有任务'}</div>
          <div class="empty-desc">${hasAny ? '换个筛选条件或清空搜索关键词试试' : '添加今天要做的第一件事，或者导入你的复习规划'}</div>
          ${hasAny ? '' : `<button class="btn sm" type="button" data-empty-add>${icon('plus')}新建任务</button>`}
        </div>
      </div>`;
      const addBtn = listEl.querySelector('[data-empty-add]');
      if (addBtn) addBtn.addEventListener('click', () => openTaskModal(null));
      return;
    }
    listEl.innerHTML = `<div class="card"><div class="task-list">${list.map((t) => taskRow(t, today)).join('')}</div></div>`;
  }

  renderList();

  // 筛选
  root.querySelectorAll('#plan-filter [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter = btn.dataset.filter;
      refresh();
    });
  });
  const subSel = root.querySelector('#plan-subject');
  subSel.addEventListener('change', () => {
    subjectFilter = subSel.value;
    renderList();
  });
  const searchInput = root.querySelector('#plan-search');
  searchInput.addEventListener('input', () => {
    keyword = searchInput.value;
    renderList();
  });

  // 列表操作（事件委托）
  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const item = btn.closest('[data-id]');
    const id = item && item.dataset.id;
    const st = getState();
    const task = st.tasks.find((x) => x.id === id);
    if (!task) return;
    const act = btn.dataset.act;
    if (act === 'toggle') {
      task.done = !task.done;
      task.completedAt = task.done ? new Date().toISOString() : null;
      save();
      refresh();
    } else if (act === 'edit') {
      openTaskModal(task);
    } else if (act === 'del') {
      confirmDialog({
        title: '删除任务',
        message: `确定删除「${esc(task.title)}」吗？删除后不可恢复。`,
        okText: '删除',
        danger: true
      }).then((ok) => {
        if (!ok) return;
        const cur = getState();
        cur.tasks = cur.tasks.filter((x) => x.id !== id);
        save();
        toast('已删除任务');
        refresh();
      });
    }
  });

  // 头部按钮
  root.querySelector('#plan-add-btn').addEventListener('click', () => openTaskModal(null));
  root.querySelector('#plan-import-btn').addEventListener('click', openImportModal);
  root.querySelector('#plan-export').addEventListener('click', () => {
    const tasks = getState().tasks.map(({ title, subject, priority, due, done, note }) => ({ title, subject, priority, due, done, note }));
    if (!tasks.length) { toast('还没有任务可以导出', 'warn'); return; }
    downloadFile(`学习计划-${todayStr()}.json`, JSON.stringify(tasks, null, 2));
    toast('已导出计划 JSON', 'success');
  });
}
