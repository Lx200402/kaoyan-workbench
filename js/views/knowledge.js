/* ============ 知识点：手动沉淀公式、结论、易错点 ============ */
import { getState, save, allSubjects } from '../store.js';
import {
  icon, esc, fmtDateCN, uid, pageHead, openModal, confirmDialog, toast, refresh, copyText
} from '../utils.js';

let subjectFilter = 'all';
let keyword = '';
let starredOnly = false;
const expanded = new Set();

function filtered() {
  const s = getState();
  const kw = keyword.trim().toLowerCase();
  if (subjectFilter !== 'all' && !allSubjects().includes(subjectFilter)) subjectFilter = 'all';
  return s.knowledge
    .filter((k) => {
      if (starredOnly && !k.starred) return false;
      if (subjectFilter !== 'all' && k.subject !== subjectFilter) return false;
      if (kw && !(`${k.title} ${k.content} ${k.subject} ${k.chapter || ''}`.toLowerCase().includes(kw))) return false;
      return true;
    })
    .sort((a, b) => {
      if (!!a.starred !== !!b.starred) return a.starred ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
}

function cardHTML(k) {
  const long = String(k.content || '').length > 90 || String(k.content || '').split('\n').length > 3;
  const isExpanded = expanded.has(k.id);
  const dateStr = String(k.updatedAt || k.createdAt || '').slice(0, 10);
  return `<article class="card k-card" data-id="${esc(k.id)}">
    <div class="k-head">
      <div class="k-title">${esc(k.title)}</div>
      <button class="icon-btn sm plain ${k.starred ? 'starred' : ''}" type="button" data-act="star" aria-label="收藏" title="收藏">${icon('star')}</button>
    </div>
    <div class="k-meta">
      <span class="badge blue">${esc(k.subject || '综合')}</span>
      ${k.chapter ? `<span class="badge gray">${esc(k.chapter)}</span>` : ''}
      ${dateStr ? `<span class="k-date">${fmtDateCN(dateStr)}</span>` : ''}
    </div>
    <div class="k-content ${long && !isExpanded ? 'clamp' : ''}">${esc(k.content)}</div>
    ${long ? `<button class="link-btn" type="button" data-act="toggle" style="margin-top:6px">${isExpanded ? '收起' : '展开全部'}</button>` : ''}
    <div class="k-foot">
      <span class="grow"></span>
      <button class="btn sm ghost" type="button" data-act="copy">${icon('copy')}复制</button>
      <button class="icon-btn sm plain" type="button" data-act="edit" aria-label="编辑知识点" title="编辑">${icon('edit')}</button>
      <button class="icon-btn sm plain danger" type="button" data-act="del" aria-label="删除知识点" title="删除">${icon('trash')}</button>
    </div>
  </article>`;
}

function openKnowledgeModal(item) {
  const isEdit = !!item;
  const subjects = allSubjects();
  const cur = item || { title: '', subject: subjects[0] || '综合', chapter: '', content: '', starred: false };
  if (!subjects.includes(cur.subject)) subjects.push(cur.subject);
  const body = `
    <form id="k-form">
      <div class="field">
        <label>标题</label>
        <input type="text" id="k-title" placeholder="例如：罗尔定理的三大使用信号" value="${esc(cur.title)}" maxlength="80" required>
      </div>
      <div class="field-row">
        <div class="field">
          <label>科目</label>
          <select id="k-subject">${subjects.map((x) => `<option value="${esc(x)}" ${x === cur.subject ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>章节 / 考点 <span class="hint">可选</span></label>
          <input type="text" id="k-chapter" placeholder="如：高数-微分中值定理" value="${esc(cur.chapter || '')}" maxlength="40">
        </div>
      </div>
      <div class="field">
        <label>内容</label>
        <textarea id="k-content" placeholder="记录公式、结论、适用条件、易错点、解题步骤…" style="min-height:150px" maxlength="4000" required>${esc(cur.content)}</textarea>
      </div>
      <label class="check-inline">
        <input type="checkbox" id="k-star" ${cur.starred ? 'checked' : ''}>
        <span>标星收藏（会在列表里置顶）</span>
      </label>
    </form>`;
  const footer = `<button class="btn ghost" type="button" data-close>取消</button><button class="btn" type="submit" form="k-form">${isEdit ? '保存修改' : '保存知识点'}</button>`;
  openModal({
    title: isEdit ? '编辑知识点' : '添加知识点',
    body,
    footer,
    onMount(root, close) {
      root.querySelector('#k-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = root.querySelector('#k-title').value.trim();
        const subject = root.querySelector('#k-subject').value;
        const chapter = root.querySelector('#k-chapter').value.trim();
        const content = root.querySelector('#k-content').value.trim();
        const starred = root.querySelector('#k-star').checked;
        if (!title) { toast('请填写标题', 'error'); return; }
        if (!content) { toast('请填写内容', 'error'); return; }
        const s = getState();
        const now = new Date().toISOString();
        if (isEdit) {
          Object.assign(item, { title, subject, chapter, content, starred, updatedAt: now });
        } else {
          s.knowledge.push({ id: uid('k'), title, subject, chapter, content, starred, createdAt: now, updatedAt: now });
        }
        save();
        close();
        toast(isEdit ? '知识点已更新' : '已保存知识点', 'success');
        refresh();
      });
    }
  });
}

export function render(root) {
  const s = getState();
  const subjects = allSubjects();
  if (subjectFilter !== 'all' && !subjects.includes(subjectFilter)) subjectFilter = 'all';

  root.innerHTML = `
    ${pageHead({
      title: '知识点',
      sub: `共 ${s.knowledge.length} 条 · 收藏 ${s.knowledge.filter((k) => k.starred).length} 条 · 建议配合错题本一起复盘`,
      actions: `<button class="btn sm" type="button" id="k-add-btn">${icon('plus')}<span>添加知识点</span></button>`
    })}
    <div class="card">
      <div class="toolbar" style="margin-bottom:10px">
        <div class="chips">
          <button class="chip ${starredOnly ? 'active' : ''}" type="button" id="k-star-filter">只看收藏</button>
        </div>
      </div>
      <div class="toolbar" style="margin-bottom:0">
        <div class="search-box grow">
          ${icon('search')}
          <input type="search" id="k-search" placeholder="搜索标题、内容、章节…" value="${esc(keyword)}" maxlength="60">
        </div>
        <select id="k-subject-filter" style="width:auto;min-width:108px" aria-label="按科目筛选">
          <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>全部科目</option>
          ${subjects.map((x) => `<option value="${esc(x)}" ${subjectFilter === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div id="k-list" class="section"></div>`;

  const listEl = root.querySelector('#k-list');

  function renderList() {
    const list = filtered();
    const hasAny = getState().knowledge.length > 0;
    if (!list.length) {
      listEl.innerHTML = `<div class="card">
        <div class="empty">
          <div class="empty-icon">${icon('knowledge')}</div>
          <div class="empty-title">${hasAny ? '没有符合条件的知识点' : '还没有知识点'}</div>
          <div class="empty-desc">${hasAny ? '换个筛选条件或清空搜索关键词试试' : '把公式、适用条件、解题步骤、易错点记下来，复盘时比翻书快得多。'}</div>
          ${hasAny ? '' : `<button class="btn sm" type="button" data-empty-add>${icon('plus')}记第一条知识点</button>`}
        </div>
      </div>`;
      const addBtn = listEl.querySelector('[data-empty-add]');
      if (addBtn) addBtn.addEventListener('click', () => openKnowledgeModal(null));
      return;
    }
    listEl.innerHTML = list.map(cardHTML).join('');
  }

  renderList();

  root.querySelector('#k-star-filter').addEventListener('click', () => {
    starredOnly = !starredOnly;
    refresh();
  });
  root.querySelector('#k-subject-filter').addEventListener('change', (e) => {
    subjectFilter = e.target.value;
    renderList();
  });
  const searchInput = root.querySelector('#k-search');
  searchInput.addEventListener('input', () => {
    keyword = searchInput.value;
    renderList();
  });

  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const card = btn.closest('[data-id]');
    const id = card && card.dataset.id;
    const k = getState().knowledge.find((x) => x.id === id);
    if (!k) return;
    const act = btn.dataset.act;
    if (act === 'star') {
      k.starred = !k.starred;
      k.updatedAt = new Date().toISOString();
      save();
      refresh();
    } else if (act === 'toggle') {
      if (expanded.has(id)) expanded.delete(id);
      else expanded.add(id);
      renderList();
    } else if (act === 'copy') {
      copyText(`${k.title}\n${k.content}`).then((ok) => toast(ok ? '已复制到剪贴板' : '复制失败，请手动选择文本复制', ok ? 'success' : 'error'));
    } else if (act === 'edit') {
      openKnowledgeModal(k);
    } else if (act === 'del') {
      confirmDialog({
        title: '删除知识点',
        message: `确定删除「${esc(k.title)}」吗？删除后不可恢复。`,
        okText: '删除',
        danger: true
      }).then((ok) => {
        if (!ok) return;
        const cur = getState();
        cur.knowledge = cur.knowledge.filter((x) => x.id !== id);
        save();
        toast('已删除知识点');
        refresh();
      });
    }
  });

  root.querySelector('#k-add-btn').addEventListener('click', () => openKnowledgeModal(null));
}
