/* ============ 错题本：四栏归因 + 间隔复习 + 薄弱点分析 + 打印/PDF ============ */
import {
  getState, save, allSubjects, reviewWrong, WRONG_REASONS, INTERVAL_STAGES
} from '../store.js';
import {
  icon, esc, todayStr, addDays, diffDays, fmtDateCN, uid, pageHead,
  openModal, confirmDialog, toast, refresh, compressImage
} from '../utils.js';
import { getImage, putImage, deleteImage, getAllImages } from '../db.js';

const STATUS_BADGE = { 未掌握: 'red', 模糊: 'amber', 已掌握: 'green' };
const FILTERS = [
  ['all', '全部'],
  ['due', '今日待复习'],
  ['未掌握', '未掌握'],
  ['模糊', '模糊'],
  ['已掌握', '已掌握']
];

let statusFilter = 'all';
let subjectFilter = 'all';
let keyword = '';
const imageCache = {};
let imagesLoaded = false;

async function ensureImages() {
  if (imagesLoaded) return;
  const all = await getAllImages();
  Object.assign(imageCache, all);
  imagesLoaded = true;
}

function filteredWrongs() {
  const s = getState();
  const today = todayStr();
  const kw = keyword.trim().toLowerCase();
  if (subjectFilter !== 'all' && !allSubjects().includes(subjectFilter)) subjectFilter = 'all';
  return s.wrongs
    .filter((w) => {
      if (statusFilter === 'due' && !(w.nextReview && w.nextReview <= today)) return false;
      if (['未掌握', '模糊', '已掌握'].includes(statusFilter) && w.status !== statusFilter) return false;
      if (subjectFilter !== 'all' && w.subject !== subjectFilter) return false;
      if (kw && !(`${w.question} ${w.chapter || ''} ${w.keyStep || ''} ${(w.reasons || []).join(' ')}`.toLowerCase().includes(kw))) return false;
      return true;
    })
    .sort((a, b) => {
      const aDue = a.nextReview && a.nextReview <= today ? 0 : 1;
      const bDue = b.nextReview && b.nextReview <= today ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      const an = a.nextReview || '9999-12-31';
      const bn = b.nextReview || '9999-12-31';
      if (an !== bn) return an < bn ? -1 : 1;
      return (b.recurrence || 0) - (a.recurrence || 0);
    });
}

function wrongCard(w, today) {
  const isDue = w.nextReview && w.nextReview <= today;
  const img = w.imageKey ? imageCache[w.imageKey] : null;
  const dueText = isDue
    ? (w.nextReview === today ? '今天该重做' : `今天该重做（已逾期 ${diffDays(w.nextReview, today)} 天）`)
    : `下次复习 ${fmtDateCN(w.nextReview || today)}`;
  const reviewInfo = `${dueText} · 连对 ${w.streak || 0}/3${w.reviewCount ? ` · 已复习 ${w.reviewCount} 次` : ''}`;
  return `<article class="card wrong-card" data-id="${esc(w.id)}">
    <div class="wrong-head">
      <span class="badge blue">${esc(w.subject || '综合')}</span>
      ${w.chapter ? `<span class="badge gray">${esc(w.chapter)}</span>` : ''}
      <span class="badge ${STATUS_BADGE[w.status] || 'gray'}">${esc(w.status || '未掌握')}</span>
      ${w.permanent ? '<span class="badge red">永久保留</span>' : ''}
      ${(w.recurrence || 0) > 0 ? `<span class="badge amber">复发 ${w.recurrence} 次</span>` : ''}
      <span class="spacer"></span>
      <button class="icon-btn sm plain" type="button" data-act="edit" aria-label="编辑错题" title="编辑">${icon('edit')}</button>
      <button class="icon-btn sm plain danger" type="button" data-act="del" aria-label="删除错题" title="删除">${icon('trash')}</button>
    </div>
    <div class="wrong-q">${esc(w.question)}</div>
    ${img ? `<img class="wrong-img" src="${img}" alt="错题图片" data-act="zoom" title="点击查看大图">` : ''}
    ${(w.reasons || []).length ? `<div class="reason-tags">${w.reasons.map((r) => `<span class="reason-tag">${esc(r)}</span>`).join('')}</div>` : ''}
    ${w.keyStep ? `<div class="key-step"><b>关键一步</b>${esc(w.keyStep)}</div>` : ''}
    <div class="wrong-foot">
      <div class="wrong-review-info ${isDue ? 'due' : ''}">${reviewInfo}</div>
      <div class="wrong-actions">
        <button class="btn sm success-soft" type="button" data-act="right">做对了</button>
        <button class="btn sm danger-soft" type="button" data-act="wrong">又做错了</button>
      </div>
    </div>
  </article>`;
}

function openWrongModal(item) {
  const isEdit = !!item;
  const subjects = allSubjects();
  const cur = item || { subject: subjects[0] || '综合', chapter: '', question: '', reasons: [], keyStep: '', imageKey: null };
  if (!subjects.includes(cur.subject)) subjects.push(cur.subject);
  const id = item ? item.id : uid('wrong');
  const imageKey = `wrong:${id}`;
  const selected = new Set(cur.reasons || []);
  let pendingImage = isEdit && cur.imageKey && imageCache[cur.imageKey] ? imageCache[cur.imageKey] : null;
  let imageRemoved = false;

  const previewHtml = () => (pendingImage
    ? `<div style="display:flex;gap:10px;align-items:flex-start"><img src="${pendingImage}" alt="预览" style="max-width:140px;max-height:110px;border-radius:10px;border:1px solid var(--line);object-fit:cover"><button type="button" class="btn sm danger-soft" data-img-remove>移除图片</button></div>`
    : '<div class="empty-inline">还没有图片</div>');

  const body = `
    <form id="wrong-form">
      <div class="field-row">
        <div class="field">
          <label>科目</label>
          <select id="w-subject">${subjects.map((x) => `<option value="${esc(x)}" ${x === cur.subject ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>章节 / 考点 <span class="hint">可选</span></label>
          <input type="text" id="w-chapter" placeholder="如：机械原理-机构自由度" value="${esc(cur.chapter || '')}" maxlength="40">
        </div>
      </div>
      <div class="field">
        <label>① 题目 / 知识点</label>
        <textarea id="w-question" placeholder="抄题干关键词即可，不用抄全题；或写清楚是哪个知识点错了…" style="min-height:84px" maxlength="600" required>${esc(cur.question || '')}</textarea>
      </div>
      <div class="field">
        <label>② 我错在哪 <span class="hint">可多选</span></label>
        <div class="chips" id="reason-chips">
          ${WRONG_REASONS.map((r) => `<button type="button" class="chip sm ${selected.has(r) ? 'active' : ''}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label>③ 关键一步</label>
        <textarea id="w-key" placeholder="正确路径里最容易断掉的那一步是什么？" style="min-height:76px" maxlength="500">${esc(cur.keyStep || '')}</textarea>
      </div>
      <div class="field">
        <label>题目 / 错因图片 <span class="hint">可选，手机可直接拍照</span></label>
        <div id="w-preview">${previewHtml()}</div>
        <input type="file" id="w-file" accept="image/*" style="display:none">
        <button type="button" class="btn ghost sm" id="w-image-btn" style="align-self:flex-start;margin-top:8px">${icon('camera')}选择 / 拍摄图片</button>
      </div>
      ${isEdit ? '' : `<div class="empty-inline" style="padding:0 2px 6px">④ 复发次数：添加后默认为 0，每次点「又做错了」自动 +1，连错 3 次会自动标记永久保留。</div>`}
    </form>`;

  const footer = `<button class="btn ghost" type="button" data-close>取消</button><button class="btn" type="submit" form="wrong-form">${isEdit ? '保存修改' : '添加错题'}</button>`;

  openModal({
    title: isEdit ? '编辑错题' : '添加错题',
    body,
    footer,
    onMount(root, close) {
      const preview = root.querySelector('#w-preview');
      const updatePreview = () => { preview.innerHTML = previewHtml(); };

      root.querySelector('#reason-chips').addEventListener('click', (e) => {
        const chip = e.target.closest('[data-reason]');
        if (!chip) return;
        const r = chip.dataset.reason;
        if (selected.has(r)) {
          selected.delete(r);
          chip.classList.remove('active');
        } else {
          selected.add(r);
          chip.classList.add('active');
        }
      });

      root.querySelector('#w-image-btn').addEventListener('click', () => root.querySelector('#w-file').click());
      root.querySelector('#w-file').addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          pendingImage = await compressImage(file, 1280, 0.78);
          imageRemoved = false;
          updatePreview();
        } catch (err) {
          toast(err.message || '图片处理失败', 'error');
        }
        e.target.value = '';
      });
      preview.addEventListener('click', (e) => {
        if (e.target.closest('[data-img-remove]')) {
          pendingImage = null;
          imageRemoved = true;
          updatePreview();
        }
      });

      const form = root.querySelector('#wrong-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const subject = root.querySelector('#w-subject').value;
        const chapter = root.querySelector('#w-chapter').value.trim();
        const question = root.querySelector('#w-question').value.trim();
        const keyStep = root.querySelector('#w-key').value.trim();
        if (!question) { toast('请填写题目或知识点', 'error'); return; }
        const reasons = [...selected];
        const s = getState();
        const today = todayStr();

        if (isEdit) {
          Object.assign(item, { subject, chapter, question, reasons, keyStep });
          if (pendingImage) {
            await putImage(imageKey, pendingImage);
            item.imageKey = imageKey;
            imageCache[imageKey] = pendingImage;
          } else if (imageRemoved && item.imageKey) {
            await deleteImage(item.imageKey);
            delete imageCache[item.imageKey];
            item.imageKey = null;
          }
        } else {
          const newItem = {
            id,
            subject,
            chapter,
            question,
            reasons,
            keyStep,
            imageKey: null,
            status: '未掌握',
            recurrence: 0,
            streak: 0,
            reviewCount: 0,
            nextReview: addDays(today, INTERVAL_STAGES[0]),
            permanent: false,
            createdAt: new Date().toISOString(),
            lastReviewedAt: null
          };
          if (pendingImage) {
            await putImage(imageKey, pendingImage);
            newItem.imageKey = imageKey;
            imageCache[imageKey] = pendingImage;
          }
          s.wrongs.push(newItem);
        }
        save();
        close();
        toast(isEdit ? '错题已更新' : `已添加错题，${INTERVAL_STAGES[0]} 天后首次复习`, 'success');
        refresh();
      });
    }
  });
}

function printWrongs(list) {
  const s = getState();
  const today = todayStr();
  const printRoot = document.getElementById('print-root');
  const items = list.map((w, i) => {
    const img = w.imageKey ? imageCache[w.imageKey] : null;
    return `<div class="print-item">
      <div class="print-item-head">${i + 1}. ${esc(w.subject || '综合')}${w.chapter ? ` · ${esc(w.chapter)}` : ''} ｜ 状态：${esc(w.status || '未掌握')}${w.permanent ? '（永久保留）' : ''} ｜ 复发 ${w.recurrence || 0} 次 ｜ 下次复习 ${esc(w.nextReview || '-')}</div>
      <div class="print-q">${esc(w.question)}</div>
      ${img ? `<img class="print-img" src="${img}" alt="">` : ''}
      ${(w.reasons || []).length ? `<div class="print-row"><b>我错在哪：</b>${esc(w.reasons.join('、'))}</div>` : ''}
      ${w.keyStep ? `<div class="print-row"><b>关键一步：</b>${esc(w.keyStep)}</div>` : ''}
      <div class="print-blank"></div>
    </div>`;
  }).join('');
  printRoot.innerHTML = `<div class="print-page">
    <div class="print-head">
      <h1>${esc(s.profile.school)} · 错题本</h1>
      <div class="print-meta">${esc(s.profile.major)} ｜ 导出日期 ${today} ｜ 共 ${list.length} 题</div>
    </div>
    ${items}
  </div>`;
  setTimeout(() => window.print(), 60);
}

if (typeof window !== 'undefined') {
  window.addEventListener('afterprint', () => {
    const pr = document.getElementById('print-root');
    if (pr) pr.innerHTML = '';
  });
}

export async function render(root) {
  await ensureImages();
  // 加载图片期间可能已切换到其他页面，避免覆盖新页面
  if (root.dataset.route && root.dataset.route !== 'wrong') return;
  const s = getState();
  const today = todayStr();
  const subjects = allSubjects();
  if (subjectFilter !== 'all' && !subjects.includes(subjectFilter)) subjectFilter = 'all';

  const dueCount = s.wrongs.filter((w) => w.nextReview && w.nextReview <= today).length;
  const countBy = (st) => s.wrongs.filter((w) => w.status === st).length;

  // 薄弱点统计
  const reasonCount = {};
  const chapterCount = {};
  s.wrongs.forEach((w) => {
    (w.reasons || []).forEach((r) => { reasonCount[r] = (reasonCount[r] || 0) + 1; });
    if (w.chapter) chapterCount[w.chapter] = (chapterCount[w.chapter] || 0) + 1;
  });
  const reasonEntries = Object.entries(reasonCount).sort((a, b) => b[1] - a[1]);
  const chapterEntries = Object.entries(chapterCount).sort((a, b) => b[1] - a[1]).slice(0, 4);

  let listEl;
  function renderList() {
    const list = filteredWrongs();
    if (!list.length) {
      const hasAny = getState().wrongs.length > 0;
      listEl.innerHTML = `<div class="card">
        <div class="empty">
          <div class="empty-icon">${icon('book')}</div>
          <div class="empty-title">${hasAny ? '没有符合条件的错题' : '错题本还是空的'}</div>
          <div class="empty-desc">${hasAny ? '换个筛选条件或清空搜索关键词试试' : `用「四栏归因法」记录第一道错题：题目、我错在哪、关键一步、复发次数。系统会按 ${INTERVAL_STAGES.join(' → ')} 天的节奏提醒你重做。`}</div>
          ${hasAny ? '' : `<button class="btn sm" type="button" data-empty-add>${icon('plus')}添加错题</button>`}
        </div>
      </div>`;
      const addBtn = listEl.querySelector('[data-empty-add]');
      if (addBtn) addBtn.addEventListener('click', () => openWrongModal(null));
      return;
    }
    listEl.innerHTML = list.map((w) => wrongCard(w, today)).join('');
  }

  const statHtml = `
    <div class="stat-grid">
      <div class="stat ${dueCount ? 'danger' : ''}">
        <div class="stat-label">今日待复习</div>
        <div class="stat-value">${dueCount}<small>题</small></div>
      </div>
      <div class="stat danger">
        <div class="stat-label">未掌握</div>
        <div class="stat-value">${countBy('未掌握')}<small>题</small></div>
      </div>
      <div class="stat warn">
        <div class="stat-label">模糊</div>
        <div class="stat-value">${countBy('模糊')}<small>题</small></div>
      </div>
      <div class="stat success">
        <div class="stat-label">已掌握</div>
        <div class="stat-value">${countBy('已掌握')}<small>题</small></div>
      </div>
    </div>`;

  const weakHtml = s.wrongs.length ? `
    <section class="card section">
      <div class="card-title"><h2>${icon('target')}薄弱点分析</h2></div>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:7px">错因分布（点「又做错了」会自动累计）</div>
      <div class="chips">
        ${reasonEntries.length ? reasonEntries.map(([r, c]) => `<span class="reason-tag">${esc(r)} × ${c}</span>`).join('') : '<span class="empty-inline">还没有记录错因</span>'}
      </div>
      ${chapterEntries.length ? `
        <div style="font-size:12.5px;color:var(--muted);margin:13px 0 7px">高频章节</div>
        <div class="chips">${chapterEntries.map(([ch, c]) => `<span class="chip sm">${esc(ch)} · ${c} 题</span>`).join('')}</div>` : ''}
      <div class="empty-inline" style="margin-top:10px">复习规则：做对了间隔递增（${INTERVAL_STAGES.join('→')} 天），连续做对 3 次标记「已掌握」；又做错了回到 3 天，连错 3 次标记「永久保留」。</div>
    </section>` : '';

  root.innerHTML = `
    ${pageHead({
      title: '错题本',
      sub: `共 ${s.wrongs.length} 题 · 今日待复习 ${dueCount} 题 · 间隔复习 3→30 天`,
      actions: `<button class="btn ghost sm" type="button" id="wrong-print-btn" title="导出当前筛选为 PDF / 打印">${icon('print')}<span class="btn-label">导出 PDF</span></button>
                <button class="btn sm" type="button" id="wrong-add-btn">${icon('plus')}<span>添加错题</span></button>`
    })}
    ${statHtml}
    <div class="section">${weakHtml}</div>
    <div class="card section">
      <div class="toolbar" style="margin-bottom:10px">
        <div class="chips" id="wrong-filter">
          ${FILTERS.map(([k, label]) => `<button class="chip ${statusFilter === k ? 'active' : ''}" type="button" data-filter="${k}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="toolbar" style="margin-bottom:0">
        <div class="search-box grow">
          ${icon('search')}
          <input type="search" id="wrong-search" placeholder="搜索题目、章节、错因…" value="${esc(keyword)}" maxlength="60">
        </div>
        <select id="wrong-subject" style="width:auto;min-width:108px" aria-label="按科目筛选">
          <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>全部科目</option>
          ${subjects.map((x) => `<option value="${esc(x)}" ${subjectFilter === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div id="wrong-list" class="section"></div>`;

  listEl = root.querySelector('#wrong-list');
  renderList();

  // 筛选
  root.querySelectorAll('#wrong-filter [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      statusFilter = btn.dataset.filter;
      refresh();
    });
  });
  root.querySelector('#wrong-subject').addEventListener('change', (e) => {
    subjectFilter = e.target.value;
    renderList();
  });
  const searchInput = root.querySelector('#wrong-search');
  searchInput.addEventListener('input', () => {
    keyword = searchInput.value;
    renderList();
  });

  // 列表操作
  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const card = btn.closest('[data-id]');
    const id = card && card.dataset.id;
    const w = getState().wrongs.find((x) => x.id === id);
    if (!w) return;
    const act = btn.dataset.act;
    if (act === 'right') {
      const r = reviewWrong(id, true);
      toast(`已记录「做对了」，下次复习 ${fmtDateCN(r.nextReview)}${r.status === '已掌握' ? '，已标记掌握' : ''}`, 'success');
      refresh();
    } else if (act === 'wrong') {
      const r = reviewWrong(id, false);
      toast(`已记录「又做错了」，${INTERVAL_STAGES[0]} 天后重做${r.permanent ? '（连错 3 次，永久保留）' : ''}`, 'warn');
      refresh();
    } else if (act === 'edit') {
      openWrongModal(w);
    } else if (act === 'zoom') {
      const img = w.imageKey ? imageCache[w.imageKey] : null;
      if (img) openModal({ title: '错题图片', body: `<img src="${img}" alt="错题图片" style="width:100%;border-radius:14px">` });
    } else if (act === 'del') {
      confirmDialog({
        title: '删除错题',
        message: `确定删除这道错题吗？删除后不可恢复。`,
        okText: '删除',
        danger: true
      }).then(async (ok) => {
        if (!ok) return;
        const cur = getState();
        if (w.imageKey) {
          await deleteImage(w.imageKey);
          delete imageCache[w.imageKey];
        }
        cur.wrongs = cur.wrongs.filter((x) => x.id !== id);
        save();
        toast('已删除错题');
        refresh();
      });
    }
  });

  // 头部按钮
  root.querySelector('#wrong-add-btn').addEventListener('click', () => openWrongModal(null));
  root.querySelector('#wrong-print-btn').addEventListener('click', () => {
    const list = filteredWrongs();
    if (!list.length) { toast('当前筛选下没有可导出的错题', 'warn'); return; }
    printWrongs(list);
  });
}
